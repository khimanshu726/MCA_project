import crypto from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { Product } from "../models/Product.js";
import { products as storefrontProducts } from "../../src/data.js";
import { CATALOG_BATCHES, CATALOG_BATCH_ID, catalogAdditions } from "../../src/catalogAdditions.js";
import { Counter } from "../models/Counter.js";
import { getMinimumOrderQty, isProductOutOfStock } from "../../src/utils/productAvailability.js";

const legacyProductsPath = path.resolve(process.cwd(), "server", "data", "products.json");

const parseMinimumOrderQty = (minimum) => {
  const match = /\d+/.exec(minimum || "");
  return match ? Number(match[0]) : 1;
};

/**
 * Seed stock has to be able to satisfy the product's own minimum order
 * quantity, or the product is unsellable the moment it's created.
 *
 * This used to be a flat `100` for everything while MOQ was parsed
 * independently from a string ("MOQ 250" -> 250), so `launch-flyer` shipped
 * with stock 100 against a minimum of 250 — addable to the cart, then priced
 * at zero with checkout blocked. Deriving one from the other means a new
 * product can't be seeded into that state again.
 */
const seedStockFor = (minimumOrderQty) => Math.max(100, minimumOrderQty * 10);

/**
 * Stock for a seeded product. A new row gets a MOQ-aware default; an existing
 * row always keeps whatever it has — that number is live inventory, and a
 * re-run must never reset it.
 *
 * Repairing an existing row is deliberately not done here, because this path
 * can't tell why the stock is low. See repairUnsellableSeedStock(), which can:
 * it only touches products that were never ordered.
 */
const resolveSeedStock = (existingStock, minimumOrderQty) =>
  existingStock === undefined || existingStock === null ? seedStockFor(minimumOrderQty) : existingStock;

const featuredIds = new Set(storefrontProducts.slice(0, 4).map((product) => product.id));

const upsertProduct = (doc) =>
  Product.findOneAndUpdate(
    { id: doc.id },
    { $set: doc },
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
  );

const migrateStorefrontProducts = async () => {
  let created = 0;
  let updated = 0;

  for (const product of storefrontProducts) {
    const existing = await Product.findOne({ id: product.id });
    const minimumOrderQty = parseMinimumOrderQty(product.minimum);

    await upsertProduct({
      id: product.id,
      name: product.name,
      description: product.description,
      category: product.category,
      images: product.images,
      price: product.price,
      mrp: product.price,
      // Existing stock is preserved — it's live inventory that depletes as
      // orders are placed, so a redeploy must never reset it.
      stock: resolveSeedStock(existing?.stock, minimumOrderQty),
      status: "active",
      leadTime: product.leadTime || "",
      minimumOrderQty,
      badge: product.badge || "",
      materials: product.materials || [],
      options: product.options || [],
      audience: product.audience || "",
      featured: featuredIds.has(product.id),
      source: "data-js-seed",
    });

    if (existing) updated += 1;
    else created += 1;
  }

  return { created, updated };
};

