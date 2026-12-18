import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import express from "express";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

/**
 * The medium and small problems from the full test: minimum quantities, cash
 * payments, private order files, limits per visitor and misspelled searches.
 */
const enquiryMails = vi.hoisted(() => []);

vi.mock("../config/firebaseAdmin.js", () => ({
  verifyFirebaseIdToken: vi.fn(async (token) => {
    if (token !== "customer") throw Object.assign(new Error("Invalid token"), { statusCode: 401 });
    return { uid: "uid-1", email: "buyer@mail.test", auth_time: Math.floor(Date.now() / 1000) };
  }),
  isFirebaseAdminConfigured: () => true,
}));
vi.mock("../services/email/resendService.js", async (load) => ({
  ...(await load()),
  notifyOrderConfirmed: vi.fn(async () => {}),
  sendEnquiryNotification: vi.fn(async (enquiry) => enquiryMails.push(enquiry)),
}));

const { app } = await import("../index.js");
const { Product } = await import("../models/Product.js");
const { Order } = await import("../models/Order.js");
const { User } = await import("../models/User.js");
const { Cart } = await import("../models/Cart.js");
const { Enquiry } = await import("../models/Enquiry.js");
const { issueAuthToken } = await import("../utils/authHelpers.js");
const { signedFileUrl, storedFileRef } = await import("../services/privateFiles.js");
const { clientKey, createLimiter } = await import("../middleware/rateLimits.js");

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

let mongoServer;
let adminToken;

const product = (id, overrides) => ({
  id,
  name: id,
  description: "d",
  category: "Stationery",
  images: ["https://example.com/i.jpg"],
  price: 10,
  mrp: 10,
  stock: 1000,
  status: "active",
  ...overrides,
});

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri("smaller-problems"));
});

beforeEach(async () => {
  enquiryMails.length = 0;
  await Product.create([
    product("letterhead", { name: "Letterhead", minimumOrderQty: 100, quantityStep: 50 }),
    product("calendar", { name: "Wall Calendar" }),
  ]);
  const admin = await User.create({ id: "adm", email: "owner@shop.test", role: "admin" });
  adminToken = issueAuthToken(admin.toObject());
});

afterEach(() => Promise.all([Product, Order, User, Cart, Enquiry].map((model) => model.deleteMany({}))));

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

const asAdmin = (method, url) => request(app)[method](url).set("Authorization", `Bearer ${adminToken}`);
const asCustomer = (method, url) => request(app)[method](url).set("Authorization", "Bearer customer");

const order = (quantity) =>
  request(app)
    .post("/api/orders")
    .field({
      customerName: "Buyer",
      phone: "9876543210",
      email: "buyer@mail.test",
      streetAddress: "1 Street",
      city: "Patna",
      state: "Bihar",
      pincode: "800001",
      paymentMethod: "cod",
      lineItems: JSON.stringify([{ productId: "letterhead", quantity }]),
    });

describe("order quantities", () => {
  it.each([
    [1, "minimum order of 100"],
    [99, "minimum order of 100"],
    [120, "steps of 50"],
  ])("refuses %i letterheads", async (quantity, reason) => {
    const res = await order(quantity);
    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe("INVALID_QUANTITY");
    expect(res.body.message).toContain(reason);
    expect(await Order.countDocuments()).toBe(0);
    expect((await Product.findOne({ id: "letterhead" })).stock).toBe(1000);
  });

  it("accepts the minimum and whole steps above it", async () => {
    expect((await order(100)).statusCode).toBe(201);
    expect((await order(250)).statusCode).toBe(201);
  });

  it("the cart moves a line to a quantity that can be ordered", async () => {
    const added = await asCustomer("post", "/api/cart/items").send({ productId: "letterhead", quantity: 1 });
    expect(added.body.items[0].quantity).toBe(100);

    const changed = await asCustomer("patch", "/api/cart/items/letterhead").send({ quantity: 120 });
    expect(changed.body.items[0].quantity).toBe(150);

    const merged = await asCustomer("post", "/api/cart/merge").send({
      items: [{ productId: "letterhead", quantity: 5000 }],
    });
    expect(merged.body.items[0].quantity).toBe(1000);
  });
});

describe("cash payments", () => {
  it("can be marked as received, and corrected", async () => {
    const { id } = (await order(100)).body.order;
    const paid = await asAdmin("put", `/api/admin/orders/${id}`).send({ paymentStatus: "Paid" });
    expect(paid.body.order.paymentStatus).toBe("Paid");
    const undone = await asAdmin("put", `/api/admin/orders/${id}`).send({ paymentStatus: "Pending" });
    expect(undone.body.order.paymentStatus).toBe("Pending");
  });

  it("an online or cancelled order can't be marked as paid by hand", async () => {
    const { id } = (await order(100)).body.order;
    await Order.updateOne({ id }, { orderStatus: "Cancelled" });
    expect((await asAdmin("put", `/api/admin/orders/${id}`).send({ paymentStatus: "Paid" })).statusCode).toBe(409);
    await Order.updateOne({ id }, { orderStatus: "Placed", paymentMethod: "upi" });
    expect((await asAdmin("put", `/api/admin/orders/${id}`).send({ paymentStatus: "Paid" })).statusCode).toBe(409);
    expect((await Order.findOne({ id })).paymentStatus).toBe("Pending");
  });
});

