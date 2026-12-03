import { BUSINESS } from "../../src/config/business.js";

/**
 * /.well-known/security.txt (RFC 9116): where to report a security problem.
 * Built per request so its Expires date always lies a year ahead.
 */
export const securityTxt = (_req, res) => {
  const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  res.type("text/plain").send(
    [
      `Contact: mailto:${BUSINESS.email}`,
      `Expires: ${expires}`,
      "Preferred-Languages: en, hi",
      `Canonical: ${BUSINESS.url}/.well-known/security.txt`,
      "",
    ].join("\n"),
  );
};

// A path naming a file (".env", "app.js.map", "/.git/HEAD"): anything with a
// dot-segment or a file extension. Real files were already served by the
// static handler before this runs, so reaching here means it doesn't exist.
const FILE_LIKE = /(^|\/)\.[^/]+|\.[a-z0-9]{1,10}$/i;

/**
 * Answers a real 404 for a missing file instead of letting the storefront's
 * catch-all return the app page with 200 (which made /.env and *.js.map look
 * like they existed). Page addresses never contain a dot, so they pass on.
 */
export const notFoundForMissingFiles = (req, res, next) => {
  if ((req.method === "GET" || req.method === "HEAD") && FILE_LIKE.test(req.path)) {
    return res.status(404).type("text/plain").send("Not found");
  }
  return next();
};
