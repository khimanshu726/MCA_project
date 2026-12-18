// @vitest-environment node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import express from "express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { staticFiles } from "../config/staticFiles.js";

let root;
let app;

beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "static-files-"));
  for (const file of ["index.html", "robots.txt", "assets/index-abc123.js", "images/catalog/bill-books.jpg"]) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), "x");
  }
  app = express();
  app.use("/admin", staticFiles(root));
  app.use(staticFiles(root, { index: false }));
});

afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

const cacheOf = async (url, status = 200) => (await request(app).get(url).expect(status)).headers["cache-control"];

describe("how long browsers keep files", () => {
  it("keeps hashed site files for a year, in the shop and in admin", async () => {
    expect(await cacheOf("/assets/index-abc123.js")).toBe("public, max-age=31536000, immutable");
    expect(await cacheOf("/admin/assets/index-abc123.js")).toBe("public, max-age=31536000, immutable");
  });

  it("keeps pictures for a day, so a replaced one still shows up", async () => {
    expect(await cacheOf("/images/catalog/bill-books.jpg")).toBe("public, max-age=86400, stale-while-revalidate=604800");
  });

  it("checks pages and robots.txt on every visit, so a deploy shows straight away", async () => {
    expect(await cacheOf("/admin/")).toBe("public, max-age=0");
    expect(await cacheOf("/robots.txt")).toBe("public, max-age=0");
  });

  it("never lets a missing file be kept", async () => {
    expect(await cacheOf("/assets/index-old.js", 404)).toBeUndefined();
    expect(await cacheOf("/images/missing.jpg", 404)).toBeUndefined();
  });
});
