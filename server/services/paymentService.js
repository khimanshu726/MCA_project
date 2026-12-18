import crypto from "node:crypto";
import { Payment } from "../models/Payment.js";
import { WebhookLog } from "../models/WebhookLog.js";
import { Order } from "../models/Order.js";
import { getOrderById, setOrderFields } from "./orderStore.js";
import { changeOrderStatus } from "./orderLifecycle.js";
import { notifyOrderConfirmed, sendAdminOrderCancelledEmail, sendPaymentFailed } from "./email/resendService.js";
import razorpayInstance from "../config/razorpay.js";
import { allowedOrderStatuses } from "../utils/orderHelpers.js";

const timingSafeHexEqual = (expected, received) => {
  const expectedBuffer = Buffer.from(expected, "hex");
  let receivedBuffer;
  try {
    receivedBuffer = Buffer.from(received, "hex");
  } catch {
    return false;
  }
  if (expectedBuffer.length !== receivedBuffer.length) return false;
  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
};

/**
 * Verifies the checkout-callback signature Razorpay hands to the browser:
 * HMAC-SHA256(`${order_id}|${payment_id}`) keyed with the API key secret.
 * This is the only proof a payment succeeded that the frontend is allowed
 * to relay — the payload itself is never trusted.
 */
export const verifyPaymentSignature = ({ razorpayOrderId, razorpayPaymentId, signature }) => {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret || !razorpayOrderId || !razorpayPaymentId || !signature) return false;

  const expected = crypto.createHmac("sha256", secret).update(`${razorpayOrderId}|${razorpayPaymentId}`).digest("hex");
  return timingSafeHexEqual(expected, signature);
};

/**
 * Verifies a webhook delivery: HMAC-SHA256 over the *raw* request body,
 * keyed with the dedicated webhook secret (a separate credential from the
 * API key secret, configured on the Razorpay dashboard).
 */
export const verifyWebhookSignature = (rawBody, signature) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !rawBody || !signature) return false;

  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  return timingSafeHexEqual(expected, signature);
};

const findOrCreatePayment = async ({ razorpayOrderId, razorpayPaymentId, order, defaults }) => {
  if (razorpayPaymentId) {
    const existing = await Payment.findOne({ razorpayPaymentId });
    if (existing) return { payment: existing, created: false };
  }

  try {
    const payment = await Payment.create({
      id: crypto.randomUUID(),
      razorpayOrderId,
      razorpayPaymentId: razorpayPaymentId || undefined,
      orderId: order?.orderId || "",
      customerId: order?.customerId || null,
      amount: order?.price ?? 0,
      currency: "INR",
      ...defaults,
    });
    return { payment, created: true };
  } catch (error) {
    // Unique-index race: the webhook and the client verify call can both
    // try to record the same captured payment — whichever loses refetches.
    if (error?.code === 11000 && razorpayPaymentId) {
      const payment = await Payment.findOne({ razorpayPaymentId });
      if (payment) return { payment, created: false };
    }
    throw error;
  }
};

/**
 * Idempotently marks a payment captured: records the Payment document and
 * confirms the order it pays for. Safe to call from the client verify
 * endpoint, the payment.captured webhook and the upkeep job: whichever comes
 * second changes nothing.
 *
 * The money is real whatever happened to the order in the meantime:
 * - still waiting for it: the order is placed;
 * - given up on (the customer closed the payment window, or took over an hour)
 *   and paid after all: the order is reopened, with a note, and takes its
 *   items out of stock again if they're there;
 * - cancelled by the shop: it stays cancelled, is marked paid, and the shop is
 *   told, so it can refund it.
 */
