import fs from "node:fs";
import path from "node:path";
import { getProductById } from "../services/productStore.js";
import { getSeoCatalog } from "../services/seoCatalog.js";
import { injectMeta, notFoundRouteMeta, resolveRouteMeta } from "../services/seoMeta.js";
import { normalizeStorefrontPath } from "../utils/spaRoutes.js";

/**
 * Server-side prerender of every page's head and a little content. The
 * storefront is a client-rendered SPA, so its raw HTML used to be an empty
 * shell with one generic title: link previews and crawlers that don't run
 * JavaScript saw nothing, and every tab showed "Elite Impressions | Premium
 * Print Shop" until the app loaded.
 *
 * For any HTML page request (people and bots alike) this injects the route's
 * real title, description, canonical, Open Graph and structured data, plus the
 * page heading and description inside #root (product pages get their data
 * from the DB). The app removes the injected head tags when it starts and
 * renders the same ones itself. Any failure falls through to the plain shell.
 */
const BOT_UA =
  /(googlebot|google-inspectiontool|bingbot|slurp|duckduckbot|baiduspider|yandex(bot)?|facebookexternalhit|facebot|twitterbot|linkedinbot|whatsapp|slackbot|telegrambot|discordbot|pinterest|redditbot|applebot|petalbot|bytespider|embedly|quora link preview|outbrain|vkshare|w3c_validator|semrushbot|ahrefsbot|screaming frog)/i;

// index.html is immutable per deploy, so read it once.
let cachedTemplate;
const readTemplate = (distPath) => {
  if (cachedTemplate === undefined) {
    try {
      cachedTemplate = fs.readFileSync(path.join(distPath, "index.html"), "utf8");
    } catch {
      cachedTemplate = null;
    }
  }
  return cachedTemplate;
};

const isNonPageRequest = (p) =>
  p.startsWith("/api") ||
  p.startsWith("/uploads") ||
  p.startsWith("/assets") ||
  p.startsWith("/admin") ||
  p === "/robots.txt" ||
  p === "/sitemap.xml" ||
  /\.[a-z0-9]+$/i.test(p); // any file with an extension (js/css/img/ico/…)

export const createBotPrerender = (distPath) => async (req, res, next) => {
  const ua = req.headers["user-agent"] || "";
  if (req.method !== "GET" || isNonPageRequest(req.path)) {
    return next();
  }
  const isBot = BOT_UA.test(ua);

  const template = readTemplate(distPath);
  if (!template) return next();

  try {
    // storefrontStatus (mounted before this) has already classified the URL and
    // looked up the product; fall back to a lookup when used on its own.
    const status = res.locals.storefrontStatus ?? 200;
    let product = res.locals.storefrontProduct ?? null;
    const productMatch = req.path.match(/^\/products\/([^/]+)$/);
    if (status === 200 && productMatch && !product) {
      product = await getProductById(decodeURIComponent(productMatch[1]));
    }

    const collection = res.locals.storefrontCollection ?? null;
    const meta =
      status === 404
        ? notFoundRouteMeta(req.path)
        : resolveRouteMeta(
            normalizeStorefrontPath(req.path),
            // ?category=a&category=b arrives as a list; the page uses one.
            [req.query.category].flat()[0]?.toString() || null,
            product,
            collection,
            await getSeoCatalog(),
          );
    res.status(status);
    res.set("Content-Type", "text/html; charset=utf-8");
    // Bots may cache a few minutes; browsers revalidate so a deploy shows
    // up at once (the page names this deploy's script files).
    res.set("Cache-Control", isBot ? "public, max-age=300" : "no-cache");
    return res.send(injectMeta(template, meta));
  } catch (error) {
    console.error("[botPrerender] failed, serving shell:", error?.message || error);
    return next();
  }
};
