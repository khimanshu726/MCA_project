/**
 * Product template registry.
 *
 * Every customizable product resolves to a template that defines its print
 * geometry in millimetres: the trim box (final cut size), bleed (artwork
 * that extends past the cut), and safe area (keep text/logos inside). All
 * layer coordinates in editor state are millimetres relative to the full
 * canvas (trim + bleed on each side), so one rendering engine serves every
 * product from a visiting card to a 6-foot banner.
 *
 * Templates are keyed by product category with per-product overrides
 * available via PRODUCT_TEMPLATE_OVERRIDES.
 */

export const TEMPLATES = {
  "visiting-cards": {
    id: "visiting-cards",
    label: "Business Card",
    trim: { width: 89, height: 51 },
    bleed: 3,
    safe: 4,
    minDpi: 300,
    recommendedDpi: 300,
    sides: [
      { id: "front", label: "Front" },
      { id: "back", label: "Back" },
    ],
    options: [
      { id: "paper", label: "Paper", values: ["350 GSM Matte", "350 GSM Gloss", "Textured Ivory"] },
      { id: "corners", label: "Corners", values: ["Square", "Rounded"] },
      { id: "finish", label: "Finish", values: ["None", "Spot UV", "Foil Accent"] },
    ],
  },
  "marketing-materials": {
    id: "marketing-materials",
    label: "Flyer (A5)",
    trim: { width: 148, height: 210 },
    bleed: 3,
    safe: 5,
    minDpi: 300,
    recommendedDpi: 300,
    sides: [
      { id: "front", label: "Front" },
      { id: "back", label: "Back" },
    ],
    options: [
      { id: "paper", label: "Paper", values: ["130 GSM Gloss", "170 GSM Gloss", "300 GSM Card"] },
      { id: "fold", label: "Fold", values: ["Flat", "Half Fold", "Tri-Fold"] },
    ],
  },
  banners: {
    id: "banners",
    label: "Banner (6 × 2 ft)",
    trim: { width: 1830, height: 610 },
    bleed: 10,
    safe: 30,
    minDpi: 72,
    recommendedDpi: 100,
    sides: [{ id: "front", label: "Front" }],
    options: [
      { id: "material", label: "Material", values: ["Flex", "Vinyl", "Fabric"] },
      { id: "finishing", label: "Finishing", values: ["Eyelets", "Pole Pockets", "None"] },
    ],
  },
  invitations: {
    id: "invitations",
    label: "Invitation (5 × 7 in)",
    trim: { width: 127, height: 178 },
    bleed: 3,
    safe: 6,
    minDpi: 300,
    recommendedDpi: 300,
    sides: [
      { id: "front", label: "Front" },
      { id: "back", label: "Back" },
    ],
    options: [
      { id: "paper", label: "Paper", values: ["Pearl Shimmer", "Cotton", "Recycled Kraft"] },
      { id: "envelope", label: "Envelope", values: ["Ivory", "Kraft", "None"] },
    ],
  },
  "photo-gifts": {
    id: "photo-gifts",
    label: "Mug Wrap",
    trim: { width: 200, height: 85 },
    bleed: 3,
    safe: 5,
    minDpi: 300,
    recommendedDpi: 300,
    sides: [{ id: "front", label: "Wrap" }],
    options: [
      { id: "handleColor", label: "Handle Colour", values: ["White", "Black", "Red"] },
      { id: "insideColor", label: "Inside Colour", values: ["White", "Black", "Red"] },
      { id: "wrap", label: "Wrap Position", values: ["Full Wrap", "Left of Handle", "Right of Handle"] },
    ],
  },
  stationery: {
    id: "stationery",
    label: "Notebook Cover (A5)",
    trim: { width: 148, height: 210 },
    bleed: 5,
    safe: 8,
    minDpi: 300,
    recommendedDpi: 300,
    sides: [
      { id: "front", label: "Front Cover" },
      { id: "back", label: "Back Cover" },
    ],
    options: [
      { id: "binding", label: "Binding", values: ["Wiro", "Perfect Bound", "Saddle Stitch"] },
      { id: "pages", label: "Pages", values: ["120", "160", "200"] },
      { id: "coverFinish", label: "Cover Finish", values: ["Matte Lamination", "Gloss Lamination", "Soft Touch"] },
    ],
  },
  "clothing-merchandise": {
    id: "clothing-merchandise",
    label: "T-Shirt Print",
    trim: { width: 280, height: 380 },
    bleed: 0,
    safe: 10,
    minDpi: 150,
    recommendedDpi: 200,
    sides: [
      { id: "front", label: "Front Print" },
      { id: "back", label: "Back Print" },
    ],
    options: [
      { id: "size", label: "Size", values: ["S", "M", "L", "XL", "XXL"] },
      { id: "color", label: "Shirt Colour", values: ["White", "Black", "Navy", "Sand"] },
    ],
  },
  "labels-packaging": {
    id: "labels-packaging",
    label: "Mailer Sleeve",
    trim: { width: 250, height: 100 },
    bleed: 3,
    safe: 5,
    minDpi: 300,
    recommendedDpi: 300,
    sides: [{ id: "front", label: "Sleeve" }],
    options: [
      { id: "material", label: "Material", values: ["Kraft", "White Card", "Recycled"] },
      { id: "finish", label: "Finish", values: ["Uncoated", "Matte Lamination"] },
    ],
  },
  // Fallback for any product whose category has no dedicated template.
  "custom-print": {
    id: "custom-print",
    label: "Custom Print (A4)",
    trim: { width: 210, height: 297 },
    bleed: 3,
    safe: 5,
    minDpi: 300,
    recommendedDpi: 300,
    sides: [{ id: "front", label: "Front" }],
    options: [],
    mockup: "paper",
  },
  ...productTemplates(),
};