export const recordPaymentCaptured = async ({ razorpayOrderId, razorpayPaymentId, method = "", gatewayResponse = null }) => {
  const order = await getOrderById(razorpayOrderId);
  if (!order) return { order: null, payment: null };

  const { payment, created } = await findOrCreatePayment({
    razorpayOrderId,
    razorpayPaymentId,
    order,
    defaults: { status: "captured", method, gatewayResponse },
  });

  if (!created && !["captured", "refunded", "partially_refunded"].includes(payment.status)) {
    payment.status = "captured";
    if (method) payment.method = method;
    if (gatewayResponse) payment.gatewayResponse = gatewayResponse;
    await payment.save();
  }

  if (["Paid", "Refunded"].includes(order.paymentStatus)) return { order, payment };

  const paid = { paymentStatus: "Paid", razorpayPaymentId };
  let result = await changeOrderStatus(order.id, {
    from: ["PaymentPending"],
    to: "Placed",
    note: "Payment captured.",
    set: paid,
  });
  if (!result.changed) {
    result = await changeOrderStatus(order.id, {
      from: ["PaymentFailed"],
      to: "Placed",
      note: "Paid after the payment was cancelled.",
      // The shop should see it as a new order even if it had opened it before.
      set: { ...paid, notificationStatus: "Unread" },
      evenIfShort: true,
    });
  }

  if (result.changed) {
    // This path runs from several places at once; notifyOrderConfirmed claims
    // the send atomically, so only one of them dispatches. Fire-and-forget: a
    // slow or failing mailer must not delay recording the capture (which is
    // what keeps the gateway's retry loop satisfied).
    notifyOrderConfirmed(result.order).catch((error) => {
      console.error(`Order confirmation email failed for ${result.order.orderId}:`, error);
    });
    return { order: result.order, payment };
  }

  // Someone else recorded it first, or the order is in another state.
  const marked = await Order.findOneAndUpdate(
    { _id: result.order._id, paymentStatus: { $nin: ["Paid", "Refunded"] } },
    { $set: paid },
    { returnDocument: "after" },
  ).lean();

  if (marked?.orderStatus === "Cancelled") {
    sendAdminOrderCancelledEmail(marked, { paidAfterCancelling: true }).catch((error) => {
      console.error(`[email] paid-after-cancel alert failed for ${marked.orderId}:`, error);
    });
  }

  return { order: marked || (await getOrderById(order.id)), payment };
};

/**
 * Records a failed attempt. The order deliberately STAYS in PaymentPending —
 * a declined card is not an abandoned checkout, and the customer can retry
 * against the same Razorpay order. Reserved stock is only released by the
 * explicit cancel-payment endpoint (or a later successful capture).
 */
export const recordPaymentFailed = async ({ razorpayOrderId, razorpayPaymentId, reason = "", gatewayResponse = null }) => {
  const order = await getOrderById(razorpayOrderId);

  const { payment, created } = await findOrCreatePayment({
    razorpayOrderId,
    razorpayPaymentId,
    order,
    defaults: { status: "failed", failureReason: reason, gatewayResponse },
  });

  // Never let a stale failed webhook downgrade an already-captured payment.
  if (!created && payment.status !== "captured" && payment.status !== "failed") {
    payment.status = "failed";
    payment.failureReason = reason;
    await payment.save();
  }

  // Email the customer once, only on the FIRST failure record for this payment
  // (`created`), so Razorpay's webhook retries don't send duplicates. Best-
  // effort — never affects the webhook/verify response.
  if (created && order?.email) {
    sendPaymentFailed(order, { reason }).catch((error) => {
      console.error(`[email] payment-failed email failed for ${order.orderId}:`, error);
    });
  }

  return { order, payment };
};

/**
 * Records a refund the gateway has completed. Called with the answer to our
 * own request, by the refund.processed webhook and by the upkeep job, in any
 * order and more than once; each refund is counted once.
 */
export const applyRefundProcessed = async ({ razorpayPaymentId, refundId, amount, status = "processed", notes = "" }) => {
  await Payment.updateOne(
    { razorpayPaymentId, "refundHistory.refundId": { $ne: refundId } },
    { $push: { refundHistory: { refundId, amount, status, notes, processedAt: new Date() } } },
  );
  const payment = await Payment.findOne({ razorpayPaymentId });
  if (!payment) return { payment: null, order: null };

  payment.refundId = refundId;
  payment.refundStatus = status;
  payment.status = refundedSoFar(payment) >= payment.amount ? "refunded" : "partially_refunded";
  await payment.save();

  if (payment.status !== "refunded") {
    return { payment, order: await getOrderById(payment.razorpayOrderId) };
  }

  const refunded = { paymentStatus: "Refunded", refundStatus: "refunded", refundId, refundError: "" };
  const { order, changed } = await changeOrderStatus(payment.razorpayOrderId, {
    from: allowedOrderStatuses.filter((value) => value !== "Refunded"),
    to: "Refunded",
    note: "Refund processed by gateway.",
    set: refunded,
  });
  return { payment, order: changed || !order ? order : await setOrderFields(order.id, refunded) };
};

const refundedSoFar = (payment) => payment.refundHistory.reduce((sum, entry) => sum + entry.amount, 0);

// A request that was cut off (a restart) may be made again after this long.
// Razorpay refuses to return more than was paid, so it can't be paid out twice.
const REFUND_RETRY_AFTER_MS = 10 * 60 * 1000;

