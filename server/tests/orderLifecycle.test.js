import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import crypto from "node:crypto";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

const mails = [];
vi.mock("resend", () => ({
  Resend: class {
    constructor() {
      this.emails = {
        send: async (mail) => {
          mails.push(mail);
          return { data: { id: "mail" }, error: null };
        },
      };
    }
  },
}));

vi.mock("../config.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    appConfig: { ...actual.appConfig, resendApiKey: "re_test_key", adminNotificationEmail: "shop@shop.test" },
  };
});

const razorpay = {
  orders: { create: vi.fn(), fetchPayments: vi.fn() },
  payments: { fetch: vi.fn(), refund: vi.fn() },
  refunds: { fetch: vi.fn() },
};
vi.mock("../config/razorpay.js", () => ({ default: razorpay }));

vi.mock("../config/firebaseAdmin.js", () => ({
  verifyFirebaseIdToken: vi.fn(async () => {
    throw Object.assign(new Error("Invalid token"), { statusCode: 401 });
  }),
  isFirebaseAdminConfigured: () => true,
}));

const { app } = await import("../index.js");
const { Order } = await import("../models/Order.js");
const { Payment } = await import("../models/Payment.js");
const { Product } = await import("../models/Product.js");
const { Coupon } = await import("../models/Coupon.js");
const { User } = await import("../models/User.js");
const { issueAuthToken } = await import("../utils/authHelpers.js");
const { handleWebhookEvent, recordPaymentCaptured, releaseAbandonedOrders, settlePendingRefunds } = await import(
  "../services/paymentService.js"
);

let mongoServer;
let adminToken;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri("order-lifecycle-test"));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  mails.length = 0;
  vi.resetAllMocks();
  razorpay.orders.create.mockImplementation(async () => ({ id: `order_${crypto.randomUUID()}` }));
  razorpay.orders.fetchPayments.mockResolvedValue({ items: [] });
  razorpay.payments.refund.mockImplementation(async (_id, { amount }) => ({ id: "rfnd_1", status: "processed", amount }));
  await Product.create([product("cards", { price: 5, stock: 1000 }), product("pads", { price: 50, stock: 20 })]);
  const admin = await User.create({ id: "adm", email: "owner@shop.test", role: "admin" });
  adminToken = issueAuthToken(admin.toObject());
});

afterEach(async () => {
  await Promise.all([Order, Payment, Product, Coupon, User].map((model) => model.deleteMany({})));
});

const product = (id, overrides) => ({
  id,
  name: `Product ${id}`,
  description: "d",
  category: "Visiting Cards",
  images: ["https://example.com/i.jpg"],
  mrp: overrides.price,
  status: "active",
  ...overrides,
});

const stockOf = async (id) => (await Product.findOne({ id })).stock;
const usesOf = async (code) => (await Coupon.findOne({ code })).timesUsed;

const place = ({ paymentMethod = "cod", lineItems = [{ productId: "cards", quantity: 100 }], ...extra } = {}) =>
  request(app)
    .post(paymentMethod === "cod" ? "/api/orders" : "/api/create-order")
    .field({
      customerName: "Buyer",
      phone: "9876543210",
      email: "buyer@mail.test",
      streetAddress: "1 Street",
      city: "Patna",
      state: "Bihar",
      pincode: "800001",
      paymentMethod,
      lineItems: JSON.stringify(lineItems),
      ...extra,
    });

const placed = async (options) => {
  const res = await place(options);
  expect(res.statusCode).toBe(201);
  return res.body.order;
};

const pay = (order, paymentId = `pay_${order.orderId}`) =>
  recordPaymentCaptured({ razorpayOrderId: order.razorpayOrderId, razorpayPaymentId: paymentId });

const placedAndPaid = async () => {
  const order = await placed({ paymentMethod: "upi" });
  return (await pay(order)).order;
};

const cancel = (order) => request(app).post(`/api/orders/customer/${order.id}/cancel`);
const cancelPayment = (order) => request(app).post(`/api/orders/customer/${order.id}/cancel-payment`);
const asAdmin = (method, path) => request(app)[method](path).set("Authorization", `Bearer ${adminToken}`);
const setStatus = (order, orderStatus, extra) =>
  asAdmin("put", `/api/admin/orders/${order.id}`).send({ orderStatus, ...extra });

const mailsTo = (to) => mails.filter((mail) => mail.to === to);
const settle = () => new Promise((resolve) => setTimeout(resolve, 60));

