import crypto from "node:crypto";
import razorpayInstance from "../config/razorpay.js";
import { CustomerPhoto } from "../models/CustomerPhoto.js";
import { uploadedFilesOf } from "../config/uploadStorage.js";
import { createOrderRecord, getOrderById, listOrders, setOrderFields } from "../services/orderStore.js";
import {
  changeOrderStatus,
  deleteOrderAndReleaseStock,
  reserveLineItems,
  returnLineItems,
} from "../services/orderLifecycle.js";
import { getProductsByIds } from "../services/productStore.js";
import { computeCartPricing } from "../services/pricingService.js";
import { getUnitPrice } from "../../src/utils/tierPricing.js";
import { orderQuantityProblem } from "../../src/utils/productAvailability.js";
import { deleteStoredFile, storedFileRef, withFileLinks } from "../services/privateFiles.js";
import { claimCouponUse, findCouponByCode, releaseCouponUse, validateCoupon } from "../services/couponStore.js";
import {
  notifyOrderConfirmed,
  sendAdminOrderCancelledEmail,
  sendDeliveryEmail,
  sendShipmentEmail,
} from "../services/email/resendService.js";
import { COURIER_IDS } from "../../src/utils/couriers.js";
import {
  allowedNotificationStatuses,
  allowedOrderStatuses,
  allowedPaymentStatuses,
  createOrderId,
  hasErrors,
  normalizeLineItems,
  parseLineItems,
  unconfirmedOrderStatuses,
  validateOrderPayload,
} from "../utils/orderHelpers.js";
import { recordPaymentCaptured, refundOrder, verifyPaymentSignature } from "../services/paymentService.js";

/** Throws away what was uploaded with an order that isn't going to exist. */
const discardUploads = (req) => Promise.all(uploadedFilesOf(req).map((file) => deleteStoredFile(storedFileRef(req, file))));

const shortText = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/**
 * The studio artwork of an order. `designFilesMeta` is a JSON list describing
 * the uploaded files in the same order: { productId, side, designNumber, note }.
 * The labels only tell the shop which file is which, so a missing or wrong one
 * never costs the customer their artwork: the file is kept without it.
 */
const buildDesignFiles = (req, lineItems) => {
  const files = req.files?.designFiles || [];
  const labels = parseLineItems(req.body.designFilesMeta);
  return files.map((file, index) => {
    const label = labels[index] || {};
    const item = lineItems.find((line) => line.productId === label.productId);
    return {
      url: storedFileRef(req, file),
      productId: item?.productId || "",
      productName: item?.name || "",
      side: shortText(label.side, 40),
      designNumber: Math.max(1, Math.floor(Number(label.designNumber)) || 1),
      note: shortText(label.note, 500),
    };
  });
};