describe("customers' files", () => {
  const diskPath = (ref) => path.resolve(process.cwd(), "private-uploads", ref.split(":")[2]);

  it("open only from the admin's link, and go with the order", async () => {
    const placed = (await order(100).attach("designFile", PNG, "logo.png")).body.order;
    const ref = placed.uploadedFileURL;
    expect(ref).toMatch(/^private:disk:order-/);
    expect((await request(app).get(`/uploads/${ref.split(":")[2]}`)).statusCode).toBe(404);

    const { uploadedFileURL: link } = (await asAdmin("get", `/api/admin/orders/${placed.id}`)).body.order;
    const opened = await request(app).get(link);
    expect(opened.statusCode).toBe(200);
    expect(opened.body.equals(PNG)).toBe(true);

    // Someone else's file name with this link's signature, or no signature at all.
    const otherRef = Buffer.from("private:disk:order-other.png").toString("base64url");
    expect((await request(app).get(`/api/files/${otherRef}?${link.split("?")[1]}`)).statusCode).toBe(403);
    expect((await request(app).get(link.split("?")[0])).statusCode).toBe(403);

    await asAdmin("delete", `/api/admin/orders/${placed.id}`);
    expect(existsSync(diskPath(ref))).toBe(false);
  });

  it("aren't kept when the order is refused", async () => {
    const { readdirSync, mkdirSync } = await import("node:fs");
    mkdirSync(path.resolve(process.cwd(), "private-uploads"), { recursive: true });
    const list = () => readdirSync(path.resolve(process.cwd(), "private-uploads")).filter((name) => name.includes("refused"));
    expect((await order(1).attach("designFile", PNG, "refused.png")).statusCode).toBe(400);
    expect(list()).toEqual([]);
  });

  it("a link stops working, and can't reach outside the folder", async () => {
    const expired = signedFileUrl("private:disk:a.png", { now: Date.now() - 9 * 60 * 60 * 1000 });
    expect((await request(app).get(expired)).statusCode).toBe(403);
    expect((await request(app).get(signedFileUrl("private:disk:../package.json"))).statusCode).toBe(404);
  });

  it("files from before stay at their address; new Cloudinary ones are private", async () => {
    const old = "https://res.cloudinary.com/shop/image/upload/v1/orders/a.png";
    expect(signedFileUrl(old)).toBe(old);
    expect(signedFileUrl("")).toBe("");
    expect(
      storedFileRef({}, { path: "https://res…", filename: "orders/a", format: "pdf", deliveryType: "private" }),
    ).toBe("private:cloudinary:orders/a.pdf");
  });

  it("the shop's enquiry email has a full link to the sample", async () => {
    await request(app)
      .post("/api/enquiries")
      .field({ institutionName: "School", contactName: "A", email: "a@b.in", requirements: "Papers" })
      .attach("sampleFile", PNG, "paper.png")
      .expect(201);
    const { sampleUrl } = enquiryMails[0];
    expect(sampleUrl).toMatch(/^https?:\/\/[^/]+\/api\/files\//);
    const { pathname, search } = new URL(sampleUrl);
    expect((await request(app).get(pathname + search)).statusCode).toBe(200);

    const { deleteStoredFile } = await import("../services/privateFiles.js");
    await deleteStoredFile((await Enquiry.findOne({})).sampleUrl);
  });
});

describe("request limits", () => {
  const visit = (headers) => ({ headers, ip: "172.70.1.1" });

  afterEach(() => vi.unstubAllEnvs());

  it("count the visitor on Render, not Cloudflare's server", () => {
    vi.stubEnv("RENDER", "true");
    expect(clientKey(visit({ "cf-connecting-ip": "49.36.1.2" }))).toBe("49.36.1.2");
    expect(clientKey(visit({ "cf-connecting-ip": "not-an-address" }))).toBe("172.70.1.1");
  });

  it("ignore that header anywhere else, where a visitor could make it up", () => {
    vi.stubEnv("RENDER", "");
    expect(clientKey(visit({ "cf-connecting-ip": "49.36.1.2" }))).toBe("172.70.1.1");
  });

  it("turn away only the visitor who sends too much", async () => {
    vi.stubEnv("RENDER", "true");
    const small = express();
    small.post("/", createLimiter({ windowMs: 60_000, max: 2, message: "Slow down.", activeInTests: true }), (_req, res) =>
      res.json({ ok: true }),
    );
    const send = (ip) => request(small).post("/").set("CF-Connecting-IP", ip);
    await send("49.36.1.2").expect(200);
    await send("49.36.1.2").expect(200);
    expect((await send("49.36.1.2").expect(429)).body.message).toBe("Slow down.");
    await send("49.36.1.3").expect(200);
  });
});

describe("misspelled searches", () => {
  const search = async (q) => (await request(app).get("/api/products").query({ q })).body.items.map((item) => item.id);

  it.each([
    ["calender", "calendar"],
    ["wall calander", "calendar"],
    ["leterhead", "letterhead"],
  ])("%s finds the %s", async (typed, id) => {
    expect(await search(typed)).toEqual([id]);
  });

  it("still finds nothing for something we don't sell", async () => {
    expect(await search("bicycle")).toEqual([]);
  });
});