describe("stock goes back exactly once", () => {
  it("when several cancel requests arrive together", async () => {
    const order = await placed();
    expect(await stockOf("cards")).toBe(900);

    const results = await Promise.all(Array.from({ length: 6 }, () => cancel(order)));

    expect(results.filter((res) => res.statusCode === 200)).toHaveLength(1);
    expect(await stockOf("cards")).toBe(1000);
  });

  it("when the shop cancels, and again only after it reopens the order", async () => {
    const order = await placed();

    expect((await setStatus(order, "Cancelled")).statusCode).toBe(200);
    expect(await stockOf("cards")).toBe(1000);

    await setStatus(order, "Placed");
    expect(await stockOf("cards")).toBe(900);
    await setStatus(order, "Cancelled");
    expect(await stockOf("cards")).toBe(1000);
  });

  it("when the shop deletes an order that was never sent, but not one that was", async () => {
    const unsent = await placed();
    const sent = await placed();
    await setStatus(sent, "Shipped");
    const cancelled = await placed();
    await cancel(cancelled);
    expect(await stockOf("cards")).toBe(800);

    for (const order of [unsent, sent, cancelled]) {
      expect((await asAdmin("delete", `/api/admin/orders/${order.id}`)).statusCode).toBe(200);
    }

    expect(await stockOf("cards")).toBe(900);
  });

  it("for orders from before the stockHeld flag", async () => {
    const order = await placed();
    await Order.collection.updateOne({ id: order.id }, { $unset: { stockHeld: "" } });
    await cancel(order);
    expect(await stockOf("cards")).toBe(1000);
  });

  it("refuses to reopen an order whose items have been sold since", async () => {
    const order = await placed({ lineItems: [{ productId: "pads", quantity: 15 }] });
    await cancel(order);
    await placed({ lineItems: [{ productId: "pads", quantity: 10 }] });

    const res = await setStatus(order, "Placed");

    expect(res.statusCode).toBe(409);
    expect(await stockOf("pads")).toBe(10);
    expect((await Order.findOne({ id: order.id })).orderStatus).toBe("Cancelled");
  });

  it("doesn't let an out-of-date admin page bring a cancelled order back", async () => {
    const order = await placed();
    await cancel(order);

    const res = await setStatus(order, "Confirmed", { currentStatus: "Placed" });

    expect(res.statusCode).toBe(409);
    expect((await Order.findOne({ id: order.id })).orderStatus).toBe("Cancelled");
  });
});

describe("abandoned online payments", () => {
  const abandon = (order) =>
    Order.collection.updateOne({ id: order.id }, { $set: { createdAt: new Date(Date.now() - 61 * 60 * 1000) } });

  it("give their items back after an hour, and not before", async () => {
    const order = await placed({ paymentMethod: "upi" });
    await releaseAbandonedOrders();
    expect(await stockOf("cards")).toBe(900);

    await abandon(order);
    await releaseAbandonedOrders();
    await releaseAbandonedOrders();

    expect(await stockOf("cards")).toBe(1000);
    expect((await Order.findOne({ id: order.id })).orderStatus).toBe("PaymentFailed");
  });

  it("are confirmed instead when Razorpay did take the money", async () => {
    const order = await placed({ paymentMethod: "upi" });
    await abandon(order);
    razorpay.orders.fetchPayments.mockResolvedValue({
      items: [{ id: "pay_f", status: "failed" }, { id: "pay_ok", status: "captured", method: "upi" }],
    });

    await releaseAbandonedOrders();

    expect(await Order.findOne({ id: order.id })).toMatchObject({
      orderStatus: "Placed",
      paymentStatus: "Paid",
      razorpayPaymentId: "pay_ok",
    });
    expect(await stockOf("cards")).toBe(900);
  });

  it("are left alone while Razorpay can't be asked", async () => {
    const order = await placed({ paymentMethod: "upi" });
    await abandon(order);
    razorpay.orders.fetchPayments.mockRejectedValue(new Error("offline"));
    await releaseAbandonedOrders();
    expect((await Order.findOne({ id: order.id })).orderStatus).toBe("PaymentPending");
  });
});