const refuse = (message) => Object.assign(new Error(message), { statusCode: 409 });

// The SDK rejects with { error: { description } } rather than an Error.
const gatewayMessage = (error) => error?.error?.description || error?.message || "Razorpay didn't accept the refund.";

const failRefund = (orderId, message) => setOrderFields(orderId, { refundStatus: "failed", refundError: message });

/**
 * Returns everything an order was paid online, through Razorpay.
 *
 * Never throws for a refund the gateway refuses: the order is marked
 * "failed" with the reason, so it shows in the admin instead of being lost.
 * It does throw (409) when there is nothing to refund.
 */
export const refundOrder = async (id) => {
  const order = await getOrderById(id);
  if (!order) return null;
  if (order.paymentStatus !== "Paid") throw refuse("This order has no payment to refund.");
  if (!order.razorpayPaymentId) {
    throw refuse("This order wasn't paid online, so it has to be refunded by hand.");
  }

  // Only one request may ask the gateway, however many arrive together.
  const claimed = await Order.findOneAndUpdate(
    {
      _id: order._id,
      paymentStatus: "Paid",
      $or: [
        { refundStatus: { $nin: ["processing", "refunded"] } },
        {
          refundStatus: "processing",
          refundId: { $in: ["", null] },
          refundRequestedAt: { $lt: new Date(Date.now() - REFUND_RETRY_AFTER_MS) },
        },
      ],
    },
    { $set: { refundStatus: "processing", refundError: "", refundId: "", refundRequestedAt: new Date() } },
    { returnDocument: "after" },
  ).lean();
  if (!claimed) return getOrderById(order.id);

  if (!razorpayInstance) {
    return failRefund(order.id, "Online payments are not configured on this server.");
  }

  const { razorpayPaymentId } = claimed;
  try {
    const payment = await Payment.findOne({ razorpayPaymentId });
    const amount = (payment?.amount ?? claimed.price) - (payment ? refundedSoFar(payment) : 0);
    const refund = await razorpayInstance.payments.refund(razorpayPaymentId, {
      amount: Math.round(amount * 100),
      notes: { order: claimed.orderId },
    });
    return await recordRefundState(claimed, refund);
  } catch (error) {
    const message = gatewayMessage(error);
    console.error(`Refund failed for ${claimed.orderId}: ${message}`);
    return failRefund(order.id, message);
  }
};

// What the gateway says about a refund: done, on its way, or failed.
const recordRefundState = async (order, refund) => {
  if (refund.status === "processed") {
    const { order: refunded } = await applyRefundProcessed({
      razorpayPaymentId: order.razorpayPaymentId,
      refundId: refund.id,
      amount: (refund.amount || 0) / 100,
    });
    if (refunded) return refunded;
  }
  if (refund.status === "failed") return failRefund(order.id, "Razorpay couldn't complete the refund.");
  return setOrderFields(order.id, { refundId: refund.id });
};

/**
 * Asks Razorpay how refunds that were still on their way are doing, so an
 * order doesn't wait forever for a webhook that was missed or never set up.
 */
export const settlePendingRefunds = async () => {
  if (!razorpayInstance) return;
  const waiting = await Order.find({ refundStatus: "processing", refundId: { $nin: ["", null] } })
    .limit(50)
    .lean();
  for (const order of waiting) {
    try {
      await recordRefundState(order, await razorpayInstance.refunds.fetch(order.refundId));
    } catch (error) {
      console.warn(`Couldn't check the refund for ${order.orderId}: ${gatewayMessage(error)}`);
    }
  }
};

// Payments that take longer than this are treated as abandoned.
export const ABANDONED_AFTER_MS = 60 * 60 * 1000;
// Past this, give up on asking the gateway and release the items anyway.
const STOP_ASKING_AFTER_MS = 24 * 60 * 60 * 1000;

/**
 * Closes online orders nobody finished paying for, so their items go back on
 * sale. A customer who closes the tab never tells us, and each of those used
 * to keep its items out of stock for good.
 *
 * Razorpay is asked first: if the payment did go through and only the news of
 * it was lost, the order is confirmed instead.
 */