export const createOrder = async (req, res, next) => {
  const rawLineItems = parseLineItems(req.body.lineItems);
  const requestedLineItems = normalizeLineItems(rawLineItems);

  const errors = validateOrderPayload({
    customerName: req.body.customerName,
    phone: req.body.phone,
    email: req.body.email,
    streetAddress: req.body.streetAddress,
    city: req.body.city,
    state: req.body.state,
    pincode: req.body.pincode,
    lineItems: requestedLineItems,
    paymentMethod: req.body.paymentMethod,
  });

  if (hasErrors(errors)) {
    await discardUploads(req);
    return res.status(400).json({ message: "Please correct the order form fields.", errors });
  }

  // Resolve every line item against the live Product record — the client's
  // productId/quantity are trusted, nothing price-related is.
  const productIds = [...new Set(requestedLineItems.map((item) => item.productId))];
  const products = await getProductsByIds(productIds);
  const productsById = new Map(products.map((product) => [product.id, product]));
  const missingIds = productIds.filter((id) => !productsById.has(id) || productsById.get(id).status !== "active");

  if (missingIds.length > 0) {
    await discardUploads(req);
    return res.status(400).json({
      code: "PRODUCT_NOT_FOUND",
      message: "Some products in your cart are no longer available.",
      productIds: missingIds,
    });
  }

  // Print runs have real minimums. The shop's own pages already keep to them,
  // but an order for 1 letterhead could still be sent straight to the server.
  for (const item of requestedLineItems) {
    const problem = orderQuantityProblem(productsById.get(item.productId), item.quantity);
    if (problem) {
      await discardUploads(req);
      return res.status(400).json({
        code: "INVALID_QUANTITY",
        message: `${problem} Please change the quantity and try again.`,
        productIds: [item.productId],
      });
    }
  }

  // A personalised product needs the customer's photo, uploaded beforehand
  // (POST /api/customer-photos). The line only names the photo; its URL comes
  // from our own record, and it must be a photo for that same product.
  const photosByProductId = new Map();
  for (const item of requestedLineItems) {
    const product = productsById.get(item.productId);
    if (!product.photoUpload) continue;
    const photo = item.photoId
      ? await CustomerPhoto.findOne({ id: item.photoId, productId: item.productId }).lean()
      : null;
    if (!photo) {
      await discardUploads(req);
      return res.status(400).json({
        code: "PHOTO_REQUIRED",
        message: `Add your photo for ${product.name} before ordering.`,
        productIds: [item.productId],
      });
    }
    photosByProductId.set(item.productId, photo);
  }

  // Coupon (if any) is re-validated independently server-side — the
  // discount amount is never trusted from the client, only the code hint.
  // Validated before stock is touched so an invalid coupon fails fast.
  let coupon = null;

  if (req.body.couponCode) {
    const requestedSubtotal = requestedLineItems.reduce(
      (sum, item) => sum + getUnitPrice(productsById.get(item.productId), item.quantity) * item.quantity,
      0,
    );
    const candidate = await findCouponByCode(req.body.couponCode);
    const validation = validateCoupon(candidate, requestedSubtotal);

    if (!validation.valid) {
      await discardUploads(req);
      return res.status(409).json({ code: "COUPON_INVALID", message: validation.reason });
    }

    coupon = candidate;
  }

  // All items or none, race-safe (see productStore.decrementStockAtomic).
  const shortItem = await reserveLineItems(requestedLineItems);

  if (shortItem) {
    await discardUploads(req);
    return res.status(409).json({
      code: "OUT_OF_STOCK",
      message: "One or more items in your cart are out of stock.",
      items: [
        {
          productId: shortItem.productId,
          requested: shortItem.quantity,
          available: productsById.get(shortItem.productId)?.stock ?? 0,
        },
      ],
    });
  }

  // Everything below either ends in a saved order or undoes this.
  let couponClaimed = false;
  const undo = async () => {
    await returnLineItems(requestedLineItems);
    if (couponClaimed) await releaseCouponUse(coupon.code);
    await discardUploads(req);
  };

  let savedOrder = null;

  try {
    // Taken before the order exists, not counted afterwards: several checkouts
    // at the same moment could otherwise all use a coupon's last use.
    if (coupon) {
      couponClaimed = Boolean(await claimCouponUse(coupon.code));
      if (!couponClaimed) {
        await undo();
        return res.status(409).json({ code: "COUPON_INVALID", message: "This coupon has reached its usage limit." });
      }
    }

    const lineItems = requestedLineItems.map((item) => {
      const product = productsById.get(item.productId);
      // The volume-tier price for this quantity is what the order charges and
      // stores, so the invoice shows the unit price actually paid.
      const unitPrice = getUnitPrice(product, item.quantity);
      return {
        productId: item.productId,
        // The readable product number at the time of the order (EI-0016).
        productCode: product.code || "",
        name: product.name,
        quantity: item.quantity,
        unitPrice,
        totalPrice: unitPrice * item.quantity,
        customizationText: item.customizationText,
        ...(photosByProductId.has(item.productId)
          ? {
              // Only the id: the photo is private, opened from the admin through a time-limited link.
              photo: {
                id: photosByProductId.get(item.productId).id,
                name: photosByProductId.get(item.productId).originalName,
              },
            }
          : {}),
      };
    });

    // Collected free from the shop: no shipping charge.
    const isPickup = req.body.deliveryMethod === "pickup";
    const pricing = computeCartPricing(
      requestedLineItems.map((item) => {
        const product = productsById.get(item.productId);
        return { price: getUnitPrice(product, item.quantity), mrp: product.mrp, quantity: item.quantity };
      }),
      coupon,
      { pickup: isPickup },
    );

    const totalQuantity = lineItems.reduce((total, item) => total + item.quantity, 0);
    const paymentMethod = req.body.paymentMethod;
    const isOnlinePayment = paymentMethod !== "cod";
    const paymentStatus = "Pending";

    const order = {
      id: crypto.randomUUID(),
      orderId: createOrderId(),
      customerId: req.customer ? req.customer.id : undefined,
      customerName: req.body.customerName.trim(),
      phone: req.body.phone.trim(),
      email: req.body.email.trim(),
      address: {
        street: req.body.streetAddress.trim(),
        landmark: (req.body.landmark || "").trim(),
        city: req.body.city.trim(),
        state: req.body.state.trim(),
        pincode: req.body.pincode.trim(),
      },
      productName: lineItems.map((item) => item.name).join(", "),
      quantity: totalQuantity,
      price: pricing.total,
      shippingCharge: pricing.shipping,
      deliveryMethod: isPickup ? "pickup" : "delivery",
      subtotal: pricing.subtotal,
      discountTotal: pricing.discount,
      platformFee: pricing.platformFee,
      taxAmount: pricing.tax,
      savings: pricing.savings,
      couponCode: pricing.couponCode,
      couponDiscount: pricing.couponDiscount,
      customizationDetails: (req.body.customInstructions || "").trim(),
      uploadedFileURL: storedFileRef(req, req.files?.designFile?.[0]),
      designFiles: buildDesignFiles(req, lineItems),
      paymentMethod,
      paymentStatus,
      // Online orders are NOT confirmed at creation: they sit in
      // PaymentPending (stock reserved, excluded from customer history and
      // fulfilment) until signature verification or the payment.captured
      // webhook promotes them to Placed. Only COD confirms immediately.
      orderStatus: isOnlinePayment ? "PaymentPending" : "Placed",
      statusHistory: [
        isOnlinePayment
          ? { status: "PaymentPending", changedAt: new Date().toISOString(), note: "Awaiting payment confirmation." }
          : { status: "Placed", changedAt: new Date().toISOString(), note: "Order placed." },
      ],
      notificationStatus: "Unread",
      archived: false,
      stockHeld: true,
      lineItems,
      createdAt: new Date().toISOString(),
    };

    if (isOnlinePayment && !razorpayInstance) {
      await undo();
      return res.status(503).json({ message: "Online payments are not configured on this server." });
    }

    if (isOnlinePayment && razorpayInstance) {
      try {
        const razorpayOrder = await razorpayInstance.orders.create({
          amount: Math.round(pricing.total * 100),
          currency: "INR",
          receipt: order.orderId,
          // Auto-capture authorized payments so funds settle without a manual
          // step. Without this (and with Dashboard auto-capture off), an
          // authorized payment is auto-refunded after ~5 days — the customer
          // pays but nothing settles. Belt-and-braces alongside the Dashboard
          // capture setting.
          payment_capture: 1,
        });
        order.razorpayOrderId = razorpayOrder.id;
        order.paymentStatus = "Pending";
      } catch (razorpayError) {
        console.error("Razorpay error:", razorpayError);
        await undo();
        return res.status(500).json({ message: "Failed to initialize payment gateway." });
      }
    }

    savedOrder = await createOrderRecord(order);

    if (photosByProductId.size) {
      // Ordered photos are kept with the order (never cleaned up as abandoned).
      await CustomerPhoto.updateMany(
        { id: { $in: [...photosByProductId.values()].map((photo) => photo.id) } },
        { orderId: savedOrder.orderId },
      ).catch((error) => console.error(`Couldn't link photos to order ${savedOrder.orderId}:`, error));
    }

    // Confirmation email fires only when the order is actually confirmed.
    // COD is confirmed the moment it's placed; online orders are still
    // PaymentPending here and get their confirmation from the payment-captured
    // path (paymentService.recordPaymentCaptured) instead, so a customer never
    // receives a "confirmed" receipt for a payment that hasn't succeeded.
    if (savedOrder.orderStatus !== "PaymentPending") {
      notifyOrderConfirmed(savedOrder).catch((error) => {
        // Never fail order placement on a notification problem (SMTP down,
        // bad address). The order is saved; the email is best-effort.
        console.error(`Order confirmation email failed for ${savedOrder.orderId}:`, error);
      });
    }

    // `key_id` ships with the order rather than being baked into the frontend
    // build. It is public by design — the browser hands it to Razorpay — and
    // sending it from here makes a frontend/backend key mismatch structurally
    // impossible: this is the same process, holding the same credentials, that
    // just created the order the key is about to be used against.
    //
    // The build-time alternative (VITE_RAZORPAY_KEY_ID) fails silently. Vite
    // inlines VITE_ vars at build time, so an unset one compiles to `undefined`
    // and the modal never opens — with no error at build, deploy, or boot.
    const razorpayPayload = savedOrder.razorpayOrderId
      ? {
          key_id: process.env.RAZORPAY_KEY_ID,
          order_id: savedOrder.razorpayOrderId,
          amount: Math.round(pricing.total * 100),
          currency: "INR",
        }
      : null;

    return res.status(201).json({
      message: "Order placed successfully.",
      order: savedOrder,
      razorpay: razorpayPayload,
    });
  } catch (error) {
    if (!savedOrder) await undo();
    return next(error);
  }
};