// How the preview shows each existing template on its product.
Object.assign(TEMPLATES["visiting-cards"], { mockup: "card" });
Object.assign(TEMPLATES["marketing-materials"], { mockup: "paper" });
Object.assign(TEMPLATES.banners, { mockup: "banner" });
Object.assign(TEMPLATES.invitations, { mockup: "card" });
Object.assign(TEMPLATES["photo-gifts"], { mockup: "mug" });
Object.assign(TEMPLATES.stationery, { mockup: "book" });
Object.assign(TEMPLATES["clothing-merchandise"], { mockup: "tshirt" });
Object.assign(TEMPLATES["labels-packaging"], { mockup: "box" });

/**
 * Templates for specific kinds of product, so a product's canvas is the
 * thing it actually prints: wall art is a framed A3 print, not a mug wrap; a
 * cap is a front panel, not a T-shirt. Matched by product name below.
 */
function productTemplates() {
  const make = (id, label, width, height, { bleed = 3, safe = 5, dpi = 300, sides, options = [], mockup }) => ({
    id,
    label,
    trim: { width, height },
    bleed,
    safe,
    minDpi: dpi,
    recommendedDpi: dpi,
    sides: sides || [{ id: "front", label: "Front" }],
    options,
    mockup,
  });
  const frontBack = [
    { id: "front", label: "Front" },
    { id: "back", label: "Back" },
  ];
  return {
    "wall-art": make("wall-art", "Wall Art Print (A3)", 297, 420, {
      safe: 10,
      dpi: 150,
      sides: [{ id: "front", label: "Print" }],
      options: [
        { id: "frame", label: "Frame", values: ["Black", "Golden", "Wood", "No frame"] },
        { id: "size", label: "Size", values: ["A3", "A4"] },
      ],
      mockup: "frame",
    }),
    "polo-chest": make("polo-chest", "Polo Chest Logo", 90, 90, {
      bleed: 0,
      safe: 4,
      dpi: 200,
      options: [
        { id: "size", label: "Size", values: ["S", "M", "L", "XL", "XXL"] },
        { id: "color", label: "Shirt Colour", values: ["White", "Black", "Navy", "Red"] },
      ],
      mockup: "polo",
    }),
    "cap-front": make("cap-front", "Cap Front Panel", 110, 55, {
      bleed: 0,
      safe: 4,
      dpi: 200,
      options: [{ id: "color", label: "Cap Colour", values: ["White", "Black", "Navy"] }],
      mockup: "cap",
    }),
    "tote-print": make("tote-print", "Tote Bag Print", 280, 300, {
      bleed: 0,
      safe: 10,
      dpi: 150,
      options: [{ id: "color", label: "Bag Colour", values: ["Natural", "Black"] }],
      mockup: "tote",
    }),
    "bottle-wrap": make("bottle-wrap", "Bottle Print Area", 70, 120, {
      bleed: 0,
      safe: 4,
      options: [{ id: "finish", label: "Finish", values: ["Printed", "Engraved"] }],
      mockup: "bottle",
    }),
    "pen-imprint": make("pen-imprint", "Pen Barrel Imprint", 50, 8, {
      bleed: 0,
      safe: 1,
      options: [{ id: "ink", label: "Ink", values: ["Blue", "Black"] }],
      mockup: "pen",
    }),
    "apron-bib": make("apron-bib", "Apron Bib Print", 200, 200, {
      bleed: 0,
      safe: 8,
      dpi: 150,
      options: [{ id: "color", label: "Apron Colour", values: ["Grey", "Black", "Denim"] }],
      mockup: "apron",
    }),
    "mailer-lid": make("mailer-lid", "Mailer Box Lid", 300, 220, {
      options: [{ id: "size", label: "Box Size", values: ["Small", "Medium", "Large"] }],
      mockup: "box",
    }),
    "product-box": make("product-box", "Product Box Front", 100, 150, { mockup: "box" }),
    "round-sticker": make("round-sticker", "Round Sticker (75 mm)", 75, 75, {
      bleed: 2,
      safe: 5,
      options: [{ id: "material", label: "Material", values: ["Gloss Vinyl", "Paper"] }],
      mockup: "sticker",
    }),
    "jar-label": make("jar-label", "Jar Label", 90, 100, { bleed: 2, safe: 4, mockup: "label" }),
    "carry-bag": make("carry-bag", "Carry Bag Front", 250, 300, { bleed: 0, safe: 10, dpi: 150, mockup: "bag" }),
    "hang-tag": make("hang-tag", "Hang Tag", 50, 90, { bleed: 2, safe: 4, sides: frontBack, mockup: "tag" }),
    "packing-tape": make("packing-tape", "Packing Tape Repeat", 300, 48, { bleed: 0, safe: 3, dpi: 150, mockup: "tape" }),
    "tissue-paper": make("tissue-paper", "Tissue Paper Sheet", 500, 700, { bleed: 0, safe: 0, dpi: 100, mockup: "paper" }),
    "id-card": make("id-card", "ID Card (CR80)", 54, 86, { bleed: 2, safe: 3, sides: frontBack, mockup: "idcard" }),
    "certificate": make("certificate", "Certificate (A4 Landscape)", 297, 210, { safe: 10, mockup: "frame" }),
    "a4-document": make("a4-document", "A4 Sheet", 210, 297, { mockup: "paper" }),
    "bill-book": make("bill-book", "Bill or Challan Page (A5)", 148, 210, { mockup: "paper" }),
    "receipt-book": make("receipt-book", "Receipt Page (A6)", 148, 105, { mockup: "paper" }),
    "notepad": make("notepad", "Notepad Page (A5)", 148, 210, { mockup: "paper" }),
    "address-label": make("address-label", "Address Label", 100, 65, { bleed: 2, safe: 4, mockup: "card" }),
    "envelope-dl": make("envelope-dl", "DL Envelope", 220, 110, { bleed: 0, safe: 8, mockup: "envelope" }),
    "admit-card": make("admit-card", "Admit Card (A6)", 148, 105, { mockup: "card" }),
    "a5-cover": make("a5-cover", "Cover (A5)", 148, 210, {
      bleed: 5,
      safe: 8,
      sides: [
        { id: "front", label: "Front Cover" },
        { id: "back", label: "Back Cover" },
      ],
      mockup: "book",
    }),
    "folder": make("folder", "Folder Front", 230, 310, { safe: 8, mockup: "book" }),
    "calendar-page": make("calendar-page", "Desk Calendar Page", 210, 148, { safe: 6, mockup: "calendar" }),
  };
}

