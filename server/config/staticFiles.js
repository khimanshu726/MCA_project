import express from "express";

const DAY = 24 * 60 * 60;

/**
 * How long browsers may keep a built file, from its path:
 * - Vite puts a content hash in every name under /assets, so a changed file
 *   gets a new name and the old one can be kept for good.
 * - Pictures and videos keep their name when replaced, so they are kept for a
 *   day, then shown from the cache once more while a fresh copy is fetched.
 * - Everything else (HTML, robots.txt) is checked on every visit, so a deploy
 *   shows straight away.
 */
export function cacheControlFor(urlPath) {
  if (/^\/assets\//.test(urlPath)) return `public, max-age=${365 * DAY}, immutable`;
  if (/^\/(images|videos)\//.test(urlPath)) return `public, max-age=${DAY}, stale-while-revalidate=${7 * DAY}`;
  return "public, max-age=0";
}

/** express.static with those times. Only files that exist get them, so a 404 is never kept. */
export function staticFiles(root, options = {}) {
  return express.static(root, {
    ...options,
    // req.path is relative to where this is mounted (/admin/assets/x → /assets/x).
    setHeaders: (res) => res.setHeader("Cache-Control", cacheControlFor(res.req.path)),
  });
}
