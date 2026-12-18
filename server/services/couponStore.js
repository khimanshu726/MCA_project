import { Coupon } from "../models/Coupon.js";

const normalizeCode = (code) => String(code).trim().toUpperCase();

export const findCouponByCode = async (code) => {
  if (!code) return null;
  return Coupon.findOne({ code: normalizeCode(code) });
};

// Pure validation against the coupon's own rules and the cart's current
// subtotal — no DB writes here, so it's safe to call on every cart read.
export const validateCoupon = (coupon, subtotal) => {
  if (!coupon) {
    return { valid: false, reason: "Coupon code not found." };
  }

  if (!coupon.isActive) {
    return { valid: false, reason: "This coupon is no longer active." };
  }

  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < Date.now()) {
    return { valid: false, reason: "This coupon has expired." };
  }

  if (coupon.usageLimit != null && coupon.timesUsed >= coupon.usageLimit) {
    return { valid: false, reason: "This coupon has reached its usage limit." };
  }

  if (subtotal < coupon.minOrderValue) {
    return {
      valid: false,
      reason: `Add ${coupon.minOrderValue - subtotal > 0 ? "more items" : "items"} — this coupon requires a minimum order of ₹${coupon.minOrderValue}.`,
    };
  }

  return { valid: true, reason: "" };
};

/**
 * Takes one use of a coupon for an order, before the order is created. The
 * limit is checked by the database in the same step, so when several checkouts
 * want the last use exactly one gets it; the others get null.
 *
 * `force` is for an order that is being reopened after a late payment: its
 * price already includes the discount, so the use is counted either way.
 */
export const claimCouponUse = (code, { force = false } = {}) =>
  Coupon.findOneAndUpdate(
    {
      code: normalizeCode(code),
      ...(force
        ? {}
        : {
            isActive: true,
            $or: [{ usageLimit: null }, { $expr: { $lt: ["$timesUsed", "$usageLimit"] } }],
          }),
    },
    { $inc: { timesUsed: 1 } },
    { returnDocument: "after" },
  );

/** Gives a use back: the order was cancelled, or never got paid. */
export const releaseCouponUse = (code) =>
  Coupon.updateOne({ code: normalizeCode(code), timesUsed: { $gt: 0 } }, { $inc: { timesUsed: -1 } });

export const createCoupon = async (payload) => {
  const coupon = new Coupon(payload);
  await coupon.save();
  return coupon;
};