export const getOrders = async (req, res, next) => {
  try {
    const orders = await listOrders({
      status: req.query.status,
      date: req.query.date,
      query: req.query.query,
      onlyNew: req.query.onlyNew === "true",
      includeArchived: req.query.includeArchived === "true",
    });

    return res.json({ orders: orders.map(withFileLinks) });
  } catch (error) {
    return next(error);
  }
};

export const getCustomerOrders = async (req, res, next) => {
  try {
    const orders = await listOrders({
      customerId: req.customer.id,
      includeArchived: true, // customers should see all their history
    });

    // PaymentPending/PaymentFailed records are payment reservations, not
    // orders the customer placed — a confirmed order only exists after the
    // gateway signature verified. They never appear in "My Orders".
    const confirmedOrders = orders.filter((order) => !unconfirmedOrderStatuses.includes(order.orderStatus));

    return res.json({ orders: confirmedOrders });
  } catch (error) {
    return next(error);
  }
};

// Ownership rule shared by the customer-facing lookup and self-service actions.
//
// Signed in: the order must belong to the caller's account, and any of its
// identifiers works (the short order number is what the UI links with).
//
// Not signed in: only an order with no account attached, and only by its
// internal `id` — a random UUID (122 bits), which is what makes the link a
// usable capability. The short order number (EE-YYYYMMDD-XXXX) is printed on
// receipts and emails and has a small random part, so it is guessable and
// must never unlock an order on its own. Neither is the Razorpay order id,
// which is shown to the payer and travels through the gateway.
const findOwnedOrder = async (req) => {
  const order = await getOrderById(req.params.id);
  if (!order) return null;

  if (req.customer) {
    return order.customerId === req.customer.id ? order : null;
  }

  return !order.customerId && order.id === req.params.id ? order : null;
};

