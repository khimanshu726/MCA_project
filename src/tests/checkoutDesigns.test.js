import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearCheckoutDesigns,
  designFilesForOrder,
  listCheckoutDesigns,
  removeCheckoutDesigns,
  saveCheckoutDesign,
  setDesignsInCart,
} from "../customizer/checkoutDesigns.js";
import { buildOrderFormData } from "../utils/checkout.js";
import { toUpdatePayload } from "../../admin-app/src/pages/AdminProductsPage.jsx";

const PNG = `data:image/png;base64,${btoa("png-bytes")}`;

const save = (overrides = {}) =>
  saveCheckoutDesign({
    scope: "cart",
    key: "d1",
    productId: "cards",
    productName: "Matte Visiting Cards",
    quantity: 100,
    optionsSummary: "Paper: Matte",
    printFiles: [
      { sideId: "front", label: "Front", dataUrl: PNG },
      { sideId: "back", label: "Back", dataUrl: PNG },
    ],
    ...overrides,
  });

const names = (designs) => designs.map((design) => `${design.productId}/${design.key}`);

beforeEach(async () => {
  vi.useRealTimers();
  await clearCheckoutDesigns();
});

describe("designs waiting for checkout", () => {
  it("keeps every design with both sides", async () => {
    await save();
    await save({ key: "d2", productId: "pads", productName: "Notepads" });

    const designs = await listCheckoutDesigns({ scope: "cart" });

    expect(names(designs)).toEqual(["cards/d1", "pads/d2"]);
    expect(designs[0].files.map(({ side, file }) => [side, file.name])).toEqual([
      ["Front", "matte-visiting-cards-print-front.png"],
      ["Back", "matte-visiting-cards-print-back.png"],
    ]);
  });

  it("replaces an earlier version of the same design", async () => {
    await save();
    await save({ quantity: 250 });
    const designs = await listCheckoutDesigns({ scope: "cart" });
    expect(designs).toHaveLength(1);
    expect(designs[0].quantity).toBe(250);
  });

  it("keeps a Buy Now design apart from the cart's", async () => {
    await save();
    await save({ scope: "buynow", key: "now" });
    expect(names(await listCheckoutDesigns({ scope: "cart" }))).toEqual(["cards/d1"]);
    expect(names(await listCheckoutDesigns({ scope: "buynow", key: "now" }))).toEqual(["cards/now"]);
    expect(await listCheckoutDesigns({ scope: "buynow", key: "older" })).toEqual([]);
  });

  it("leaves out the designs of a removed cart line until it's put back", async () => {
    await save();
    await setDesignsInCart("cards", false);
    expect(await listCheckoutDesigns({ scope: "cart" })).toEqual([]);
    await setDesignsInCart("cards", true);
    expect(await listCheckoutDesigns({ scope: "cart" })).toHaveLength(1);
  });

  it("forgets what was ordered, and what is a month old", async () => {
    await save();
    const [design] = await listCheckoutDesigns({ scope: "cart" });
    await removeCheckoutDesigns([design.id]);
    expect(await listCheckoutDesigns({ scope: "cart" })).toEqual([]);

    vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
    await save();
    vi.setSystemTime(Date.now() + 31 * 24 * 60 * 60 * 1000);
    expect(await listCheckoutDesigns({ scope: "cart" })).toEqual([]);
  });

  it("says so instead of keeping a file too large to send", async () => {
    const huge = `data:image/jpeg;base64,${"A".repeat(15 * 1024 * 1024)}`;
    expect(await save({ printFiles: [{ sideId: "front", dataUrl: huge }] })).toMatch(/smaller than 10 MB/);
    expect(await listCheckoutDesigns({ scope: "cart" })).toEqual([]);
  });
});

describe("the order form", () => {
  it("sends one labelled file per side, in the same order as the labels", async () => {
    await save();
    await save({ key: "d2", quantity: 50, printFiles: [{ sideId: "front", label: "Front", dataUrl: PNG }] });
    const cartItems = [{ id: "cards", name: "Cards", quantity: 150, price: 2 }];
    const designFiles = designFilesForOrder(await listCheckoutDesigns({ scope: "cart" }), cartItems);

    const form = buildOrderFormData({
      effectiveAddress: { fullName: "A", phoneNumber: "9876543210", city: "Patna", state: "Bihar", pincode: "800001" },
      paymentMethod: "cod",
      shipping: 0,
      customInstructions: "",
      cartItems,
      designFiles,
    });

    expect(form.getAll("designFiles")).toHaveLength(3);
    expect(JSON.parse(form.get("designFilesMeta"))).toEqual([
      { productId: "cards", side: "Front", designNumber: 1, note: "100 of this design · Paper: Matte" },
      { productId: "cards", side: "Back", designNumber: 1, note: "100 of this design · Paper: Matte" },
      { productId: "cards", side: "Front", designNumber: 2, note: "50 of this design · Paper: Matte" },
    ]);
  });

  it("doesn't claim a split that no longer adds up to what is bought", async () => {
    await save();
    await save({ key: "d2", quantity: 50 });
    const files = designFilesForOrder(await listCheckoutDesigns({ scope: "cart" }), [{ id: "cards", quantity: 500 }]);
    expect(files[0].note).toBe("Paper: Matte");
  });
});

describe("saving a product in the admin", () => {
  const form = {
    name: "Cards", description: "d", category: "Visiting Cards", images: [], price: "2", mrp: "", stock: "1000",
    stockWas: "1000", minimumOrderQty: "1", quantityStep: "1", priceTiers: [], hsnCode: "", collectionId: "",
    designType: "", leadTime: "", sku: "", badge: "", materials: "", options: [], audience: "", status: "active",
    featured: false, photoUpload: false,
  };

  it("doesn't send a stock figure nobody touched", () => {
    expect(toUpdatePayload(form)).not.toHaveProperty("stock");
  });

  it("sends a changed one with what it was", () => {
    expect(toUpdatePayload({ ...form, stock: "1200" })).toMatchObject({ stock: 1200, stockWas: 1000 });
  });
});