export const releaseAbandonedOrders = async (now = Date.now()) => {
  const abandoned = await Order.find({
    orderStatus: "PaymentPending",
    createdAt: { $lt: new Date(now - ABANDONED_AFTER_MS) },
  })
    .sort({ createdAt: 1 })
    .limit(50)
    .lean();

  for (const order of abandoned) {
    try {
      if (razorpayInstance && order.razorpayOrderId) {
        const tooOldToAsk = now - new Date(order.createdAt).getTime() > STOP_ASKING_AFTER_MS;
        let payments = [];
        try {
          payments = (await razorpayInstance.orders.fetchPayments(order.razorpayOrderId)).items || [];
        } catch (error) {
          if (!tooOldToAsk) throw error;
        }

        const captured = payments.find((payment) => payment.status === "captured");
        if (captured) {
          await recordPaymentCaptured({
            razorpayOrderId: order.razorpayOrderId,
            razorpayPaymentId: captured.id,
            method: captured.method || "",
            gatewayResponse: captured,
          });
          continue;
        }
        // The bank has approved it but the money hasn't moved yet.
        if (!tooOldToAsk && payments.some((payment) => payment.status === "authorized")) continue;
      }

      await changeOrderStatus(order.id, {
        from: ["PaymentPending"],
        to: "PaymentFailed",
        note: "Payment never completed; items released.",
      });
    } catch (error) {
      console.warn(`Couldn't close the unpaid order ${order.orderId}: ${gatewayMessage(error)}`);
    }
  }
};

const UPKEEP_INTERVAL_MS = 5 * 60 * 1000;

/** Runs both jobs now and every five minutes; returns a function that stops them. */
export const startOrderUpkeep = ({ intervalMs = UPKEEP_INTERVAL_MS } = {}) => {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await releaseAbandonedOrders();
      await settlePendingRefunds();
    } catch (error) {
      console.error("[order-upkeep] failed:", error);
    } finally {
      running = false;
    }
  };
  run();
  const timer = setInterval(run, intervalMs);
  timer.unref?.();
  return () => clearInterval(timer);
};

/**
 * Dispatches a verified webhook event. Assumes the signature has already
 * been checked and the event logged; returns how the event was handled so
 * the controller can finalize the WebhookLog entry.
 */
export const handleWebhookEvent = async (eventName, payload) => {
  const paymentEntity = payload?.payload?.payment?.entity;
  const refundEntity = payload?.payload?.refund?.entity;

  switch (eventName) {
    case "payment.captured":
    case "order.paid": {
      const razorpayOrderId = paymentEntity?.order_id;
      const razorpayPaymentId = paymentEntity?.id;
      if (!razorpayOrderId || !razorpayPaymentId) return { status: "ignored", detail: "Missing payment entity." };

      await recordPaymentCaptured({
        razorpayOrderId,
        razorpayPaymentId,
        method: paymentEntity.method || "",
        gatewayResponse: paymentEntity,
      });
      return { status: "processed" };
    }
    case "payment.failed": {
      const razorpayOrderId = paymentEntity?.order_id;
      if (!razorpayOrderId) return { status: "ignored", detail: "Missing payment entity." };

      await recordPaymentFailed({
        razorpayOrderId,
        razorpayPaymentId: paymentEntity.id,
        reason: paymentEntity.error_description || paymentEntity.error_code || "Payment failed.",
        gatewayResponse: paymentEntity,
      });
      return { status: "processed" };
    }
    case "refund.processed": {
      if (!refundEntity?.payment_id) return { status: "ignored", detail: "Missing refund entity." };

      await applyRefundProcessed({
        razorpayPaymentId: refundEntity.payment_id,
        refundId: refundEntity.id,
        amount: (refundEntity.amount || 0) / 100,
        status: refundEntity.status || "processed",
      });
      return { status: "processed" };
    }
    case "refund.failed": {
      const order = refundEntity?.payment_id
        ? await Order.findOne({ razorpayPaymentId: refundEntity.payment_id, refundId: refundEntity.id }).lean()
        : null;
      if (!order) return { status: "ignored", detail: "No order is waiting for this refund." };

      const failed = await failRefund(order.id, "Razorpay couldn't complete the refund.");
      await sendAdminOrderCancelledEmail(failed);
      return { status: "processed" };
    }
    default:
      return { status: "ignored", detail: `Unhandled event: ${eventName}` };
  }
};

export const logWebhookEvent = async ({ eventId, event, payload, signatureValid }) => {
  try {
    const log = await WebhookLog.create({ eventId, event, payload, signatureValid, processingStatus: "processing" });
    return { log, duplicate: false, existing: null };
  } catch (error) {
    if (error?.code === 11000) {
      // Duplicate delivery. The caller decides whether to skip (already
      // processed) or reprocess (previous attempt failed mid-flight).
      const existing = await WebhookLog.findOne({ eventId });
      return { log: null, duplicate: true, existing };
    }
    throw error;
  }
};
