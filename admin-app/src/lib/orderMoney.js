// An order that won't be (or wasn't) kept: its money isn't the shop's.
const NOT_KEPT = ["Cancelled", "Returned", "Refunded", "PaymentPending", "PaymentFailed"];

const isKept = (order) => !NOT_KEPT.includes(order.orderStatus);

/** Cash the customer still has to hand over. */
export const isCashDue = (order) => order.paymentMethod === "cod" && order.paymentStatus === "Pending" && isKept(order);

/** Marked by hand, so it can be corrected by hand (a wrong click). */
export const canUndoCash = (order) => order.paymentMethod === "cod" && order.paymentStatus === "Paid" && isKept(order);

const sum = (orders) => orders.reduce((total, order) => total + (order.price || 0), 0);

/** Money received for orders that stand, and cash still to collect. */
export const orderMoney = (orders) => ({
  received: sum(orders.filter((order) => order.paymentStatus === "Paid" && isKept(order))),
  toCollect: sum(orders.filter(isCashDue)),
});
