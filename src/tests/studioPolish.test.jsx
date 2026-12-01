import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  TEMPLATES,
  getTemplateForProduct,
  getTrimRect,
} from "../customizer/templates.js";
import {
  designToSide,
  designsForTemplate,
  SPACING_EM,
} from "../customizer/designLibrary.js";
import {
  createInitialState,
  editorReducer,
  getActiveSide,
} from "../customizer/state/editorReducer.js";
import StartHereCard from "../customizer/components/studio/StartHereCard.jsx";
import StartersPanel from "../customizer/components/studio/StartersPanel.jsx";
import StudioStatusBar from "../customizer/components/studio/StudioStatusBar.jsx";
import StudioBuyBar from "../customizer/components/studio/StudioBuyBar.jsx";
import ProductContext from "../customizer/components/studio/ProductContext.jsx";
import { validateDesignForPrint } from "../customizer/engine/validation.js";

const templateFor = (name, category) =>
  getTemplateForProduct({ id: "p", name, category });

describe("ready-made designs for the best sellers", () => {
  it.each([
    ["Classic Visiting Card", "Visiting Cards", 6],
    ["Royal Wedding Card", "Invitations", 4],
    ["Storefront Banner", "Banners", 3],
  ])("%s offers %i designs", (name, category, count) => {
    expect(designsForTemplate(templateFor(name, category))).toHaveLength(count);
  });

  it("offers nothing for a template without designs, rather than crashing", () => {
    expect(designsForTemplate({ id: "no-such-template" })).toEqual([]);
    expect(designsForTemplate(undefined)).toEqual([]);
  });

  it("places every design inside the printed area, in millimetres", () => {
    for (const [name, category] of [
      ["Classic Visiting Card", "Visiting Cards"],
      ["Royal Wedding Card", "Invitations"],
      ["Storefront Banner", "Banners"],
    ]) {
      const template = templateFor(name, category);
      const trim = getTrimRect(template);
      for (const design of designsForTemplate(template)) {
        const { layers } = designToSide(design, template);
        expect(layers.length).toBeGreaterThan(0);
        for (const layer of layers) {
          expect(layer.x).toBeGreaterThanOrEqual(trim.x - 0.001);
          expect(layer.x).toBeLessThanOrEqual(trim.x + trim.width + 0.001);
          expect(layer.y).toBeGreaterThanOrEqual(trim.y - 0.001);
          expect(layer.y).toBeLessThanOrEqual(trim.y + trim.height + 0.001);
        }
      }
    }
  });

  it("starts every design with no warnings, on every product that offers it", () => {
    for (const template of Object.values(TEMPLATES)) {
      for (const design of designsForTemplate(template)) {
        let state = createInitialState({
          template,
          productId: "p",
          productName: "Card",
        });
        state = editorReducer(state, {
          type: "APPLY_DESIGN",
          ...designToSide(design, template),
        });
        const { errors, warnings } = validateDesignForPrint(
          state.design,
          template,
        );
        expect({
          template: template.id,
          design: design.id,
          errors,
          warnings,
        }).toEqual({
          template: template.id,
          design: design.id,
          errors: [],
          warnings: [],
        });
      }
    }
  });

  it("turns design text into editable text layers, with letter spacing in em", () => {
    const template = templateFor("Classic Visiting Card", "Visiting Cards");
    const design = designsForTemplate(template).find((d) =>
      d.elements.some((e) => e.type === "text" && e.spacing),
    );
    const spaced = design.elements.find((e) => e.type === "text" && e.spacing);
    const { layers } = designToSide(design, template);
    const layer = layers.find(
      (l) => l.type === "text" && l.text === spaced.content,
    );
    expect(layer).toBeDefined();
    expect(layer.letterSpacing).toBeCloseTo(spaced.spacing * SPACING_EM);
  });
});

describe("applying a design", () => {
  it("replaces what is on the side in one step that undo brings back", () => {
    const template = templateFor("Classic Visiting Card", "Visiting Cards");
    let state = createInitialState({
      template,
      productId: "p",
      productName: "Card",
    });
    const [first, second] = designsForTemplate(template);

    state = editorReducer(state, {
      type: "APPLY_DESIGN",
      ...designToSide(first, template),
    });
    const firstCount = getActiveSide(state).layers.length;
    expect(firstCount).toBe(first.elements.length);

    state = editorReducer(state, {
      type: "APPLY_DESIGN",
      ...designToSide(second, template),
    });
    expect(getActiveSide(state).layers).toHaveLength(second.elements.length);
    expect(state.ui.selectedLayerId ?? null).toBeNull();

    state = editorReducer(state, { type: "UNDO" });
    expect(getActiveSide(state).layers).toHaveLength(firstCount);
  });
});

