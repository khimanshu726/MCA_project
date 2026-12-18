import cors from "cors";
import express from "express";
import helmet from "helmet";
import { CSP_DIRECTIVES, permissionsPolicy } from "./config/securityHeaders.js";
import { notFoundForMissingFiles, securityTxt } from "./middleware/staticGuards.js";
import { startKeepAwake } from "./services/keepAwake.js";
import { startOrderUpkeep } from "./services/paymentService.js";
import { createLimiter } from "./middleware/rateLimits.js";
import { openPrivateFile } from "./services/privateFiles.js";
import { fileURLToPath } from "node:url";
import path from "node:path";
import authRoutes from "./routes/authRoutes.js";
import { appConfig } from "./config.js";
import adminRoutes from "./routes/adminRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import checkoutRoutes from "./routes/checkoutRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import collectionRoutes from "./routes/collectionRoutes.js";
import customerPhotoRoutes from "./routes/customerPhotoRoutes.js";
import enquiryRoutes from "./routes/enquiryRoutes.js";
import cartRoutes from "./routes/cartRoutes.js";
import wishlistRoutes from "./routes/wishlistRoutes.js";
import addressRoutes from "./routes/addressRoutes.js";
import webhookRoutes from "./routes/webhookRoutes.js";
import designRoutes from "./routes/designRoutes.js";
import devRoutes from "./routes/devRoutes.js";
import { getSitemap } from "./controllers/sitemapController.js";
import { createBotPrerender } from "./middleware/botPrerender.js";
import { createStorefrontStatus } from "./middleware/storefrontStatus.js";
import razorpayInstance from "./config/razorpay.js";
import { staticFiles } from "./config/staticFiles.js";
import { getUploadStorageStatus } from "./config/uploadStorage.js";
import { isFirebaseAdminConfigured } from "./config/firebaseAdmin.js";
import { ensureDefaultAdminUser } from "./services/userStore.js";
import { ensureProductsSeeded } from "./services/productMigration.js";
import { ensureProductCodes } from "./services/productCodes.js";
import { ensureCouponsSeeded } from "./services/couponSeed.js";
import { ensureHsnCodesSeeded } from "./services/hsnSeed.js";
import { getSellerGstin, isGstChargingEnabled } from "./config/gst.js";
import { Product } from "./models/Product.js";
import { HsnCode } from "./models/HsnCode.js";
import { connectDB } from "./config/db.js";
import { authenticateCustomer } from "./middleware/authenticateCustomer.js";
import mongoose from "mongoose";

const app = express();

// Behind Render's proxy: trust the first hop so req.ip / rate-limit keying use
// the real client address (X-Forwarded-For) rather than the proxy's.
app.set("trust proxy", 1);

// Security headers. The Content-Security-Policy (server/config/securityHeaders.js)
// lists the services the site really uses (Razorpay, Firebase sign-in, Google
// Fonts/Maps). If a live problem ever traces back to it, set
// CSP_REPORT_ONLY=true on the server: the browser then only reports what it
// would have blocked, with no code change. COOP allows popups so Firebase/OAuth
// popup flows keep working; COEP stays off (it breaks third-party embeds like
// Razorpay).
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: CSP_DIRECTIVES,
      reportOnly: process.env.CSP_REPORT_ONLY === "true",
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  }),
);
app.use(permissionsPolicy);

// A lenient catch-all API limiter — stops abusive bursts/scraping without
// throttling real browsing. Auth/OTP keep their own tighter limiters. Skipped in
// tests (shared 127.0.0.1 would 429 unrelated assertions) and never applied to
// the Razorpay webhook (its retries must get through) or the health probe.
const apiLimiter = createLimiter({
  windowMs: 60_000,
  max: 200,
  skip: (req) => req.path === "/health" || req.path.startsWith("/webhooks/"),
  message: "Too many requests. Please slow down and try again shortly.",
});

const distPath = path.resolve(process.cwd(), "dist");
const distAdminPath = path.resolve(process.cwd(), "dist-admin");
const allowedOrigins = appConfig.allowedOrigins;

