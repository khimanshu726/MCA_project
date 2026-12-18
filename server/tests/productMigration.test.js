import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { Product } from "../models/Product.js";
import {
  PRODUCT_UPDATES,
  applyProductUpdates,
  ensureCatalogBatch,
  ensureCatalogBatches,
  ensureProductsSeeded,
  migrateLegacyProducts,
} from "../services/productMigration.js";
import { Counter } from "../models/Counter.js";
import { catalogAdditions, institutionAdditions, stationeryAdditions } from "../../src/catalogAdditions.js";
import { isProductOutOfStock } from "../../src/utils/productAvailability.js";

/**
 * Seeding must never mint a product that can't be bought, and re-running the
 * migration must never reset stock that real orders have depleted.
 *
 * `launch-flyer` violated the first: stock defaulted to a flat 100 for every
 * product while MOQ was parsed independently out of a string ("MOQ 250" ->
 * 250). It was unsellable from birth — addable to the cart, then priced at
 * zero with checkout blocked.
 *
 * Note the two entry points differ: ensureProductsSeeded() only acts on an
 * empty collection (so a real catalog is never overwritten at boot), while
 * migrateLegacyProducts() is the explicit re-run behind `npm run
 * migrate:products`. The preservation guarantees below are asserted against
 * the latter, because that's the one that actually touches existing rows.
 */
let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri("product-migration-test"));
});

afterEach(async () => {
  await Product.deleteMany({});
  await Counter.deleteMany({});
});

/**
 * Inserts a row exactly as the OLD buggy seeder left it on production: stock
 * below its own MOQ, never touched since creation. Uses the raw driver so the
 * timestamps are ours — Mongoose would stamp `updatedAt` itself and destroy the
 * very signal under test.
 */
