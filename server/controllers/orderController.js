import crypto from "node:crypto";
import cloudinary from "../config/cloudinary.js";
import razorpayInstance from "../config/razorpay.js";
import { CustomerPhoto } from "../models/CustomerPhoto.js";
import {
  createOrderRecord,
  deleteOrderRecord,
  getOrderById,
  listOrders,
  updateOrderRecord,
  bulkUpdateOrderRecords,
  bulkDeleteOrderRecords,
} from "../services/orderStore.js";
import { decrementStockAtomic, getProductsByIds, restoreStock } from "../services/productStore.js";
import { computeCartPricing } from "../services/pricingService.js";
import { getUnitPrice } from "../../src/utils/tierPricing.js";
import { findCouponByCode, incrementCouponUsage, validateCoupon } from "../services/couponStore.js";
import { notifyOrderConfirmed, sendShipmentEmail, sendDeliveryEmail } from "../services/email/resendService.js";
import { COURIER_IDS } from "../../src/utils/couriers.js";
import {
  allowedNotificationStatuses,
  allowedOrderStatuses,
  allowedPaymentStatuses,
  createOrderId,
  createUploadedFileUrl,
  hasErrors,
  normalizeLineItems,
  parseLineItems,
  unconfirmedOrderStatuses,
  validateOrderPayload,
} from "../utils/orderHelpers.js";
import { recordPaymentCaptured, verifyPaymentSignature } from "../services/paymentService.js";

const extractPublicIdFromUrl = (url) => {
  if (!url || !url.includes("/upload/")) return null;
  const parts = url.split("/upload/")[1].split("/");
  const pathWithExtension = parts.slice(1).join("/");
  return pathWithExtension.replace(/\.[^/.]+$/, "");
};

