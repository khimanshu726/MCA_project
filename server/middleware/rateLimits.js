import { isIP } from "node:net";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";

/**
 * Who a request limit counts.
 *
 * On Render every request arrives through Cloudflare, so `req.ip` is one of
 * Cloudflare's servers: unrelated customers shared one allowance (five
 * sign-in codes between them) while a bot was spread over many. Cloudflare
 * puts the visitor's real address in CF-Connecting-IP and overwrites whatever
 * the visitor sent. Only trusted on Render: anywhere else it can be made up.
 */
export const clientKey = (req) => {
  const visitor = process.env.RENDER ? String(req.headers["cf-connecting-ip"] || "").trim() : "";
  return ipKeyGenerator(isIP(visitor) ? visitor : req.ip || "unknown");
};

// Tests share one address, so limits would fail unrelated ones.
const isTest = () => process.env.NODE_ENV === "test" || Boolean(process.env.VITEST);

export const createLimiter = ({ windowMs, max, message, skip = () => false, activeInTests = false }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: clientKey,
    skip: (req) => (isTest() && !activeInTests) || skip(req),
    message: { message },
  });

const QUARTER_HOUR = 15 * 60_000;

// Far above what a person needs, and generous because phones on one mobile
// network, or one school, can share an address.
export const orderLimiter = createLimiter({
  windowMs: QUARTER_HOUR,
  max: 40,
  message: "Too many orders from this connection. Please wait a few minutes and try again, or contact us on WhatsApp.",
});

export const enquiryLimiter = createLimiter({
  windowMs: QUARTER_HOUR,
  max: 10,
  message: "Too many requests from this connection. Please wait a few minutes and try again, or contact us on WhatsApp.",
});
