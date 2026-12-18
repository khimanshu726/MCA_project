import crypto from "node:crypto";

export const allowedPaymentMethods = ["cod", "upi", "card", "netbanking", "wallet"];
export const allowedOrderStatuses = [
  "PaymentPending",
  "PaymentFailed",
  "Placed",
  "Confirmed",
  "Packed",
  "Shipped",
  "OutForDelivery",
  "Delivered",
  "Cancelled",
  "Returned",
  "Refunded",
];
// Terminal statuses render as a distinct end state on the customer timeline
// rather than a linear step — an order doesn't pass "through" Cancelled on
// its way to Delivered.
export const terminalOrderStatuses = ["Cancelled", "Returned", "Refunded", "PaymentFailed"];
// Online orders sit in these states until (or unless) the gateway confirms
// payment — they are reservations, not confirmed orders, so the customer
// order history and fulfilment flows exclude them.
export const unconfirmedOrderStatuses = ["PaymentPending", "PaymentFailed"];
export const allowedPaymentStatuses = ["Pending", "Paid", "Refunded", "Failed"];
export const allowedNotificationStatuses = ["Unread", "Seen"];

export const parseLineItems = (value) => {
  if (Array.isArray(value)) {
    return value;
  }

  if (typeof value !== "string") {
    return [];
  }

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

// Only productId/quantity/customizationText/photoId are taken from the client
// (photoId is checked against CustomerPhoto in createOrder).
// Anything price-related (name, unitPrice, totalPrice) the client sends is
// ignored here — createOrder resolves those authoritatively from the live
// Product record instead.
export const normalizeLineItems = (lineItems) =>
  lineItems
    .filter((item) => item && (item.productId || item.id))
    .map((item) => ({
      productId: String(item.productId || item.id),
      quantity: Math.max(1, Math.floor(Number(item.quantity)) || 1),
      // Capped: it now carries a wedding card's names, date and venue too.
      customizationText: typeof item.customizationText === "string" ? item.customizationText.trim().slice(0, 1500) : "",
      photoId: typeof item.photoId === "string" ? item.photoId.trim().slice(0, 64) : "",
    }));

export const validateOrderPayload = ({
  customerName,
  phone,
  email,
  streetAddress,
  city,
  state,
  pincode,
  lineItems,
  paymentMethod,
}) => {
  const errors = {};

  if (!customerName?.trim()) {
    errors.customerName = "Customer name is required.";
  }

  if (!/^\d{10}$/.test(phone || "")) {
    errors.phone = "Phone number must be exactly 10 digits.";
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || "")) {
    errors.email = "A valid email address is required.";
  }

  if (!streetAddress?.trim()) {
    errors.streetAddress = "Street address is required.";
  }

  if (!city?.trim()) {
    errors.city = "City is required.";
  }

  if (!state?.trim()) {
    errors.state = "State is required.";
  }

  if (!/^\d{6}$/.test(pincode || "")) {
    errors.pincode = "Pincode must be exactly 6 digits.";
  }

  if (!Array.isArray(lineItems) || lineItems.length === 0) {
    errors.lineItems = "Add at least one product before placing the order.";
  }

  if (!allowedPaymentMethods.includes(paymentMethod)) {
    errors.paymentMethod = "Select a valid payment method.";
  }

  return errors;
};

export const hasErrors = (errors) => Object.values(errors).some(Boolean);

// The human-facing order number (EE-YYYYMMDD-XXXXXXXX). It is printed on
// receipts and emails, so it is NOT a secret and never grants access on its own
// (see findOwnedOrder in orderController). The suffix used to be 2 random bytes
// — 65,536 values a day — which also made a duplicate-key failure on the unique
// orderId index likely within a few hundred orders on one day. 4 bytes keeps it
// short enough to read out over the phone while making collisions negligible.
export const createOrderId = () => {
  const dateSegment = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `EE-${dateSegment}-${suffix}`;
};

export const createUploadedFileUrl = (req, file) => {
  if (!file) {
    return "";
  }
  
  // Cloudinary returns a full URL in file.path
  if (file.path && /^https?:\/\//i.test(file.path)) {
    return file.path;
  }

  // Local disk fallback: build a relative URL from the filename
  if (file.filename) {
    return `/uploads/${file.filename}`;
  }

  return file.path || "";
};