// Ownership-checked single-order lookup for the customer-facing order-success
// / order-detail pages. See findOwnedOrder for who may see which order.
export const getCustomerOrder = async (req, res, next) => {
  try {
    const order = await findOwnedOrder(req);
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    return res.json({ order });
  } catch (error) {
    return next(error);
  }
};

const CANCELLABLE_STATUSES = ["Placed", "Confirmed"];
const RETURNABLE_STATUSES = ["Delivered"];

const reportEmailFailure = (order, what) => (error) =>
  console.error(`[email] ${what} email failed for ${order.orderId}:`, error);

/**
 * The customer cancels before the order is made. If it was paid online, the
 * money goes straight back (the refund policy promises it in full), and the
 * shop is told so nobody starts printing it.
 */
export const cancelCustomerOrder = async (req, res, next) => {
  try {
    const order = await findOwnedOrder(req);
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    const result = await changeOrderStatus(order.id, {
      from: CANCELLABLE_STATUSES,
      to: "Cancelled",
      note: "Cancelled by customer.",
      // Bold in the admin list again, even if the shop had already opened it.
      set: { notificationStatus: "Unread" },
    });

    if (!result.changed) {
      const status = result.order?.orderStatus || order.orderStatus;
      return res.status(409).json({ message: `Orders that are ${status} can no longer be cancelled.` });
    }

    let cancelled = result.order;
    if (cancelled.paymentStatus === "Paid" && cancelled.razorpayPaymentId) {
      // The order is already cancelled, so nothing here may turn into an error
      // for the customer: a refund that fails is marked for the shop.
      cancelled = await refundOrder(cancelled.id).catch((error) => {
        console.error(`Refund failed for ${order.orderId}:`, error);
        return result.order;
      });
    }

    sendAdminOrderCancelledEmail(cancelled).catch(reportEmailFailure(cancelled, "cancellation"));

    return res.json({ message: "Order cancelled.", order: cancelled });
  } catch (error) {
    return next(error);
  }
};

