import { describe, expect, it } from "vitest";
import express from "express";
import request from "supertest";
import { app } from "../index.js";
import { notFoundForMissingFiles, securityTxt } from "../middleware/staticGuards.js";

describe("security headers", () => {
  it("sends a Content-Security-Policy that only runs scripts from this site and its services", async () => {
    const res = await request(app).get("/api/health");
    const csp = res.headers["content-security-policy"];
    expect(csp).toBeTruthy();
    expect(csp).toMatch(/default-src 'self'/);
    expect(csp).toMatch(/script-src 'self' https:\/\/checkout\.razorpay\.com/);
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(csp).toMatch(/object-src 'none'/);
    expect(csp).toMatch(/frame-ancestors 'self'/);
  });

  it("switches off browser features the site doesn't use", async () => {
    const res = await request(app).get("/api/health");
    expect(res.headers["permissions-policy"]).toMatch(/camera=\(\)/);
    expect(res.headers["permissions-policy"]).toMatch(/geolocation=\(\)/);
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });
});

describe("missing files and security.txt", () => {
  const site = express();
  site.get("/.well-known/security.txt", securityTxt);
  site.use(notFoundForMissingFiles);
  site.get(/.*/, (_req, res) => res.send("<!doctype html><div id=root></div>"));

  it.each(["/.env", "/.git/config", "/assets/index-abc.js.map", "/wp-login.php", "/backup.zip"])(
    "%s is a real 404, not the app page",
    async (path) => {
      const res = await request(site).get(path);
      expect(res.status).toBe(404);
      expect(res.text).not.toContain("<div id=root>");
    },
  );

  it.each(["/", "/products", "/products/classic-visiting-card", "/contact"])("%s still gets the app", async (path) => {
    const res = await request(site).get(path);
    expect(res.status).toBe(200);
  });

  it("publishes where to report a security problem", async () => {
    const res = await request(site).get("/.well-known/security.txt");
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/^Contact: mailto:/m);
    expect(res.text).toMatch(/^Expires: \d{4}-/m);
  });
});
