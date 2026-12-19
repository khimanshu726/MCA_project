import mongoose from "mongoose";
import { Product } from "../models/Product.js";

const CACHE_MS = 5 * 60 * 1000;
let cached = null;
let cachedAt = 0;

/**
 * Names and addresses of every product on sale, for the links in the HTML
 * crawlers read first (seoMeta.js). Kept for five minutes so a crawl of the
 * whole site is one query, not one per page. Never fails a page: with no
 * database, or a failed query, the page is served with the last list (or none).
 */
export const getSeoCatalog = async () => {
  if (cached && Date.now() - cachedAt < CACHE_MS) return cached;
  if (mongoose.connection.readyState !== 1) return cached || [];
  try {
    cached = await Product.find(
      { status: "active" },
      { _id: 0, id: 1, slug: 1, name: 1, category: 1, collectionId: 1 },
    )
      .sort({ featured: -1, createdAt: -1 })
      .limit(500)
      .lean();
    cachedAt = Date.now();
  } catch (error) {
    console.error("[seoCatalog] could not load products:", error?.message || error);
  }
  return cached || [];
};

/** Forget the cached list (tests). */
export const resetSeoCatalog = () => {
  cached = null;
  cachedAt = 0;
};