const deleteUploadedFile = async (fileUrl) => {
  if (!fileUrl) {
    return;
  }

  try {
    const publicId = extractPublicIdFromUrl(fileUrl);
    if (publicId) {
      await cloudinary.uploader.destroy(publicId);
    }
  } catch (error) {
    console.error("Cloudinary deletion error:", error);
  }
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
    await deleteUploadedFile(req.file?.path);
    return res.status(400).json({ message: "Please correct the order form fields.", errors });
  }

  // Resolve every line item against the live Product record — the client's
  // productId/quantity are trusted, nothing price-related is.
  const productIds = [...new Set(requestedLineItems.map((item) => item.productId))];
  const products = await getProductsByIds(productIds);
  const productsById = new Map(products.map((product) => [product.id, product]));
  const missingIds = productIds.filter((id) => !productsById.has(id) || productsById.get(id).status !== "active");

  if (missingIds.length > 0) {
    await deleteUploadedFile(req.file?.path);
    return res.status(400).json({
      code: "PRODUCT_NOT_FOUND",
      message: "Some products in your cart are no longer available.",
      productIds: missingIds,
    });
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
      await deleteUploadedFile(req.file?.path);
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
      await deleteUploadedFile(req.file?.path);
      return res.status(409).json({ code: "COUPON_INVALID", message: validation.reason });
    }

    coupon = candidate;
  }

  // Atomic, race-safe stock decrement per item (see productStore.decrementStockAtomic).
  // On any failure, compensate by restoring stock for every item already
  // decremented in this request before responding.
  const decremented = [];
  let stockFailure = null;

  for (const item of requestedLineItems) {
    const updatedProduct = await decrementStockAtomic(item.productId, item.quantity);

    if (!updatedProduct) {
      stockFailure = {
        productId: item.productId,
        requested: item.quantity,
        available: productsById.get(item.productId)?.stock ?? 0,
      };
      break;
    }

    decremented.push(item);
  }

  if (stockFailure) {
    await Promise.all(decremented.map((item) => restoreStock(item.productId, item.quantity)));
    await deleteUploadedFile(req.file?.path);
    return res.status(409).json({
      code: "OUT_OF_STOCK",
      message: "One or more items in your cart are out of stock.",
      items: [stockFailure],
    });
  }

  try {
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

    // Collected free from the shop at Manjhili Chowk: no shipping charge.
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
      uploadedFileURL: createUploadedFileUrl(req, req.file),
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
      lineItems,
      createdAt: new Date().toISOString(),
    };

    if (isOnlinePayment && !razorpayInstance) {
      await deleteUploadedFile(req.file?.path);
      await Promise.all(decremented.map((item) => restoreStock(item.productId, item.quantity)));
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
        await deleteUploadedFile(req.file?.path);
        await Promise.all(decremented.map((item) => restoreStock(item.productId, item.quantity)));
        return res.status(500).json({ message: "Failed to initialize payment gateway." });
      }
    }

    const savedOrder = await createOrderRecord(order);

    if (photosByProductId.size) {
      // Ordered photos are kept with the order (never cleaned up as abandoned).
      await CustomerPhoto.updateMany(
        { id: { $in: [...photosByProductId.values()].map((photo) => photo.id) } },
        { orderId: savedOrder.orderId },
      ).catch((error) => console.error(`Couldn't link photos to order ${savedOrder.orderId}:`, error));
    }

    if (coupon) {
      // Awaited (not fire-and-forget) so usage-limit enforcement is
      // consistent for a rapid next order — the order itself is already
      // placed at this point, so a failure here is logged, not fatal.
      await incrementCouponUsage(coupon.code).catch((error) => {
        console.error(`Failed to increment usage for coupon ${coupon.code}:`, error);
      });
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
    await deleteUploadedFile(req.file?.path);
    await Promise.all(decremented.map((item) => restoreStock(item.productId, item.quantity)));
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

    return res.json({ orders });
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

export const cancelCustomerOrder = async (req, res, next) => {
  try {
    const order = await findOwnedOrder(req);
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    if (!CANCELLABLE_STATUSES.includes(order.orderStatus)) {
      return res.status(409).json({ message: `Orders that are ${order.orderStatus} can no longer be cancelled.` });
    }

    await Promise.all((order.lineItems || []).map((item) => restoreStock(item.productId, item.quantity)));

    const updatedOrder = await updateOrderRecord(order.id, (currentOrder) => ({
      ...currentOrder,
      orderStatus: "Cancelled",
      statusHistory: [
        ...(currentOrder.statusHistory || []),
        { status: "Cancelled", changedAt: new Date().toISOString(), note: "Cancelled by customer." },
      ],
      updatedAt: new Date().toISOString(),
    }));

    return res.json({ message: "Order cancelled.", order: updatedOrder });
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

    if (!RETURNABLE_STATUSES.includes(order.orderStatus)) {
      return res.status(409).json({ message: "Only delivered orders can be returned." });
    }

    const updatedOrder = await updateOrderRecord(order.id, (currentOrder) => ({
      ...currentOrder,
      orderStatus: "Returned",
      statusHistory: [
        ...(currentOrder.statusHistory || []),
        { status: "Returned", changedAt: new Date().toISOString(), note: "Return requested by customer." },
      ],
      updatedAt: new Date().toISOString(),
    }));

    return res.json({ message: "Return requested.", order: updatedOrder });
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

    return res.json({ order });
  } catch (error) {
    return next(error);
  }
};

export const updateOrder = async (req, res, next) => {
  const { orderStatus, paymentStatus, archived, notificationStatus, trackingId, courier, expectedDeliveryDate } =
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
    // Capture the prior status so a shipped/delivered email fires only on the
    // real transition — never again if an admin re-saves an already-shipped
    // order.
    const previousOrder = await getOrderById(req.params.id);
    const previousStatus = previousOrder?.orderStatus;

    const updatedOrder = await updateOrderRecord(req.params.id, (currentOrder) => {
      const isStatusChange = orderStatus && orderStatus !== currentOrder.orderStatus;

      return {
        ...currentOrder,
        orderStatus: orderStatus || currentOrder.orderStatus,
        paymentStatus: paymentStatus || currentOrder.paymentStatus,
        archived: typeof archived === "boolean" ? archived : currentOrder.archived,
        notificationStatus: notificationStatus || currentOrder.notificationStatus,
        trackingId: typeof trackingId === "string" ? trackingId.trim() : currentOrder.trackingId,
        courier: typeof courier === "string" ? courier : currentOrder.courier,
        expectedDeliveryDate:
          expectedDeliveryDate === undefined
            ? currentOrder.expectedDeliveryDate
            : expectedDeliveryDate === null || expectedDeliveryDate === ""
              ? null
              : new Date(expectedDeliveryDate),
        statusHistory: isStatusChange
          ? [...(currentOrder.statusHistory || []), { status: orderStatus, changedAt: new Date().toISOString() }]
          : currentOrder.statusHistory,
        updatedAt: new Date().toISOString(),
      };
    });

    if (!updatedOrder) {
      return res.status(404).json({ message: "Order not found." });
    }

    // Fire-and-forget shipment/delivery emails, only on a genuine transition
    // into that status. Never blocks the admin response or fails the update.
    if (orderStatus === "Shipped" && previousStatus !== "Shipped") {
      sendShipmentEmail(updatedOrder).catch((error) =>
        console.error(`[email] shipment email failed for ${updatedOrder.orderId}:`, error),
      );
    } else if (orderStatus === "Delivered" && previousStatus !== "Delivered") {
      sendDeliveryEmail(updatedOrder).catch((error) =>
        console.error(`[email] delivery email failed for ${updatedOrder.orderId}:`, error),
      );
    }

    return res.json({
      message: "Order updated successfully.",
      order: updatedOrder,
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteOrder = async (req, res, next) => {
  try {
    const existingOrder = await getOrderById(req.params.id);

    if (!existingOrder) {
      return res.status(404).json({ message: "Order not found." });
    }

    const wasDeleted = await deleteOrderRecord(req.params.id);

    if (existingOrder.uploadedFileURL) {
      await deleteUploadedFile(existingOrder.uploadedFileURL);
    }

    return res.json({
      message: wasDeleted ? "Order deleted successfully." : "Order was not deleted.",
    });
  } catch (error) {
    return next(error);
  }
};

export const bulkOrderAction = async (req, res, next) => {
  const { orderIds, action, status } = req.body;

  if (!Array.isArray(orderIds) || orderIds.length === 0) {
    return res.status(400).json({ message: "No orders selected for bulk action." });
  }

  try {
    if (action === "delete") {
      await bulkDeleteOrderRecords(orderIds);
      return res.json({ message: `${orderIds.length} orders deleted successfully.` });
    } else if (action === "updateStatus") {
      if (!allowedOrderStatuses.includes(status)) {
        return res.status(400).json({ message: "Invalid order status provided for bulk update." });
      }
      await bulkUpdateOrderRecords(orderIds, { orderStatus: status, notificationStatus: "Seen", updatedAt: new Date().toISOString() });
      return res.json({ message: `${orderIds.length} orders marked as ${status}.` });
    } else {
      return res.status(400).json({ message: "Unknown bulk action." });
    }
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
// surfaces as a real order. This is the ONLY path that releases a payment
// reservation — a declined attempt keeps the reservation so the customer
// can retry against the same Razorpay order.
export const cancelPendingPayment = async (req, res, next) => {
  try {
    const order = await findOwnedOrder(req);
    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    if (order.orderStatus !== "PaymentPending") {
      return res.status(409).json({ message: "Only orders awaiting payment can be cancelled this way." });
    }

    await Promise.all((order.lineItems || []).map((item) => restoreStock(item.productId, item.quantity)));

    const updatedOrder = await updateOrderRecord(order.id, (currentOrder) => ({
      ...currentOrder,
      orderStatus: "PaymentFailed",
      statusHistory: [
        ...(currentOrder.statusHistory || []),
        {
          status: "PaymentFailed",
          changedAt: new Date().toISOString(),
          note: "Payment cancelled by customer; reserved stock released.",
        },
      ],
      updatedAt: new Date().toISOString(),
    }));

    return res.json({ message: "Payment cancelled.", order: updatedOrder });
  } catch (error) {
    return next(error);
  }
};