// NOTE: host canonicalization (www vs non-www) is owned by the hosting layer.
// Render already redirects www → the apex (eliteimpressions.co.in), so the app
// must NOT also redirect the apex → www — the two fought each other in an
// infinite loop that made robots.txt unfetchable and got the whole site flagged
// "blocked by robots.txt" in Google. The canonical host is the apex; see
// src/components/Seo.jsx (SITE_URL) and public/robots.txt.

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      // A disallowed origin must NOT become a 500. This middleware also runs
      // for the static frontend the server ships, and module scripts
      // (`<script type="module" crossorigin>`) are fetched in CORS mode, so
      // they carry an Origin header even when the page is same-origin with its
      // own bundle. Throwing here turned every asset request from a not-yet-
      // allowlisted origin — e.g. a freshly attached custom domain — into a
      // 500, which blanked the whole app. `false` is the correct signal:
      // withhold the CORS headers and let the browser enforce policy. Same-
      // origin requests (the SPA, its assets, its /api calls) don't need those
      // headers and keep working; genuine cross-origin reads from a disallowed
      // origin are still blocked by the browser, never by a server error.
      callback(null, false);
    },
  }),
);
// Webhook signature verification needs the raw request bytes, so this route
// is mounted with express.raw BEFORE the global JSON parser (which would
// otherwise consume and re-shape the body).
app.use("/api/webhooks/razorpay", express.raw({ type: "application/json" }), webhookRoutes);

// Design states carry full layer transforms plus a small preview data URL,
// so this router gets its own JSON parser with a larger limit. Mounted
// before the global express.json() (100kb default) for the same
// first-parser-wins reason as the webhook route above.
app.use("/api/designs", authenticateCustomer, express.json({ limit: "4mb" }), designRoutes);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/api", apiLimiter);
app.use("/uploads", express.static(path.resolve(process.cwd(), "uploads")));

/**
 * Health, plus config readiness for the two subsystems that fail silently.
 *
 * `razorpay` reports whether the credentials reached the process — never what
 * they are. The secret is only ever described as a boolean, not by value,
 * prefix, or length. The key id's last 4 are included because that value is
 * public by design (Vite inlines it into the browser bundle), and matching it
 * against the bundle is the only way to catch a frontend/backend key mismatch.
 * This exists because a missing env var was otherwise observable only by
 * POSTing a real order, which reserves live stock.
 *
 * `uploads` is the same class of bug caught earlier: without Cloudinary the
 * server writes to local disk, which on Render is erased every redeploy. That
 * was silently destroying customer artwork attached to paid orders. `durable`
 * answers "will an uploaded file still exist tomorrow" without uploading one.
 *
 * `auth.firebaseAdminConfigured` is the third of the same kind. Without those
 * credentials the server cannot verify any customer token, so sign-in appears
 * to work in the browser and nothing personal — saved addresses, order
 * history — ever attaches to the account. It reports only a boolean; the
 * service-account key is never described.
 */
app.get("/api/health", async (_req, res) => {
  const keyId = process.env.RAZORPAY_KEY_ID ?? "";
  const mode = keyId.startsWith("rzp_live_") ? "live" : keyId.startsWith("rzp_test_") ? "test" : null;

  // GST readiness: whether the seller GSTIN is valid, and how many products
  // still lack a confirmed HSN code. Counts are best-effort: they're skipped
  // unless the database is connected and capped at 2s, because the health
  // check must answer quickly even when the database is down (Render uses it
  // to decide whether the service is alive).
  const sellerGstin = getSellerGstin();
  let productsMissingHsn = null;
  let unconfirmedHsnInUse = null;
  try {
    if (mongoose.connection.readyState !== 1) throw new Error("database not connected");
    const confirmedCodes = (await HsnCode.find({ confirmed: true }, { code: 1 }).maxTimeMS(2000).lean()).map((row) => row.code);
    const activeProducts = await Product.find({ status: "active" }, { hsnCode: 1 }).maxTimeMS(2000).lean();
    productsMissingHsn = activeProducts.filter((product) => !product.hsnCode).length;
    unconfirmedHsnInUse = activeProducts.filter((product) => product.hsnCode && !confirmedCodes.includes(product.hsnCode)).length;
  } catch {
    // leave as null
  }

  res.json({
    ok: true,
    service: "Elite Impressions order API",
    razorpay: {
      configured: Boolean(razorpayInstance),
      webhookSecretSet: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
      mode,
      keyIdLast4: keyId ? keyId.slice(-4) : null,
    },
    uploads: getUploadStorageStatus(),
    auth: {
      // Customer login is only real if the server can verify the token the
      // browser gets from Firebase.
      firebaseAdminConfigured: isFirebaseAdminConfigured(),
    },
    gst: {
      sellerGstinConfigured: sellerGstin.configured,
      sellerGstinError: sellerGstin.configured ? null : sellerGstin.reason,
      chargingEnabled: isGstChargingEnabled(),
      productsMissingHsn,
      unconfirmedHsnInUse,
    },
  });
});

