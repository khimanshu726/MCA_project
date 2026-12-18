import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { getTemplateForProduct, isCustomizableProduct } from "../customizer/templates.js";
import StudioStatusBar from "../customizer/components/studio/StudioStatusBar.jsx";
import StudioBuyBar from "../customizer/components/studio/StudioBuyBar.jsx";
import ProductMockup from "../customizer/components/studio/ProductMockup.jsx";
import LayerView from "../customizer/components/LayerView.jsx";

const product = (name, category, extra = {}) => ({
  id: name.toLowerCase().replace(/\W+/g, "-"),
  name,
  category,
  ...extra,
});

describe("each product gets the canvas of what it prints", () => {
  it.each([
    ["Personalized Wall Art (A3) with your Own Photo Upload", "Photo Gifts", "wall-art"],
    ["Custom Photo Mug", "Photo Gifts", "photo-gifts"],
    ["Classic Visiting Card", "Visiting Cards", "visiting-cards"],
    ["Polo T-Shirt with Embroidered Logo", "Clothing & Merchandise", "polo-chest"],
    ["Embroidered Cap", "Clothing & Merchandise", "cap-front"],
    ["Round Neck T-Shirt", "Clothing & Merchandise", "clothing-merchandise"],
    ["Jar & Bottle Labels", "Labels & Packaging", "jar-label"],
    ["Steel Water Bottle", "Clothing & Merchandise", "bottle-wrap"],
    ["Mailer Box Sleeve", "Labels & Packaging", "labels-packaging"],
    ["Kraft Mailer Boxes", "Labels & Packaging", "mailer-lid"],
    ["Student ID Cards with Lanyard", "Institutional Supplies", "id-card"],
    ["Admit Cards & Hall Tickets", "Institutional Supplies", "admit-card"],
    ["School Desk Calendars", "Institutional Supplies", "calendar-page"],
    ["Storefront Banner", "Banners", "banners"],
  ])("%s → %s", (name, category, templateId) => {
    expect(getTemplateForProduct(product(name, category)).id).toBe(templateId);
  });

  it("gives wall art a framed A3 print with frame options, not a mug's handle colour", () => {
    const template = getTemplateForProduct(product("Personalized Wall Art (A3)", "Photo Gifts"));
    expect(template.trim).toEqual({ width: 297, height: 420 });
    expect(template.options.map((o) => o.id)).toEqual(["frame", "size"]);
  });

  it("leaves ready-made collection designs and drafts out of the studio's product list", () => {
    expect(isCustomizableProduct(product("Classic Visiting Card", "Visiting Cards"))).toBe(true);
    expect(isCustomizableProduct(product("Krishna A3 Framed Artwork", "Photo Gifts", { collectionId: "c1" }))).toBe(
      false,
    );
    expect(isCustomizableProduct(product("Royal Wedding Card", "Wedding Cards", { collectionId: "c2" }))).toBe(false);
    expect(isCustomizableProduct(product("Draft Card", "Visiting Cards", { status: "draft" }))).toBe(false);
    expect(isCustomizableProduct(product("Mystery Thing", "Unknown"))).toBe(false);
  });
});

describe("status bar on a new, empty design", () => {
  const template = { trim: { width: 89, height: 51 }, bleed: 3 };

  it("shows a neutral hint, not a red error", () => {
    render(<StudioStatusBar template={template} validation={{ errors: [], warnings: [] }} isEmpty layerCount={0} />);
    expect(screen.getByText("Add text or artwork to start")).toBeInTheDocument();
    expect(screen.queryByText(/error/)).not.toBeInTheDocument();
  });

  it("still reports real problems once there is something on the canvas", () => {
    render(<StudioStatusBar template={template} validation={{ errors: ["Too small"], warnings: [] }} layerCount={1} />);
    expect(screen.getByText("1 error")).toBeInTheDocument();
  });
});

describe("phone buy bar", () => {
  it("shows the product, the price for the quantity, and both ways to buy", () => {
    const onOpenDetails = vi.fn();
    const onBuyNow = vi.fn();
    render(
      <StudioBuyBar
        product={{ id: "p", name: "Matte Visiting Cards", price: 4, images: [] }}
        quantity={100}
        onOpenDetails={onOpenDetails}
        onAddToCart={vi.fn()}
        onBuyNow={onBuyNow}
        isExporting={false}
      />,
    );
    expect(screen.getByText("Matte Visiting Cards")).toBeInTheDocument();
    expect(screen.getByText(/× 100/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Buy now/ }));
    expect(onBuyNow).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /options, quantity and product/ }));
    expect(onOpenDetails).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Add to cart" })).toBeInTheDocument();
  });
});

describe("preview on the product", () => {
  const sides = [{ id: "front", label: "Print", dataUrl: "data:image/png;base64,AAA" }];

  it("draws a framed print for wall art, in the chosen frame colour", () => {
    const template = getTemplateForProduct(product("Personalized Wall Art (A3)", "Photo Gifts"));
    const { container } = render(
      <ProductMockup template={template} sides={sides} options={{ frame: "Golden" }} productName="Wall Art" />,
    );
    expect(screen.getByRole("img", { name: "Wall Art with your design" })).toBeInTheDocument();
    expect(container.querySelector('rect[fill="#c9a040"]')).not.toBeNull();
    expect(container.querySelector("image")).not.toBeNull();
  });

  it("draws a mug, a T-shirt and cards for their products", () => {
    for (const [name, category] of [
      ["Custom Photo Mug", "Photo Gifts"],
      ["Round Neck T-Shirt", "Clothing & Merchandise"],
      ["Classic Visiting Card", "Visiting Cards"],
    ]) {
      const { container, unmount } = render(
        <ProductMockup template={getTemplateForProduct(product(name, category))} sides={sides} productName={name} />,
      );
      expect(container.querySelector("svg image")).not.toBeNull();
      unmount();
    }
  });
});

describe("thin lines in a design", () => {
  it("draws shapes as blocks, so a line shows where it prints", () => {
    const line = { id: "l1", type: "shape", kind: "rect", width: 100, height: 0.4, x: 50, y: 50, fill: "#000" };
    const { container } = render(<LayerView layer={line} scale={3} />);
    // Inline, the svg would sit on the text baseline, about 16px too low.
    expect(container.querySelector("svg")).toHaveClass("block");
  });
});
