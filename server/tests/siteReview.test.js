import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { app } from "../index.js";
import { Product } from "../models/Product.js";
import { Order } from "../models/Order.js";

vi.mock("../config/firebaseAdmin.js", () => ({
  verifyFirebaseIdToken: vi.fn(async () => {
    const error = new Error("Invalid token");
    error.statusCode = 401;
    throw error;
  }),
  isFirebaseAdminConfigured: () => true,
}));

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri("site-review-test"));
});

afterEach(async () => {
  await Product.deleteMany({});
  await Order.deleteMany({});
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

const seedProduct = (overrides = {}) =>
  Product.create({
    id: "9f7308f9-uuid",
    name: "Rajwada Om Wedding Card",
    description: "A royal wedding card",
    category: "Wedding Cards",
    images: ["https://example.com/image.jpg"],
    price: 100,
    mrp: 100,
    stock: 10,
    status: "active",
    ...overrides,
  });

const placeOrder = (fields = {}, lineItem = {}) =>
  request(app)
    .post("/api/create-order")
    .field({
      customerName: "Test Buyer",
      phone: "9876543210",
      email: "buyer@example.com",
      streetAddress: "123 Test St",
      city: "Purnia",
      state: "Bihar",
      pincode: "854301",
      shippingCharge: "120",
      paymentMethod: "cod",
      ...fields,
    })
    .field("lineItems", JSON.stringify([{ productId: "9f7308f9-uuid", quantity: 1, ...lineItem }]));

describe("readable product addresses", () => {
  it("finds a product by its slug as well as its id", async () => {
    await seedProduct();
    const bySlug = await request(app).get("/api/products/rajwada-om-wedding-card").expect(200);
    const byId = await request(app).get("/api/products/9f7308f9-uuid").expect(200);
    expect((bySlug.body.product ?? bySlug.body).id).toBe("9f7308f9-uuid");
    expect((byId.body.product ?? byId.body).slug).toBe("rajwada-om-wedding-card");
  });
});

describe("search", () => {
  it("finds wedding cards for 'shadi card'", async () => {
    await seedProduct();
    const response = await request(app).get("/api/products?q=shadi%20card").expect(200);
    const items = response.body.items ?? response.body.products ?? response.body;
    expect(items.map((product) => product.id)).toContain("9f7308f9-uuid");
  });
});

describe("orders", () => {
  it("charges no platform fee", async () => {
    await seedProduct();
    const response = await placeOrder();
    expect(response.statusCode).toBe(201);
    const order = await Order.findOne({});
    expect(order.platformFee).toBe(0);
    expect(order.shippingCharge).toBe(120);
    expect(order.deliveryMethod).toBe("delivery");
  });

  it("charges no shipping for free pickup from the shop", async () => {
    await seedProduct();
    const response = await placeOrder({ deliveryMethod: "pickup" });
    expect(response.statusCode).toBe(201);
    const order = await Order.findOne({});
    expect(order.deliveryMethod).toBe("pickup");
    expect(order.shippingCharge).toBe(0);
    expect(order.price).toBe(105); // 100 + 5% tax, nothing else
  });

  it("keeps a wedding card's names, date and venue on the order line", async () => {
    await seedProduct();
    const details = "Names: Aarav & Diya · Date: 12 Feb 2027 · Venue: Hotel Sunrise, Purnia · Language: Hindi";
    const response = await placeOrder({}, { customizationText: details });
    expect(response.statusCode).toBe(201);
    const order = await Order.findOne({});
    expect(order.lineItems[0].customizationText).toBe(details);
  });
});

describe("a product's address follows its name", () => {
  it("gives a copied product its own slug when saved, and keeps the old one working", async () => {
    const { updateProductRecord, getProductById } = await import("../services/productStore.js");
    await seedProduct({ id: "wall-art", name: "Ram Lala A3 Framed Artwork (copy)", slug: "ram-lala-a3-framed-artwork-copy" });
    await updateProductRecord("wall-art", { name: "Personalized Photo Wall Art A3" });

    const saved = await Product.findOne({ id: "wall-art" });
    expect(saved.slug).toBe("personalized-photo-wall-art-a3");
    expect(saved.previousSlugs).toContain("ram-lala-a3-framed-artwork-copy");
    expect((await getProductById("ram-lala-a3-framed-artwork-copy")).id).toBe("wall-art");
  });

  it("leaves a slug alone when it already matches the name", async () => {
    const { updateProductRecord } = await import("../services/productStore.js");
    await seedProduct({ id: "card", name: "Classic Visiting Card", slug: "classic-visiting-card-2" });
    await updateProductRecord("card", { price: 90, mrp: 100 });
    const saved = await Product.findOne({ id: "card" });
    expect(saved.slug).toBe("classic-visiting-card-2");
    expect(saved.previousSlugs).toEqual([]);
  });
});

describe("public product API", () => {
  it("leaves out internal fields (sourcing, database ids, tax codes)", async () => {
    await seedProduct({ sku: "SKU-1", asin: "B0TEST", source: "admin", hsnCode: "4911" });
    const list = await request(app).get("/api/products").expect(200);
    const detail = await request(app).get("/api/products/9f7308f9-uuid").expect(200);
    for (const product of [list.body.items[0], detail.body.product]) {
      for (const field of ["_id", "__v", "sku", "asin", "source", "hsnCode", "previousSlugs"]) {
        expect(product).not.toHaveProperty(field);
      }
      expect(product).toMatchObject({ id: "9f7308f9-uuid", price: 100, mrp: 100 });
    }
  });
});