app.use("/api", checkoutRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/products", productRoutes);
app.use("/api/collections", collectionRoutes);
app.use("/api/enquiries", enquiryRoutes);
app.use("/api/customer-photos", customerPhotoRoutes);
// Customers' artwork and samples, opened from a signed link that expires.
app.get("/api/files/:ref", openPrivateFile);
app.use("/api/cart", authenticateCustomer, cartRoutes);
app.use("/api/wishlist", authenticateCustomer, wishlistRoutes);
app.use("/api/addresses", authenticateCustomer, addressRoutes);

// SEO: dynamic sitemap of all public pages (static routes + every active
// product). Registered before the SPA catch-all so it isn't shadowed by
// index.html. robots.txt is a real static file (public/robots.txt → dist).
app.get("/sitemap.xml", getSitemap);

// Development-only email tester (POST /api/dev/test-email). Never mounted in
// production, so it cannot be reached on the live site.
if (process.env.NODE_ENV !== "production") {
  app.use("/api/dev", devRoutes);
}

if (process.env.NODE_ENV === "production") {
  app.use("/admin", staticFiles(distAdminPath));
  // index:false so a bare "/" is NOT auto-served index.html here — it must fall
  // through to the bot-prerender (bots) / catch-all (users) below. Without this,
  // express.static answered "/" itself and the homepage never got prerendered.
  app.use(staticFiles(distPath, { index: false }));

  // Where to report a security problem (static serving skips dot-folders).
  app.get("/.well-known/security.txt", securityTxt);
  // A missing file (/.env, *.js.map) is a 404, not the app page with 200.
  app.use(notFoundForMissingFiles);

  // Classify the page URL once: a real storefront page (200) or not (404). Both
  // HTML responders below use the result, so unknown URLs and deleted products
  // stop answering 200 with the home page's metadata (a "soft 404").
  app.use(createStorefrontStatus());

  // For crawlers/social bots, inject the route's real head metadata into the SPA
  // shell (assets already served by express.static above). Real users fall
  // through to the plain shell below and hydrate normally.
  app.use(createBotPrerender(distPath));

  app.get(/^\/admin(?:\/.*)?$/, (_req, res) => {
    res.sendFile(path.join(distAdminPath, "index.html"));
  });

  app.get(/^(?!\/api\/|\/uploads\/|\/admin(?:\/|$)).*/, (req, res) => {
    // The app still loads on a 404 — it renders its own "Page not found" screen.
    res.status(res.locals.storefrontStatus ?? 200).sendFile(path.join(distPath, "index.html"));
  });
}

app.use((error, req, res, _next) => {
  // Multer signals oversized/too-many/unexpected files by throwing. They're all
  // caller mistakes, so they get a 400 with multer's own message ("File too
  // large") rather than reading as a server fault.
  const status = error.statusCode || (error.name === "MulterError" ? 400 : 500);

  if (status >= 500) {
    console.error(`[API ERROR] ${req.method} ${req.originalUrl}`, error);
  }

  res.status(status).json({
    message: error.message || "Something went wrong on the server.",
  });
});

const startServer = async (port = appConfig.apiPort) => {
  await connectDB();
  await ensureDefaultAdminUser();
  await ensureProductsSeeded();
  await ensureProductCodes();
  await ensureCouponsSeeded();
  await ensureHsnCodesSeeded();

  return new Promise((resolve, reject) => {
    const server = app.listen(port, () => {
      console.log(`Order API running on http://localhost:${port}`);
      // Render's free plan only; does nothing anywhere else.
      startKeepAwake();
      startOrderUpkeep();
      resolve(server);
    });

    server.on("error", (error) => {
      if (error.code === "EADDRINUSE") {
        console.error(`Port ${port} is already in use. Stop the old Node server first, then restart this API.`);
      }

      reject(error);
    });
  });
};

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  startServer().catch((error) => {
    console.error("Failed to start the order API.", error);
    process.exit(1);
  });
}

export { app, startServer };
