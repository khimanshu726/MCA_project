import { Order } from "../models/Order.js";
import { escapeRegExp } from "../utils/escapeRegExp.js";

export const listOrders = async ({
  status,
  date,
  query,
  onlyNew = false,
  includeArchived = false,
  customerId,
} = {}) => {
  const filter = {};

  if (customerId) {
    filter.customerId = customerId;
  }

  if (!includeArchived) {
    filter.archived = false;
  }

  if (status) {
    filter.orderStatus = status;
  }

  if (date) {
    filter.createdAt = {
      $gte: new Date(`${date}T00:00:00.000Z`),
      $lte: new Date(`${date}T23:59:59.999Z`),
    };
  }

  if (onlyNew) {
    filter.notificationStatus = "Unread";
  }

  if (query) {
    // Literal text: "+91" or "(" used to be read as a broken pattern (a 500).
    const matches = new RegExp(escapeRegExp(query), "i");
    filter.$or = [
      { orderId: matches },
      { customerName: matches },
      { phone: matches },
      { email: matches },
      { productName: matches },
    ];
  }

  const orders = await Order.find(filter).sort({ createdAt: -1 });
  return orders.map((o) => o.toObject());
};

/** An order can be named by its internal id, its order number or its Razorpay id. */
export const orderIdFilter = (id) => ({ $or: [{ id }, { orderId: id }, { razorpayOrderId: id }] });

export const getOrderById = async (id) => {
  const order = await Order.findOne(orderIdFilter(id));
  return order ? order.toObject() : null;
};

export const createOrderRecord = async (orderData) => {
  const order = new Order(orderData);
  await order.save();
  return order.toObject();
};

/**
 * Writes just these fields. Not for the status: that can also move stock, so it
 * goes through orderLifecycle.changeOrderStatus.
 */
export const setOrderFields = async (id, fields) => {
  const updated = await Order.findOneAndUpdate(
    orderIdFilter(id),
    { $set: fields },
    { returnDocument: "after", runValidators: true },
  );
  return updated ? updated.toObject() : null;
};

/**
 * Atomically claims the right to send a customer's order-confirmation email.
 * Returns the order (with the flag now set) to whichever caller wins, and null
 * to every other caller — so the payment-captured webhook and the client
 * verify call, which both flow through recordPaymentCaptured, can only ever
 * dispatch one confirmation. `findOneAndUpdate` is a single atomic op, so the
 * `confirmationEmailSentAt: null` guard is the mutual exclusion.
 */
export const claimOrderConfirmationEmail = async (id) => {
  const claimed = await Order.findOneAndUpdate(
    { $and: [orderIdFilter(id), { confirmationEmailSentAt: null }] },
    { $set: { confirmationEmailSentAt: new Date() } },
    { new: true }
  );
  return claimed ? claimed.toObject() : null;
};

/**
 * Releases a claim so a later attempt can retry. Used when the send itself
 * fails after the claim was taken — a transient SMTP error should not burn the
 * one confirmation the customer is owed. Razorpay retries the webhook, and the
 * client verify call can re-run, so re-opening the claim makes delivery
 * eventually-consistent rather than at-most-once.
 */
export const releaseOrderConfirmationEmailClaim = async (id) => {
  await Order.updateOne(
    orderIdFilter(id),
    { $set: { confirmationEmailSentAt: null } }
  );
};

/**
 * Same atomic claim as claimOrderConfirmationEmail, for the shop's new-order
 * alert. Kept on its own flag (adminNotifiedAt) so the two sends succeed or
 * fail independently.
 */
export const claimAdminOrderAlert = async (id) => {
  const claimed = await Order.findOneAndUpdate(
    { $and: [orderIdFilter(id), { adminNotifiedAt: null }] },
    { $set: { adminNotifiedAt: new Date() } },
    { new: true }
  );
  return claimed ? claimed.toObject() : null;
};

export const releaseAdminOrderAlertClaim = async (id) => {
  await Order.updateOne(
    orderIdFilter(id),
    { $set: { adminNotifiedAt: null } }
  );
};