const readLegacyAdminProducts = async () => {
  try {
    const raw = await readFile(legacyProductsPath, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const migrateAdminJsonProducts = async () => {
  const legacyProducts = await readLegacyAdminProducts();
  let created = 0;
  let updated = 0;

  for (const legacy of legacyProducts) {
    if (!legacy?.name || !legacy?.category || !legacy?.imageUrl) {
      continue;
    }

    const id = legacy.id || crypto.randomUUID();
    const existing = await Product.findOne({ id });

    await upsertProduct({
      id,
      name: legacy.name,
      description: legacy.description || "",
      category: legacy.category,
      images: [legacy.imageUrl],
      price: Number(legacy.basePrice) || 0,
      mrp: Number(legacy.basePrice) || 0,
      stock: existing?.stock ?? 50,
      status: legacy.status === "active" ? "active" : "draft",
      source: "admin-json-seed",
    });

    if (existing) updated += 1;
    else created += 1;
  }

  return { created, updated };
};

export const migrateLegacyProducts = async () => {
  const storefront = await migrateStorefrontProducts();
  const adminJson = await migrateAdminJsonProducts();
  return { storefront, adminJson };
};

// Auto-seed on server startup only when the collection is empty, so a real
// deployment's admin-edited catalog is never overwritten by the legacy seed.
/**
 * Repairs seeded products that were born unsellable.
 *
 * The old seed gave every product a flat stock of 100 while parsing MOQ
 * separately out of a string, so `launch-flyer` shipped with stock 100 against
 * a minimum of 250. Nobody can buy it: the cart rejects it, and no customer
 * can order below the minimum to work it down.
 *
 * Fixing the seed default only helps a fresh database, and ensureProductsSeeded
 * skips a populated one, so already-deployed rows would stay broken forever —
 * and until recently there was no admin UI for stock to fix them by hand.
 *
 * "stock < MOQ means it was seeded wrong" is NOT safe on its own: selling
 * produces that state too (stock 300, MOQ 250, one order of 250, 50 left), and
 * topping that up would silently restock a product that really ran out.
 *
 * The first attempt at that guard asked "has this product ever appeared in an
 * order". That was a bad proxy, and it's why launch-flyer went unrepaired on
 * production: it counts an order in ANY state — cancelled, payment-failed, or
 * an ancient test order predating server-side stock decrement entirely — none
 * of which mean a single unit was actually sold. Worse, it decided silently.
 *
 * `updatedAt === createdAt` is direct evidence instead of a proxy: the row has
 * not been modified since it was created, so nothing — selling included — has
 * touched its stock. An untouched row holds exactly what the seeder wrote, so
 * if that is below its own MOQ, the seeder is the only possible author.
 *
 * A row that HAS been modified is left alone and logged: its low stock may be
 * real depletion, and that is a restocking decision for a human with the admin
 * catalog, not a boot-time side effect.
 *
 * Scoped to `data-js-seed` rows so an admin-authored catalog is never touched.
 */

// Mongoose sets both timestamps from one clock read on insert, so an untouched
// row has them identical; the tolerance is only insurance against a path that
// sets them a tick apart.
const UNTOUCHED_TOLERANCE_MS = 1000;

const wasNeverModifiedSinceSeeding = (product) => {
  if (!product.createdAt || !product.updatedAt) return false;
  return Math.abs(new Date(product.updatedAt) - new Date(product.createdAt)) <= UNTOUCHED_TOLERANCE_MS;
};

const repairUnsellableSeedStock = async () => {
  const seeded = await Product.find({ source: "data-js-seed" }).lean();
  const unsellable = seeded.filter((product) => Number(product.stock) > 0 && isProductOutOfStock(product));

  if (unsellable.length === 0) {
    return { repaired: 0, skipped: 0 };
  }

  let repaired = 0;
  let skipped = 0;

  for (const product of unsellable) {
    const moq = getMinimumOrderQty(product);

    if (!wasNeverModifiedSinceSeeding(product)) {
      skipped += 1;
      // Loud on purpose. The previous version said nothing when it skipped,
      // which is exactly why an unrepaired product was a mystery instead of a
      // log line.
      console.warn(
        `[seed:repair] ${product.id} is UNSELLABLE (stock ${product.stock} < MOQ ${moq}) but its row has ` +
          `changed since seeding, so the low stock may be real depletion — left alone. ` +
          `Restock it in the admin catalog if that's wrong.`,
      );
      continue;
    }

    const stock = seedStockFor(moq);
    await Product.updateOne({ id: product.id }, { $set: { stock } });
    repaired += 1;
    console.log(
      `[seed:repair] ${product.id} was seeded unsellable (stock ${product.stock} < MOQ ${moq}) and never ` +
        `modified since — stock -> ${stock}`,
    );
  }

  return { repaired, skipped };
};

const INSTITUTIONAL_CATEGORY = "Institutional Supplies";

// Insert-if-missing pass for the Institutional Supplies seed products on an
// ALREADY-POPULATED database, where the full seed above is skipped. Scoped
// deliberately to the new institutional category so it (a) does NOT resurrect a
// legacy product an admin intentionally deleted, and (b) never updates an
// existing row — a live, admin-edited catalog (prices, stock, status) is left
// completely untouched. It only adds institutional ids that don't exist yet.
const ensureInstitutionalProducts = async () => {
  let inserted = 0;

  for (const product of storefrontProducts) {
    if (product.category !== INSTITUTIONAL_CATEGORY) continue;
    const existing = await Product.findOne({ id: product.id });
    if (existing) continue;

    const minimumOrderQty = parseMinimumOrderQty(product.minimum);
    await upsertProduct({
      id: product.id,
      name: product.name,
      description: product.description,
      category: product.category,
      images: product.images,
      price: product.price,
      mrp: product.price,
      stock: seedStockFor(minimumOrderQty),
      status: "active",
      leadTime: product.leadTime || "",
      minimumOrderQty,
      badge: product.badge || "",
      materials: product.materials || [],
      options: product.options || [],
      audience: product.audience || "",
      featured: featuredIds.has(product.id),
      source: "data-js-seed",
    });

    inserted += 1;
    console.log(`[seed:add] inserted new seed product ${product.id} (${product.category})`);
  }

  return { inserted };
};

// Backfill default options onto institutional seed products that were created
// before the options field existed (e.g. the first institutional seed).
// Deliberately additive and non-destructive: only rows whose `options` is
// currently empty/absent are touched, so an admin who has curated options is
// never overwritten. Keyed off the data.js seed as the source of defaults.
const backfillInstitutionalOptions = async () => {
  let backfilled = 0;

  for (const product of storefrontProducts) {
    if (product.category !== INSTITUTIONAL_CATEGORY) continue;
    if (!Array.isArray(product.options) || product.options.length === 0) continue;

    const existing = await Product.findOne({ id: product.id });
    if (!existing) continue;
    if (Array.isArray(existing.options) && existing.options.length > 0) continue;

    existing.options = product.options;
    await existing.save();
    backfilled += 1;
    console.log(`[seed:options] backfilled default options onto ${product.id}`);
  }

  return { backfilled };
};

// Auto-seed on server startup only when the collection is empty, so a real
// deployment's admin-edited catalog is never overwritten by the legacy seed.
// On a populated database the full seed is skipped, but two idempotent passes
// still run: insert-if-missing for the Institutional Supplies category (so the
// new institutional products appear without wiping or resurrecting the rest of
// the catalog) and the stock repair.
/**
 * Adds a batch of new catalogue products once (src/catalogAdditions.js).
 *
 * A Counter row marks the batch as done, so it never runs again: a product
 * the owner later deletes or edits stays that way, unlike the
 * insert-if-missing passes above. Products already present (same id) are
 * skipped.
 */
export const ensureCatalogBatch = async ({ batchId = CATALOG_BATCH_ID, products = catalogAdditions } = {}) => {
  const marker = `seed-batch:${batchId}`;
  if (await Counter.exists({ _id: marker })) {
    return { catalogAdded: 0 };
  }

  let catalogAdded = 0;
  for (const product of products) {
    if (await Product.exists({ id: product.id })) continue;
    // create() (not an upsert) so the schema's checks run: slug, price tiers.
    await Product.create({
      id: product.id,
      name: product.name,
      description: product.description,
      category: product.category,
      images: product.images,
      price: product.price,
      mrp: product.price,
      priceTiers: product.priceTiers || [],
      stock: seedStockFor(product.minimumOrderQty),
      status: "active",
      leadTime: product.leadTime || "",
      minimumOrderQty: product.minimumOrderQty || 1,
      quantityStep: product.quantityStep || 1,
      materials: product.materials || [],
      audience: product.audience || "",
      badge: product.badge || "",
      source: "data-js-seed",
    });
    catalogAdded += 1;
    console.log(`[seed:batch] added ${product.id} (${product.category})`);
  }

  await Counter.updateOne({ _id: marker }, { $set: { seq: 1 } }, { upsert: true });
  return { catalogAdded };
};

/**
 * One-time changes the owner asked for, to products added in the admin.
 * `applies` checks the product still is as it was when they asked. Never
 * change a `marker` that has gone live: it is how a done change is known.
 */
export const PRODUCT_UPDATES = [
  {
    marker: "picture-update:register-pictures-2026-12",
    productId: "530c5d49-7f94-4079-9740-7e66544105ed",
    applies: (product) => Boolean(product.images?.[0]?.includes("_notebook_")),
    set: { images: ["/images/catalog/office-register.jpg", "/images/catalog/office-register-inside.jpg"] },
  },
  {
    // Lord Ganesha A3 Framed Artwork: the other framed gods are Photo Gifts, Devotional.
    marker: "product-update:ganesha-category-2026-12",
    productId: "ebf34a35-8bdb-4c17-927f-c83f500e42bf",
    applies: (product) => product.category === "Visiting Cards",
    set: { category: "Photo Gifts", designType: "Devotional" },
  },
];

/**
 * Makes those changes once. A Counter row marks each as done, and a product
 * the owner has since changed is left alone, so this never undoes an edit
 * made in the admin.
 */
export const applyProductUpdates = async (updates = PRODUCT_UPDATES) => {
  let productsUpdated = 0;
  for (const { marker, productId, applies, set } of updates) {
    if (await Counter.exists({ _id: marker })) continue;

    const product = await Product.findOne({ id: productId }).lean();
    if (product && applies(product)) {
      await Product.updateOne({ id: productId }, { $set: set });
      productsUpdated += 1;
      console.log(`[seed:update] ${product.name}: changed ${Object.keys(set).join(", ")}`);
    }
    await Counter.updateOne({ _id: marker }, { $set: { seq: 1 } }, { upsert: true });
  }
  return { productsUpdated };
};

/** Runs every catalogue batch (each one once), adding up what was added. */
export const ensureCatalogBatches = async (batches = CATALOG_BATCHES) => {
  let catalogAdded = 0;
  for (const batch of batches) {
    const result = await ensureCatalogBatch({ batchId: batch.id, products: batch.products });
    catalogAdded += result.catalogAdded;
  }
  return { catalogAdded };
};

export const ensureProductsSeeded = async () => {
  const existingCount = await Product.countDocuments();

  if (existingCount > 0) {
    try {
      const added = await ensureInstitutionalProducts();
      const options = await backfillInstitutionalOptions();
      const repair = await repairUnsellableSeedStock();
      const batch = await ensureCatalogBatches();
      const updates = await applyProductUpdates();
      return { seeded: false, ...added, ...options, ...repair, ...batch, ...updates };
    } catch (error) {
      // Never fatal. startServer() exits the process if this rejects, and
      // taking the whole storefront down over a stock-tidying task would be a
      // far worse outage than the one it fixes.
      console.error("[seed:repair] failed — continuing startup without it.", error);
      return { seeded: false, repaired: 0, skipped: 0, failed: true };
    }
  }

  const result = await migrateLegacyProducts();
  const batch = await ensureCatalogBatches();
  return { seeded: true, ...result, ...batch };
};