const insertSeededRow = async (overrides = {}) => {
  const at = new Date("2026-07-14T09:17:31.592Z");
  await Product.collection.insertOne({
    id: "legacy-flyer",
    name: "Legacy Flyer",
    slug: "legacy-flyer",
    description: "A5 flyer pack",
    category: "Marketing Materials",
    images: ["https://example.com/i.jpg"],
    price: 35,
    mrp: 35,
    stock: 100,
    minimumOrderQty: 250,
    status: "active",
    source: "data-js-seed",
    createdAt: at,
    updatedAt: at,
    ...overrides,
  });
};

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe("product seeding", () => {
  it("inserts new seed products (e.g. Institutional Supplies) on a populated DB without touching existing rows", async () => {
    // Simulate production: the collection is non-empty AND an admin has edited a
    // row (custom price/stock). ensureProductsSeeded must skip the full seed but
    // still insert seed products that don't exist yet — never mutating the admin row.
    await Product.collection.insertOne({
      id: "classic-card",
      name: "Classic Visiting Card",
      slug: "classic-card",
      description: "edited by admin",
      category: "Visiting Cards",
      images: ["https://example.com/i.jpg"],
      price: 999, // admin-edited price
      mrp: 999,
      stock: 3, // admin-edited stock
      minimumOrderQty: 1,
      status: "active",
      source: "admin",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-02-01T00:00:00.000Z"),
    });

    const result = await ensureProductsSeeded();
    expect(result.seeded).toBe(false); // populated DB → full seed skipped

    // Institutional products from src/data.js are now present and buyable.
    const register = await Product.findOne({ id: "attendance-register" }).lean();
    expect(register).not.toBeNull();
    expect(register.category).toBe("Institutional Supplies");
    expect(register.status).toBe("active");
    const institutional = await Product.find({ category: "Institutional Supplies" }).lean();
    expect(institutional.length).toBeGreaterThanOrEqual(5);

    // The admin-edited row is untouched.
    const card = await Product.findOne({ id: "classic-card" }).lean();
    expect(card.price).toBe(999);
    expect(card.stock).toBe(3);
    expect(card.description).toBe("edited by admin");

    // Idempotent: a second run inserts nothing new and still leaves the admin row alone.
    const before = await Product.countDocuments();
    await ensureProductsSeeded();
    expect(await Product.countDocuments()).toBe(before);
    expect((await Product.findOne({ id: "classic-card" }).lean()).price).toBe(999);
  });

  it("never seeds a product whose stock can't satisfy its own MOQ", async () => {
    await ensureProductsSeeded();

    const products = await Product.find({ source: "data-js-seed" }).lean();
    expect(products.length).toBeGreaterThan(0);

    const unsellable = products
      .filter((p) => isProductOutOfStock(p))
      .map((p) => `${p.id} (stock ${p.stock} < MOQ ${p.minimumOrderQty})`);
    expect(unsellable).toEqual([]);
  });

  it("gives a high-MOQ product (500) enough stock to actually sell", async () => {
    await ensureProductsSeeded();

    const papers = await Product.findOne({ id: "question-papers" }).lean();
    expect(papers.minimumOrderQty).toBe(500);
    expect(papers.stock).toBeGreaterThanOrEqual(500);
    expect(isProductOutOfStock(papers)).toBe(false);
  });

  it("repairs a row the seeder left unsellable", async () => {
    // Production's exact state: stock 100 against MOQ 250, untouched since it
    // was written on 14 Jul.
    await insertSeededRow();

    const result = await ensureProductsSeeded();

    expect(result.seeded).toBe(false);
    expect(result.repaired).toBe(1);
    const flyer = await Product.findOne({ id: "legacy-flyer" }).lean();
    expect(flyer.stock).toBe(2500);
    expect(isProductOutOfStock(flyer)).toBe(false);
  });

  it("REFUSES to restock a row that has changed since seeding — it may be real depletion", async () => {
    // Same numbers, but this row has been modified, so its stock could be the
    // result of selling. Restocking it would invent inventory.
    await insertSeededRow({ updatedAt: new Date("2026-07-16T12:00:00.000Z") });

    const result = await ensureProductsSeeded();

    expect(result.repaired).toBe(0);
    expect(result.skipped).toBe(1);
    expect((await Product.findOne({ id: "legacy-flyer" }).lean()).stock).toBe(100);
  });

  it("is idempotent — a repaired row is not repaired again", async () => {
    await insertSeededRow();

    const first = await ensureProductsSeeded();
    const second = await ensureProductsSeeded();

    expect(first.repaired).toBe(1);
    // The repair stamps updatedAt, so the row is no longer "untouched" — and is
    // sellable anyway, so it never re-enters the candidate set.
    expect(second.repaired).toBe(0);
    expect((await Product.findOne({ id: "legacy-flyer" }).lean()).stock).toBe(2500);
  });

  it("leaves a healthy catalog alone", async () => {
    await ensureProductsSeeded();

    const result = await ensureProductsSeeded();

    expect(result.repaired).toBe(0);
  });

  it("never touches an admin-authored product", async () => {
    await ensureProductsSeeded();
    await Product.create({
      id: "admin-made",
      name: "Admin Made",
      description: "d",
      category: "Banners",
      images: ["https://example.com/i.jpg"],
      price: 10,
      mrp: 10,
      stock: 5,
      minimumOrderQty: 500,
      status: "active",
      source: "admin",
    });

    await ensureProductsSeeded();

    expect((await Product.findOne({ id: "admin-made" }).lean()).stock).toBe(5);
  });

  it("leaves the existing catalog untouched at boot (adds only the new institutional category)", async () => {
    await Product.create({
      id: "admin-authored",
      name: "Admin Authored",
      description: "d",
      category: "Banners",
      images: ["https://example.com/i.jpg"],
      price: 10,
      mrp: 10,
      stock: 7,
      status: "active",
    });

    const result = await ensureProductsSeeded();

    expect(result.seeded).toBe(false);

    // The admin-authored row is untouched.
    const admin = await Product.findOne({ id: "admin-authored" }).lean();
    expect(admin.price).toBe(10);
    expect(admin.stock).toBe(7);

    // Legacy storefront seed products are NOT resurrected on a populated DB —
    // only the new institutional category is added.
    expect(await Product.findOne({ id: "classic-card" }).lean()).toBeNull();
    const institutional = await Product.find({ category: "Institutional Supplies" }).lean();
    expect(institutional.length).toBeGreaterThanOrEqual(5);
    expect(await Product.countDocuments()).toBe(
      1 + institutional.length + catalogAdditions.length + stationeryAdditions.length,
    );
  });
});