describe("start here card on an empty canvas", () => {
  const template = { label: "Visiting Card", trim: { width: 89, height: 51 } };

  it("offers a ready-made design first, then upload and text, plus WhatsApp help", () => {
    const handlers = {
      onChooseDesign: vi.fn(),
      onUpload: vi.fn(),
      onAddText: vi.fn(),
      onDismiss: vi.fn(),
    };
    render(
      <StartHereCard
        template={template}
        productName="Classic Visiting Card"
        hasDesigns
        {...handlers}
      />,
    );
    expect(
      screen.getByRole("heading", { name: "Design your visiting card" }),
    ).toBeInTheDocument();
    const buttons = screen.getAllByRole("button").map((b) => b.textContent);
    expect(buttons[1]).toMatch(/Choose a ready-made design/);
    fireEvent.click(
      screen.getByRole("button", { name: /Choose a ready-made design/ }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Upload your photo or logo/ }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Start with your own text/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    for (const fn of Object.values(handlers))
      expect(fn).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("link", { name: /WhatsApp us/ }).getAttribute("href"),
    ).toMatch(/^https:\/\/wa\.me\//);
  });

  it("leaves out the design choice when there are no designs for the product", () => {
    render(
      <StartHereCard
        template={template}
        productName="Thing"
        hasDesigns={false}
        onChooseDesign={vi.fn()}
        onUpload={vi.fn()}
        onAddText={vi.fn()}
        onDismiss={vi.fn()}
      />,
    );
    expect(screen.queryByText(/ready-made design/)).not.toBeInTheDocument();
  });
});

describe("design picker", () => {
  it("applies a ready-made design and closes the panel", () => {
    const template = templateFor("Classic Visiting Card", "Visiting Cards");
    const actions = { applyDesign: vi.fn(), addLayers: vi.fn() };
    const onDone = vi.fn();
    render(
      <StartersPanel
        template={template}
        productName="Card"
        actions={actions}
        onDone={onDone}
      />,
    );
    const first = designsForTemplate(template)[0];
    fireEvent.click(screen.getByRole("button", { name: first.label }));
    expect(actions.applyDesign).toHaveBeenCalledWith(
      expect.objectContaining({ layers: expect.any(Array) }),
    );
    expect(onDone).toHaveBeenCalled();
  });
});

describe("plain words instead of print jargon", () => {
  it("status bar names the product size and explains the two canvas lines", () => {
    render(
      <StudioStatusBar
        template={{
          label: "Visiting Card",
          trim: { width: 89, height: 51 },
          bleed: 3,
        }}
        validation={{ errors: [], warnings: [] }}
        layerCount={1}
      />,
    );
    expect(screen.getByText("Visiting Card · 89 × 51 mm")).toBeInTheDocument();
    expect(screen.getByText("Keep text inside")).toBeInTheDocument();
    expect(screen.getByText("Cut line")).toBeInTheDocument();
    expect(screen.queryByText(/bleed|layer/i)).not.toBeInTheDocument();
  });

  it("warns about text near the edge without saying 'safe area'", () => {
    const template = templateFor("Classic Visiting Card", "Visiting Cards");
    let state = createInitialState({
      template,
      productId: "p",
      productName: "Card",
    });
    const [design] = designsForTemplate(template);
    const side = designToSide(design, template);
    const textIndex = side.layers.findIndex((layer) => layer.type === "text");
    side.layers[textIndex] = {
      ...side.layers[textIndex],
      x: template.bleed + 2,
    };
    state = editorReducer(state, { type: "APPLY_DESIGN", ...side });
    const { warnings } = validateDesignForPrint(state.design, template);
    expect(warnings.join(" ")).toMatch(/too close to the edge.*dashed line/);
    expect(warnings.join(" ")).not.toMatch(/safe area|DPI/);
  });
});

describe("reassurance near the buy button", () => {
  const product = {
    id: "p",
    name: "Classic Visiting Card",
    price: 2,
    images: [],
    leadTime: "3-5",
  };

  it("product panel shows delivery time, the file check and WhatsApp help", () => {
    const template = templateFor("Classic Visiting Card", "Visiting Cards");
    const design = createInitialState({ template, productId: "p" }).design;
    render(
      <ProductContext
        product={product}
        template={template}
        design={design}
        quantity={100}
        onQuantityChange={vi.fn()}
        actions={{ setOption: vi.fn() }}
        onOpenProductPicker={vi.fn()}
      />,
    );
    expect(screen.getByText("Ready in 3-5 days")).toBeInTheDocument();
    expect(
      screen.getByText("Our designer checks every file before printing"),
    ).toBeInTheDocument();
    expect(
      screen
        .getByRole("link", { name: "Need help? WhatsApp us" })
        .getAttribute("href"),
    ).toMatch(/^https:\/\/wa\.me\//);
  });

  it("phone buy bar shows when the order will be ready", () => {
    render(
      <StudioBuyBar
        product={product}
        quantity={100}
        onOpenDetails={vi.fn()}
        onAddToCart={vi.fn()}
        onBuyNow={vi.fn()}
        isExporting={false}
      />,
    );
    expect(screen.getByText("Ready in 3-5 days")).toBeInTheDocument();
  });
});
