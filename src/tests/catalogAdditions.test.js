import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { CATALOG_BATCHES, catalogAdditions, institutionAdditions, stationeryAdditions } from "../catalogAdditions";
import { categoryMenu, occasionListing, products } from "../data";
import { CATEGORY_OPTIONS } from "../../admin-app/src/lib/catalogCategories";
import { designsForTemplate } from "../customizer/designLibrary.js";
import { getTemplateForProduct } from "../customizer/templates.js";
import { validatePriceTiers } from "../utils/tierPricing";
import { formatLeadTime } from "../utils/leadTime";

const CATEGORIES = ["Visiting Cards", "Labels & Packaging", "Clothing & Merchandise"];
const allAdditions = [...catalogAdditions, ...institutionAdditions, ...stationeryAdditions];

describe("catalogue additions", () => {
  it("gives each of the three categories at least 9 products, all in the header's categories", () => {
    for (const category of CATEGORIES) {
      expect(categoryMenu.some((item) => item.category === category)).toBe(true);
      const count = [...products, ...catalogAdditions].filter((p) => p.category === category).length;
      expect(count, category).toBeGreaterThanOrEqual(9);
    }
    expect(catalogAdditions.every((p) => CATEGORIES.includes(p.category))).toBe(true);
  });

  it("adds 12 institutional supplies under the Institutions header category", () => {
    expect(institutionAdditions).toHaveLength(12);
    expect(institutionAdditions.every((p) => p.category === "Institutional Supplies")).toBe(true);
    expect(categoryMenu.find((item) => item.label === "Institutions").category).toBe("Institutional Supplies");
    const count = [...products, ...institutionAdditions].filter((p) => p.category === "Institutional Supplies").length;
    expect(count).toBe(17);
  });

  it("adds nine products under their own Business Stationery category", () => {
    expect(stationeryAdditions.every((p) => p.category === "Business Stationery")).toBe(true);
    expect(categoryMenu.map((item) => item.category)).toContain("Business Stationery");
    expect(CATEGORY_OPTIONS).toContain("Business Stationery");
    // Shop owners also look under these two occasions on the homepage.
    for (const id of ["shop-opening", "corporate"]) {
      expect(occasionListing(id).categories).toContain("Business Stationery");
    }
    // Each opens the right canvas in the studio, with a design to start from.
    expect(Object.fromEntries(stationeryAdditions.map((p) => [p.name, getTemplateForProduct(p).id]))).toEqual({
      "Bill Books": "bill-book",
      "Business Letterheads": "a4-document",
      "Receipt & Voucher Books": "receipt-book",
      "Delivery Challan Books": "bill-book",
      "Printed Business Envelopes": "envelope-dl",
      "Printed File Folders": "folder",
      "Branded Notepads": "notepad",
      "Address Labels & Stickers": "address-label",
      "Employee ID Cards with Lanyard": "id-card",
    });
    expect(stationeryAdditions.every((p) => designsForTemplate(getTemplateForProduct(p)).length > 1)).toBe(true);
  });

  it("runs every batch, each with its own id", () => {
    expect(CATALOG_BATCHES.map((b) => b.products.length)).toEqual([24, 12, 9]);
    expect(new Set(CATALOG_BATCHES.map((b) => b.id)).size).toBe(3);
  });

  it("uses unique ids and names that don't clash with the existing catalogue", () => {
    const all = [...products, ...allAdditions];
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
    expect(new Set(allAdditions.map((p) => p.name)).size).toBe(allAdditions.length);
  });

  it("has a mockup image on disk for every product", () => {
    for (const product of allAdditions) {
      const file = path.resolve("public", product.images[0].replace(/^\//, ""));
      expect(fs.existsSync(file), file).toBe(true);
    }
  });

  it("has bulk prices the admin rules accept, and readable lead times", () => {
    for (const product of allAdditions) {
      const { errors } = validatePriceTiers(product.priceTiers, {
        price: product.price,
        minimumOrderQty: product.minimumOrderQty,
      });
      expect(errors, product.id).toEqual([]);
      expect(formatLeadTime(product.leadTime)).toMatch(/^Ready in \d+(-\d+)? days$/);
      expect(product.description.length).toBeGreaterThan(60);
      expect(product.materials.length).toBeGreaterThanOrEqual(3);
    }
  });
});