describe("the catalogue batch (Nov 2026)", () => {
  it("adds every new product once, live, with its MOQ, step and bulk prices", async () => {
    await Product.create({
      id: "admin-made",
      name: "Admin Made",
      description: "d",
      category: "Banners",
      images: ["https://example.com/i.jpg"],
      price: 10,
      mrp: 10,
      stock: 5,
      status: "active",
    });

    const result = await ensureProductsSeeded();

    // 24 for cards, packaging and merch, plus 12 institutional supplies
    // and 9 for business stationery.
    expect(result.catalogAdded).toBe(45);
    const added = await Product.find({
      id: { $in: [...catalogAdditions, ...institutionAdditions, ...stationeryAdditions].map((p) => p.id) },
    }).lean();
    expect(added).toHaveLength(45);
    expect(added.find((p) => p.id === "bill-books")).toMatchObject({
      category: "Business Stationery",
      minimumOrderQty: 10,
      quantityStep: 5,
    });
    const omr = added.find((p) => p.id === "omr-answer-sheets");
    expect(omr).toMatchObject({ category: "Institutional Supplies", minimumOrderQty: 500, quantityStep: 500 });
    for (const product of added) {
      expect(product.status).toBe("active");
      expect(isProductOutOfStock(product)).toBe(false);
      expect(product.images[0]).toMatch(/^\/images\/catalog\/[a-z0-9-]+\.jpg$/);
    }
    const tees = added.find((p) => p.id === "round-neck-tshirt");
    expect(tees).toMatchObject({ price: 299, minimumOrderQty: 10, quantityStep: 5, category: "Clothing & Merchandise" });
    expect(tees.priceTiers).toEqual([
      { minQty: 25, price: 269 },
      { minQty: 50, price: 249 },
    ]);
    // The admin's own product is untouched.
    expect((await Product.findOne({ id: "admin-made" }).lean()).stock).toBe(5);
  });

  it("runs each batch once on its own: a deleted institutional product stays deleted", async () => {
    await ensureCatalogBatches();
    await Product.deleteOne({ id: "desk-calendars" });

    const again = await ensureCatalogBatches();

    expect(again.catalogAdded).toBe(0);
    expect(await Product.findOne({ id: "desk-calendars" })).toBeNull();
    expect(await Product.countDocuments({ category: "Institutional Supplies" })).toBe(11);
  });

  it("never runs again, so a product the owner deleted stays deleted", async () => {
    await ensureCatalogBatch();
    await Product.deleteOne({ id: "hang-tags" });
    await Product.updateOne({ id: "embroidered-cap" }, { price: 199 });

    const again = await ensureCatalogBatch();

    expect(again.catalogAdded).toBe(0);
    expect(await Product.findOne({ id: "hang-tags" })).toBeNull();
    expect((await Product.findOne({ id: "embroidered-cap" }).lean()).price).toBe(199);
  });

  it("skips a product id that already exists", async () => {
    await Product.create({
      id: "kraft-mailer-boxes",
      name: "My Mailer Boxes",
      description: "mine",
      category: "Labels & Packaging",
      images: ["https://example.com/i.jpg"],
      price: 50,
      mrp: 50,
      stock: 100,
      status: "draft",
    });

    const result = await ensureCatalogBatch();

    expect(result.catalogAdded).toBe(23);
    expect((await Product.findOne({ id: "kraft-mailer-boxes" }).lean()).name).toBe("My Mailer Boxes");
  });
});

describe("institutional options backfill", () => {
  it("backfills default options onto an institutional row seeded before the field existed", async () => {
    // The first institutional seed (before options existed) wrote question-papers
    // with no options. Use the raw driver so no options key is present at all.
    await Product.collection.insertOne({
      id: "question-papers",
      name: "Question Papers",
      slug: "question-papers",
      description: "Exam papers",
      category: "Institutional Supplies",
      images: ["https://example.com/i.jpg"],
      price: 8,
      mrp: 8,
      stock: 5000,
      minimumOrderQty: 500,
      status: "active",
      source: "data-js-seed",
      createdAt: new Date("2026-08-01T00:00:00.000Z"),
      updatedAt: new Date("2026-08-01T00:00:00.000Z"),
    });

    const result = await ensureProductsSeeded();

    expect(result.seeded).toBe(false);
    expect(result.backfilled).toBeGreaterThanOrEqual(1);
    const paper = await Product.findOne({ id: "question-papers" }).lean();
    expect(paper.options.length).toBeGreaterThan(0);
    expect(paper.options.map((o) => o.label)).toContain("Paper type");
  });

  it("never overwrites options an admin has already curated", async () => {
    await Product.collection.insertOne({
      id: "question-papers",
      name: "Question Papers",
      slug: "question-papers",
      description: "Exam papers",
      category: "Institutional Supplies",
      images: ["https://example.com/i.jpg"],
      price: 8,
      mrp: 8,
      stock: 5000,
      minimumOrderQty: 500,
      status: "active",
      source: "data-js-seed",
      options: [{ label: "Custom", values: ["only mine"] }],
      createdAt: new Date("2026-08-01T00:00:00.000Z"),
      updatedAt: new Date("2026-08-02T00:00:00.000Z"),
    });

    await ensureProductsSeeded();

    const paper = await Product.findOne({ id: "question-papers" }).lean();
    expect(paper.options).toEqual([{ label: "Custom", values: ["only mine"] }]);
  });
});