describe("a payment that arrives late", () => {
  it("reopens the order, takes the stock again and tells everyone", async () => {
    const order = await placed({ paymentMethod: "upi" });
    await cancelPayment(order);
    expect(await stockOf("cards")).toBe(1000);

    const { order: revived } = await pay(order);
    await settle();

    expect(revived).toMatchObject({ orderStatus: "Placed", paymentStatus: "Paid" });
    expect(revived.statusHistory.at(-1).note).toMatch(/Paid after the payment was cancelled/);
    expect(await stockOf("cards")).toBe(900);
    expect(mailsTo("buyer@mail.test")).toHaveLength(1);
    expect(mailsTo("shop@shop.test")).toHaveLength(1);
  });

  it("is honoured even when the items have sold out, with a warning", async () => {
    const order = await placed({ paymentMethod: "upi", lineItems: [{ productId: "pads", quantity: 15 }] });
    await cancelPayment(order);
    await placed({ lineItems: [{ productId: "pads", quantity: 10 }] });

    const { order: revived } = await pay(order);

    expect(revived.orderStatus).toBe("Placed");
    expect(revived.statusHistory.at(-1).note).toMatch(/Not enough stock left for Product pads/);
    expect(await stockOf("pads")).toBe(10);
    // It never took the items, so cancelling must not add them.
    await cancel(revived);
    expect(await stockOf("pads")).toBe(10);
  });

  it("leaves an order the shop cancelled cancelled, and tells the shop to refund it", async () => {
    const order = await placed({ paymentMethod: "upi" });
    await setStatus(order, "Cancelled");

    const { order: after } = await pay(order);
    await settle();

    expect(after).toMatchObject({ orderStatus: "Cancelled", paymentStatus: "Paid" });
    expect(mailsTo("shop@shop.test")[0].subject).toMatch(/Payment received for a cancelled order/);
  });

  it("is recorded once when the browser and the webhook report it together", async () => {
    const order = await placed({ paymentMethod: "upi" });
    await Promise.all([pay(order), pay(order), pay(order)]);
    const saved = await Order.findOne({ id: order.id });
    expect(saved.statusHistory.map((entry) => entry.status)).toEqual(["PaymentPending", "Placed"]);
    expect(await Payment.countDocuments()).toBe(1);
  });
});

describe("cancelling an order that was paid online", () => {
  it("refunds it in full and emails the shop", async () => {
    const order = await placedAndPaid();

    const res = await cancel(order);
    await settle();

    expect(res.statusCode).toBe(200);
    expect(razorpay.payments.refund).toHaveBeenCalledTimes(1);
    expect(razorpay.payments.refund).toHaveBeenCalledWith(
      order.razorpayPaymentId,
      expect.objectContaining({ amount: Math.round(order.price * 100) }),
    );
    expect(res.body.order).toMatchObject({ paymentStatus: "Refunded", orderStatus: "Refunded", refundStatus: "refunded" });
    expect(res.body.order.statusHistory.map((entry) => entry.status)).toContain("Cancelled");
    expect(await stockOf("cards")).toBe(1000);
    const mail = mailsTo("shop@shop.test").find((entry) => /cancelled by the customer/i.test(entry.subject));
    expect(mail.text).toMatch(/was refunded to the customer/);
  });

  it("asks for one refund only, however many cancels arrive", async () => {
    const order = await placedAndPaid();
    await Promise.all([cancel(order), cancel(order), cancel(order)]);
    expect(razorpay.payments.refund).toHaveBeenCalledTimes(1);
  });

  it("finishes a refund that was still on its way, with or without the webhook", async () => {
    razorpay.payments.refund.mockResolvedValue({ id: "rfnd_2", status: "pending", amount: 0 });
    const order = await placedAndPaid();
    const { body } = await cancel(order);
    expect(body.order).toMatchObject({ orderStatus: "Cancelled", refundStatus: "processing", refundId: "rfnd_2" });

    const amount = order.price * 100;
    razorpay.refunds.fetch.mockResolvedValue({ id: "rfnd_2", status: "processed", amount });
    await Promise.all([
      settlePendingRefunds(),
      handleWebhookEvent("refund.processed", {
        payload: { refund: { entity: { id: "rfnd_2", payment_id: order.razorpayPaymentId, amount, status: "processed" } } },
      }),
    ]);

    expect(await Order.findOne({ id: order.id })).toMatchObject({ orderStatus: "Refunded", refundStatus: "refunded" });
    expect((await Payment.findOne()).refundHistory).toHaveLength(1);
  });

  it("still cancels when the refund fails, and lets the shop try again", async () => {
    razorpay.payments.refund.mockRejectedValueOnce({ error: { description: "Your account has insufficient balance." } });
    const order = await placedAndPaid();

    const res = await cancel(order);
    await settle();

    expect(res.statusCode).toBe(200);
    expect(res.body.order).toMatchObject({ orderStatus: "Cancelled", paymentStatus: "Paid", refundStatus: "failed" });
    expect(mailsTo("shop@shop.test").at(-1).text).toMatch(/insufficient balance/);

    const retry = await asAdmin("post", `/api/admin/orders/${order.id}/refund`);
    expect(retry.statusCode).toBe(200);
    expect(retry.body.order.paymentStatus).toBe("Refunded");
  });

  it("doesn't mark a refunded order paid again when an old webhook is repeated", async () => {
    const order = await placedAndPaid();
    await cancel(order);
    await pay(order, order.razorpayPaymentId);
    expect(await Order.findOne({ id: order.id })).toMatchObject({ orderStatus: "Refunded", paymentStatus: "Refunded" });
    expect((await Payment.findOne()).status).toBe("refunded");
  });
});

