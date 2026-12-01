import "dotenv/config";

export const pricingConfig = {
  // No platform fee: a separate line on every order read like a hidden charge.
  // `??` (not `||`) so PLATFORM_FEE=0 really means zero.
  platformFee: Number(process.env.PLATFORM_FEE ?? 0),
  taxRate: Number(process.env.TAX_RATE || 0.05),
  shippingFee: Number(process.env.SHIPPING_FEE || 120),
  freeShippingThreshold: Number(process.env.FREE_SHIPPING_THRESHOLD || 1000),
};