describe("migrateLegacyProducts re-run", () => {
  it("preserves stock — a re-run is not an inventory reset", async () => {
    await migrateLegacyProducts();
    await Product.updateOne({ id: "classic-card" }, { stock: 500 });

    await migrateLegacyProducts();

    expect((await Product.findOne({ id: "classic-card" }).lean()).stock).toBe(500);
  });

  it("leaves a genuinely sold-out product at zero rather than restocking it", async () => {
    await migrateLegacyProducts();
    await Product.updateOne({ id: "classic-card" }, { stock: 0 });

    await migrateLegacyProducts();

    expect((await Product.findOne({ id: "classic-card" }).lean()).stock).toBe(0);
  });

  it("does not restock a product that has genuinely sold down below its MOQ", async () => {
    await migrateLegacyProducts();
    // Reachable by ordinary selling: stock 300 against MOQ 250, one order of
    // 250, and 50 is left. It reads identically to the old seeding bug, so the
    // migration must not "repair" it — that would refill real inventory.
    await Product.updateOne({ id: "question-papers" }, { stock: 50 });

    await migrateLegacyProducts();

    expect((await Product.findOne({ id: "question-papers" }).lean()).stock).toBe(50);
  });
});

describe("one-time product updates", () => {
  const [register, ganesha] = PRODUCT_UPDATES;
  const OLD = ["https://res.cloudinary.com/x/1_notebook_back.png", "https://res.cloudinary.com/x/2_notebook_front.png"];
  const addRegister = (images) =>
    Product.create({ id: register.productId, name: "Register", description: "400 pages", category: "Stationery", images, price: 178, mrp: 279, stock: 5000 });
  const current = () => Product.findOne({ id: register.productId }).lean();

  it("swaps the register's pictures at startup and changes nothing else", async () => {
    await addRegister(OLD);

    expect(await ensureProductsSeeded()).toMatchObject({ seeded: false, productsUpdated: 1 });

    expect(await current()).toMatchObject({ images: register.set.images, price: 178, mrp: 279, stock: 5000 });
  });

  it("runs once, so going back to the old pictures in the admin sticks", async () => {
    await addRegister(OLD);
    await applyProductUpdates();
    await Product.updateOne({ id: register.productId }, { images: OLD });

    expect(await applyProductUpdates()).toEqual({ productsUpdated: 0 });
    expect((await current()).images).toEqual(OLD);
  });

  it("leaves pictures the owner has already changed", async () => {
    await addRegister(["https://res.cloudinary.com/x/my-own-photo.png"]);

    expect(await applyProductUpdates()).toEqual({ productsUpdated: 0 });
    expect((await current()).images).toEqual(["https://res.cloudinary.com/x/my-own-photo.png"]);
  });

  it("moves the Ganesha artwork out of Visiting Cards and leaves real cards there", async () => {
    const add = (id, name) =>
      Product.create({ id, name, description: name, category: "Visiting Cards", images: ["/x.jpg"], price: 650, mrp: 1500, stock: 15 });
    await add(ganesha.productId, "Lord Ganesha A3 Framed Artwork");
    await add("matte-visiting-cards", "Matte Visiting Cards");

    expect(await applyProductUpdates()).toEqual({ productsUpdated: 1 });

    expect(await Product.findOne({ id: ganesha.productId }).lean()).toMatchObject({ designType: "Devotional", price: 650, stock: 15 });
    const category = async (id) => (await Product.findOne({ id }).lean()).category;
    expect(await category(ganesha.productId)).toBe("Photo Gifts");
    expect(await category("matte-visiting-cards")).toBe("Visiting Cards");
  });

  it("points at pictures that are in the repo", async () => {
    const { access } = await import("node:fs/promises");
    for (const update of PRODUCT_UPDATES) {
      for (const image of update.set.images || []) await expect(access(`public${image}`)).resolves.toBeUndefined();
    }
  });
});