/**
 * Product kinds recognised by name, checked in order (first match wins), so
 * every product gets the canvas of what it really prints. A category's
 * default template applies when nothing matches.
 */
const NAME_RULES = [
  [/mug/i, "photo-gifts"],
  [/wall art|poster|canvas print|photo print/i, "wall-art"],
  [/polo/i, "polo-chest"],
  [/\bcap\b|hat\b/i, "cap-front"],
  [/tote/i, "tote-print"],
  [/bottle(?! label)/i, "bottle-wrap"],
  [/\bpens?\b/i, "pen-imprint"],
  [/apron/i, "apron-bib"],
  [/sleeve/i, "labels-packaging"],
  [/mailer box|mailer boxes/i, "mailer-lid"],
  [/product box/i, "product-box"],
  [/address label/i, "address-label"],
  [/sticker/i, "round-sticker"],
  [/label/i, "jar-label"],
  [/carry bag|paper bag/i, "carry-bag"],
  [/hang tag/i, "hang-tag"],
  [/tape/i, "packing-tape"],
  [/tissue/i, "tissue-paper"],
  [/id card/i, "id-card"],
  [/certificate/i, "certificate"],
  [/envelope/i, "envelope-dl"],
  [/admit card|hall ticket/i, "admit-card"],
  [/bill book|challan/i, "bill-book"],
  [/receipt|voucher/i, "receipt-book"],
  [/notepad/i, "notepad"],
  [/diary|notebook|register|service book/i, "a5-cover"],
  [/folder/i, "folder"],
  [/calendar/i, "calendar-page"],
  [/letterhead|report card|omr|question paper|answer booklet|prospectus|brochure/i, "a4-document"],
];

