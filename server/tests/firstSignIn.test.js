import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

const sendMock = vi.fn(async () => ({ data: { id: "x" }, error: null }));
vi.mock("resend", () => ({
  Resend: class {
    constructor() {
      this.emails = { send: sendMock };
    }
  },
}));
vi.mock("../config/firebaseAdmin.js", () => ({
  verifyFirebaseIdToken: async (token) => ({
    uid: token,
    email: `${token}@example.com`,
    email_verified: true,
    auth_time: Math.floor(Date.now() / 1000),
    firebase: { sign_in_provider: "password" },
  }),
  isFirebaseAdminConfigured: () => true,
  revokeFirebaseSessions: async () => {},
}));

const { app } = await import("../index.js");
const { User } = await import("../models/User.js");
const { Cart } = await import("../models/Cart.js");
const { Wishlist } = await import("../models/Wishlist.js");
const { Product } = await import("../models/Product.js");

let mongo;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri("first-sign-in"));
  await Promise.all([User, Cart, Wishlist, Product].map((model) => model.init()));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

afterEach(async () => {
  await Promise.all([User, Cart, Wishlist, Product].map((model) => model.deleteMany({})));
});

// What the site really sends the moment a new customer signs in: several
// requests at once, each of which needs a record nobody has made yet.
describe("a new customer's first requests, all at once", () => {
  it("make one customer, one cart holding the guest's items, and one wishlist", async () => {
    await Product.create({
      id: "cards",
      name: "Cards",
      description: "d",
      category: "Visiting Cards",
      images: ["https://e.com/i.jpg"],
      price: 4,
      mrp: 4,
      stock: 1000,
      status: "active",
    });

    for (let round = 0; round < 5; round += 1) {
      const token = `new${round}`;
      const as = (pending) => pending.set("Authorization", `Bearer ${token}`);
      const answers = await Promise.all([
        as(request(app).get("/api/auth/customer/me")),
        as(request(app).get("/api/cart")),
        as(request(app).get("/api/wishlist")),
        as(request(app).get("/api/addresses")),
        as(request(app).post("/api/cart/merge").send({ items: [{ productId: "cards", quantity: 10 }] })),
        as(request(app).get("/api/wishlist")),
      ]);

      expect(answers.map((answer) => answer.status)).toEqual([200, 200, 200, 200, 200, 200]);

      const customers = await User.find({ firebaseUid: token });
      expect(customers).toHaveLength(1);
      const carts = await Cart.find({ customerId: customers[0].id });
      expect(carts).toHaveLength(1);
      expect(carts[0].items.map((item) => [item.productId, item.quantity])).toEqual([["cards", 10]]);
    }

    expect(await Wishlist.countDocuments()).toBe(5);
  });
});