export const returnCustomerOrder = async (req, res, next) => {
  try {
    const order = await findOwnedOrder(req);
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    const { order: returned, changed } = await changeOrderStatus(order.id, {
      from: RETURNABLE_STATUSES,
      to: "Returned",
      note: "Return requested by customer.",
    });

    if (!changed) {
      return res.status(409).json({ message: "Only delivered orders can be returned." });
    }

    return res.json({ message: "Return requested.", order: returned });
  } catch (error) {
    return next(error);
  }
};

export const getOrder = async (req, res, next) => {
  try {
    const order = await getOrderById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    return res.json({ order: withFileLinks(order) });
  } catch (error) {
    return next(error);
  }
};

export const updateOrder = async (req, res, next) => {
  const { orderStatus, currentStatus, paymentStatus, archived, notificationStatus, trackingId, courier, expectedDeliveryDate } =
    req.body;

  if (orderStatus && !allowedOrderStatuses.includes(orderStatus)) {
    return res.status(400).json({ message: "Invalid order status." });
  }

  if (paymentStatus && !allowedPaymentStatuses.includes(paymentStatus)) {
    return res.status(400).json({ message: "Invalid payment status." });
  }

  if (notificationStatus && !allowedNotificationStatuses.includes(notificationStatus)) {
    return res.status(400).json({ message: "Invalid notification status." });
  }

  // "" clears the courier; anything else must be one we can name and, where
  // possible, link to. An unknown id would render as a blank courier next to a
  // tracking number, which tells the customer nothing.
  if (courier !== undefined && courier !== "" && !COURIER_IDS.includes(courier)) {
    return res.status(400).json({ message: "Invalid courier." });
  }

  // null clears the date. A date we can't parse must not silently become
  // Invalid Date and render as "Arrives by NaN" on a customer's order.
  if (expectedDeliveryDate !== undefined && expectedDeliveryDate !== null && expectedDeliveryDate !== "") {
    if (Number.isNaN(new Date(expectedDeliveryDate).getTime())) {
      return res.status(400).json({ message: "Invalid expected delivery date." });
    }
  }

  try {
    const fields = {
      ...(paymentStatus ? { paymentStatus } : {}),
      ...(typeof archived === "boolean" ? { archived } : {}),
      ...(notificationStatus ? { notificationStatus } : {}),
      ...(typeof trackingId === "string" ? { trackingId: trackingId.trim() } : {}),
      ...(typeof courier === "string" ? { courier } : {}),
      ...(expectedDeliveryDate === undefined
        ? {}
        : { expectedDeliveryDate: expectedDeliveryDate ? new Date(expectedDeliveryDate) : null }),
    };

    const existingOrder = await getOrderById(req.params.id);
    if (!existingOrder) {
      return res.status(404).json({ message: "Order not found." });
    }

    // Online payments are recorded by Razorpay, and only cash by hand: marking
    // an unpaid online order "Paid" would send out work nobody paid for.
    if (paymentStatus && paymentStatus !== existingOrder.paymentStatus) {
      if (existingOrder.paymentMethod !== "cod") {
        return res.status(409).json({ message: "Online payments are updated by Razorpay, not by hand." });
      }
      if (["Cancelled", "Refunded"].includes(existingOrder.orderStatus) && paymentStatus === "Paid") {
        return res.status(409).json({ message: "This order was cancelled, so it can't be marked as paid." });
      }
    }

    const { order: updatedOrder, previousStatus } =
      orderStatus && orderStatus !== existingOrder.orderStatus
        ? await changeOrderStatus(existingOrder.id, {
            // From the status on the admin's screen. If the customer cancelled
            // meanwhile, "mark as packed" must not bring the order back.
            from: [currentStatus || existingOrder.orderStatus],
            to: orderStatus,
            set: fields,
          }).then((result) => {
            if (result.changed) return result;
            throw Object.assign(new Error("This order was just changed by someone else. Reload it and try again."), {
              statusCode: 409,
            });
          })
        : { order: await setOrderFields(existingOrder.id, fields), previousStatus: existingOrder.orderStatus };

    // Fire-and-forget shipment/delivery emails, only on a genuine transition
    // into that status: never again if an admin re-saves a shipped order.
    if (orderStatus === "Shipped" && previousStatus !== "Shipped") {
      sendShipmentEmail(updatedOrder).catch(reportEmailFailure(updatedOrder, "shipment"));
    } else if (orderStatus === "Delivered" && previousStatus !== "Delivered") {
      sendDeliveryEmail(updatedOrder).catch(reportEmailFailure(updatedOrder, "delivery"));
    }

    return res.json({
      message: "Order updated successfully.",
      order: withFileLinks(updatedOrder),
    });
  } catch (error) {
    return next(error);
  }
};