const CATEGORY_TO_TEMPLATE = {
  "Visiting Cards": "visiting-cards",
  "Marketing Materials": "marketing-materials",
  Banners: "banners",
  Invitations: "invitations",
  // Wedding cards are invitations: same sizes, same starter layouts.
  "Wedding Cards": "invitations",
  "Photo Gifts": "photo-gifts",
  Stationery: "stationery",
  "Clothing & Merchandise": "clothing-merchandise",
  "Labels & Packaging": "labels-packaging",
};

// Per-product overrides win over the category mapping (e.g. a specific
// poster product could point at a dedicated poster template later).
const PRODUCT_TEMPLATE_OVERRIDES = {};

export function getTemplateForProduct(product) {
  if (!product) {
    return TEMPLATES["custom-print"];
  }

  const overrideId = PRODUCT_TEMPLATE_OVERRIDES[product.id];
  if (overrideId && TEMPLATES[overrideId]) {
    return TEMPLATES[overrideId];
  }

  const byName = NAME_RULES.find(([pattern]) => pattern.test(product.name || ""));
  if (byName) {
    return TEMPLATES[byName[1]];
  }

  const templateId = CATEGORY_TO_TEMPLATE[product.category];
  return TEMPLATES[templateId] || TEMPLATES["custom-print"];
}

/**
 * Whether a product belongs in the design studio: it must have a canvas of
 * its own, and must not be a ready-made design inside a collection (a
 * wedding card design, a framed artwork), which customers order as it is.
 */
export function isCustomizableProduct(product) {
  if (!product || product.status === "draft" || product.collectionId) {
    return false;
  }
  return getTemplateForProduct(product).id !== "custom-print";
}

export function getTemplateById(templateId) {
  return TEMPLATES[templateId] || TEMPLATES["custom-print"];
}

/** Full canvas size (trim + bleed on every edge) in millimetres. */
export function getCanvasSize(template) {
  return {
    width: template.trim.width + template.bleed * 2,
    height: template.trim.height + template.bleed * 2,
  };
}

/** Trim rectangle in canvas coordinates (mm). */
export function getTrimRect(template) {
  return {
    x: template.bleed,
    y: template.bleed,
    width: template.trim.width,
    height: template.trim.height,
  };
}

/** Safe-area rectangle in canvas coordinates (mm). */
export function getSafeRect(template) {
  return {
    x: template.bleed + template.safe,
    y: template.bleed + template.safe,
    width: template.trim.width - template.safe * 2,
    height: template.trim.height - template.safe * 2,
  };
}

export function getDefaultOptions(template) {
  const options = {};
  for (const option of template.options) {
    options[option.id] = option.values[0];
  }
  return options;
}