describe("refunding from the admin", () => {
  it("is for the shop only", async () => {
    const order = await placedAndPaid();
    expect((await request(app).post(`/api/admin/orders/${order.id}/refund`)).statusCode).toBe(401);
  });

  it("needs the order to be cancelled, and to have been paid online", async () => {
    const live = await placedAndPaid();
    expect((await asAdmin("post", `/api/admin/orders/${live.id}/refund`)).statusCode).toBe(409);

    const cod = await placed();
    await setStatus(cod, "Cancelled");
    expect((await asAdmin("post", `/api/admin/orders/${cod.id}/refund`)).statusCode).toBe(409);
    expect(razorpay.payments.refund).not.toHaveBeenCalled();
  });

  it("never happens by itself when the shop cancels", async () => {
    const order = await placedAndPaid();
    await setStatus(order, "Cancelled");
    expect(razorpay.payments.refund).not.toHaveBeenCalled();
  });
});

describe("coupons with a limited number of uses", () => {
  const coupon = (overrides) =>
    Coupon.create({ code: "ONCE", type: "flat", value: 50, minOrderValue: 0, isActive: true, ...overrides });

  it("go to exactly as many orders as allowed when checkouts race", async () => {
    await coupon({ usageLimit: 1 });

    const results = await Promise.all(Array.from({ length: 5 }, () => place({ couponCode: "once" })));

    expect(results.map((res) => res.statusCode).sort()).toEqual([201, 409, 409, 409, 409]);
    expect(await usesOf("ONCE")).toBe(1);
    expect(await stockOf("cards")).toBe(900);
  });

  it("are given back when the payment is cancelled or the order is", async () => {
    await coupon({ usageLimit: 1 });

    await cancelPayment(await placed({ paymentMethod: "upi", couponCode: "ONCE" }));
    expect(await usesOf("ONCE")).toBe(0);

    await cancel(await placed({ couponCode: "ONCE" }));
    expect(await usesOf("ONCE")).toBe(0);
  });

  it("are given back when the payment can't even start", async () => {
    await coupon({ usageLimit: 1 });
    razorpay.orders.create.mockRejectedValue(new Error("down"));
    expect((await place({ paymentMethod: "upi", couponCode: "ONCE" })).statusCode).toBe(500);
    expect(await usesOf("ONCE")).toBe(0);
    expect(await stockOf("cards")).toBe(1000);
  });
});

describe("design files", () => {
  const PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );

  it("all reach the order, each labelled, even when they share a name", async () => {
    const res = await place({
      lineItems: [
        { productId: "cards", quantity: 100 },
        { productId: "pads", quantity: 2 },
      ],
      designFilesMeta: JSON.stringify([
        { productId: "cards", side: "Front", designNumber: 1, note: "100 pcs" },
        { productId: "cards", side: "Back", designNumber: 1 },
        { productId: "not-in-this-order", side: "Front" },
      ]),
    })
      .attach("designFiles", PNG, "print.png")
      .attach("designFiles", PNG, "print.png")
      .attach("designFiles", PNG, "print.png")
      .attach("designFile", PNG, "my-own.png");

    expect(res.statusCode).toBe(201);
    const { designFiles, uploadedFileURL } = res.body.order;
    expect(designFiles.map(({ productName, side }) => [productName, side])).toEqual([
      ["Product cards", "Front"],
      ["Product cards", "Back"],
      ["", "Front"],
    ]);
    expect(designFiles[0].note).toBe("100 pcs");
    expect(uploadedFileURL).toMatch(/my_own\.png$/);

    const files = [uploadedFileURL, ...designFiles.map((file) => file.url)].map((ref) =>
      path.resolve(process.cwd(), "private-uploads", ref.replace("private:disk:", "")),
    );
    expect(new Set(files).size).toBe(4);
    for (const file of files) {
      expect(existsSync(file)).toBe(true);
      rmSync(file);
    }
  });
});

describe("editing a product's stock", () => {
  const save = (payload) => asAdmin("put", "/api/admin/products/cards").send(payload);

  it("keeps the sales made while the form was open", async () => {
    await placed(); // 1000 -> 900 while the admin's form still says 1000
    const res = await save({ name: "Product cards", stock: 1200, stockWas: 1000 });
    expect(res.body.product.stock).toBe(1100);
    expect(await stockOf("cards")).toBe(1100);
  });

  it("never goes below zero, and leaves stock alone when it wasn't changed", async () => {
    await placed();
    await save({ name: "Product cards", leadTime: "2 days" });
    expect(await stockOf("cards")).toBe(900);
    await save({ stock: 0, stockWas: 1000 });
    expect(await stockOf("cards")).toBe(0);
  });
});
