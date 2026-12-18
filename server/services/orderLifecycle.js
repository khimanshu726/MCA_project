import { Order } from "../models/Order.js";
import { decrementStockAtomic, restoreStock } from "./productStore.js";
import { claimCouponUse, releaseCouponUse } from "./couponStore.js";
import { orderIdFilter } from "./orderStore.js";

/**
 * Every change of an order's status goes through changeOrderStatus, because a
 * status change can also move stock and free a coupon.
 *
 * An order takes its items out of stock when it is created and gives them back
 * once, when it is cancelled or its payment is abandoned. `stockHeld` records
 * which side of that it is on. The status, the flag and the history entry
 * change in one database step that names the state it expects to find, so when
 * two requests race (a double click, a payment landing during a cancel) exactly
 * one of them wins, and only the winner touches the stock.
 */

// Statuses in which the items are back on the shelf.
const RELEASED_STATUSES = ["Cancelled", "PaymentFailed"];
// Leaving a released status normally takes the items again. These don't: a
// cancelled order that is refunded or marked returned is still not being made.
const CLOSED_STATUSES = [...RELEASED_STATUSES, "Returned", "Refunded"];
// Not handed over yet, so deleting the order means the items were never used.
const UNDISPATCHED_STATUSES = ["PaymentPending", "Placed", "Confirmed", "Packed"];

// Orders from before the flag existed have no `stockHeld`; their status says.
const holdsStock = (order) => order.stockHeld ?? !RELEASED_STATUSES.includes(order.orderStatus);

/**
 * Takes every item out of stock, or none of them.
 * @returns the line that was short, or null when everything was reserved.
 */
export const reserveLineItems = async (lineItems, options) => {
  const taken = [];
  try {
    for (const item of lineItems || []) {
      if (!(await decrementStockAtomic(item.productId, item.quantity, options))) {
        await returnLineItems(taken);
        return item;
      }
      taken.push(item);
    }
    return null;
  } catch (error) {
    await returnLineItems(taken);
    throw error;
  }
};

export const returnLineItems = (lineItems) =>
  Promise.all((lineItems || []).map((item) => restoreStock(item.productId, item.quantity)));

const giveBack = async (order) => {
  await returnLineItems(order.lineItems);
  if (order.couponCode) await releaseCouponUse(order.couponCode);
};

const conflict = (message) => Object.assign(new Error(message), { statusCode: 409 });

/**
 * Moves an order to a new status.
 *
 * @param {string} id
 * @param {object} change
 * @param {string} change.to
 * @param {string[]} [change.from] Only move an order that is in one of these.
 * @param {string} [change.note] Shown in the order's history.
 * @param {object} [change.set] Other fields to write in the same step.
 * @param {boolean} [change.evenIfShort] Reopen the order even when its items
 *   can't all be reserved again (the customer has already paid).
 * @returns {Promise<{ order: object|null, previousStatus: string|null, changed: boolean, short: object|null }>}
 *   `order` is null when there is no such order; `changed` is false when it
 *   wasn't in one of the `from` statuses.
 */
export const changeOrderStatus = async (id, { to, from, note = "", set = {}, evenIfShort = false }) => {
  // Each retry means another request changed the order in between; after a few
  // of those something else is wrong.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const current = await Order.findOne(orderIdFilter(id)).lean();
    if (!current) return { order: null, previousStatus: null, changed: false, short: null };

    const previousStatus = current.orderStatus;
    if (from && !from.includes(previousStatus)) {
      return { order: current, previousStatus, changed: false, short: null };
    }

    const held = holdsStock(current);
    const releases = held && RELEASED_STATUSES.includes(to);
    const reopens = !held && RELEASED_STATUSES.includes(previousStatus) && !CLOSED_STATUSES.includes(to);

    let short = null;
    if (reopens) {
      short = await reserveLineItems(current.lineItems, { anyStatus: true });
      if (short && !evenIfShort) {
        throw conflict(`There isn't enough stock left to reopen this order: ${short.name || short.productId}.`);
      }
    }
    const reserved = reopens && !short;

    const updated = await Order.findOneAndUpdate(
      { _id: current._id, orderStatus: previousStatus, stockHeld: current.stockHeld ?? null },
      {
        $set: {
          ...set,
          orderStatus: to,
          stockHeld: releases ? false : reserved ? true : held,
        },
        $push: {
          statusHistory: {
            status: to,
            changedAt: new Date(),
            note: short ? `${note} Not enough stock left for ${short.name || short.productId}.`.trim() : note,
          },
        },
      },
      { returnDocument: "after", runValidators: true },
    ).lean();

    if (!updated) {
      if (reserved) await returnLineItems(current.lineItems);
      continue;
    }

    if (releases) await giveBack(current);
    if (reserved && current.couponCode) await claimCouponUse(current.couponCode, { force: true });

    return { order: updated, previousStatus, changed: true, short };
  }

  throw conflict("This order was just changed by someone else. Please try again.");
};

/** Deletes an order, giving its items back if they were never handed over. */
export const deleteOrderAndReleaseStock = async (id) => {
  const order = await Order.findOneAndDelete(orderIdFilter(id)).lean();
  if (order && holdsStock(order) && UNDISPATCHED_STATUSES.includes(order.orderStatus)) {
    await giveBack(order);
  }
  return order;
};