/** The owner returns a cancelled order's payment from the admin. */
export const refundOrderPayment = async (req, res, next) => {
  try {
    const order = await getOrderById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }
    // Refunding is for work that won't be delivered; cancelling first keeps
    // an order from being refunded and still printed.
    if (!["Cancelled", "Returned"].includes(order.orderStatus)) {
      return res.status(409).json({ message: "Cancel the order before refunding it." });
    }

    const refunded = await refundOrder(order.id);
    if (refunded.refundStatus === "failed") {
      return res.status(502).json({ message: `The refund didn't go through: ${refunded.refundError}`, order: withFileLinks(refunded) });
    }
    return res.json({
      message: refunded.paymentStatus === "Refunded" ? "Refunded." : "Refund started. Razorpay is processing it.",
      order: withFileLinks(refunded),
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteOrder = async (req, res, next) => {
  try {
    const order = await deleteOrderAndReleaseStock(req.params.id);

    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    await Promise.all(
      [order.uploadedFileURL, ...(order.designFiles || []).map((file) => file.url)].map(deleteStoredFile),
    );

    return res.json({ message: "Order deleted successfully." });
  } catch (error) {
    return next(error);
  }
};

export const verifyPayment = async (req, res, next) => {
  try {
    if (!process.env.RAZORPAY_KEY_SECRET) {
      return res.status(503).json({ message: "Payment verification is not configured on this server." });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: "Missing payment verification parameters." });
    }

    if (
      !verifyPaymentSignature({
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        signature: razorpay_signature,
      })
    ) {
      return res.status(400).json({ message: "Payment verification failed: Invalid signature." });
    }

    // Enrich the payment record with gateway detail (method, card network,
    // full entity) when reachable — verification itself never depends on
    // this round-trip, only on the signature above.
    let gatewayResponse = null;
    let method = "";
    if (razorpayInstance) {
      try {
        gatewayResponse = await razorpayInstance.payments.fetch(razorpay_payment_id);
        method = gatewayResponse?.method || "";
      } catch {
        // Offline/test environments: record the capture without gateway detail.
      }
    }

    const { order, payment } = await recordPaymentCaptured({
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      method,
      gatewayResponse,
    });

    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    return res.json({
      message: "Payment verified successfully.",
      order,
      payment: payment ? { id: payment.id, status: payment.status, method: payment.method } : null,
    });
  } catch (error) {
    return next(error);
  }
};

// Explicit customer bail-out from an online payment: releases the stock the
// PaymentPending order was reserving and marks it PaymentFailed so it never
// surfaces as a real order. A declined attempt does NOT do this — it keeps the
// reservation so the customer can retry against the same Razorpay order. A
// customer who just leaves is cleaned up after an hour by
// paymentService.releaseAbandonedOrders.
export const cancelPendingPayment = async (req, res, next) => {
  try {
    const order = await findOwnedOrder(req);
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    const { order: cancelled, changed } = await changeOrderStatus(order.id, {
      from: ["PaymentPending"],
      to: "PaymentFailed",
      note: "Payment cancelled by customer; reserved stock released.",
    });

    if (!changed) {
      return res.status(409).json({ message: "Only orders awaiting payment can be cancelled this way." });
    }

    return res.json({ message: "Payment cancelled.", order: cancelled });
  } catch (error) {
    return next(error);
  }
};
