import { BUSINESS } from "./business.js";
import { categoryFamily, categoryInfo, categoryLabel, categoryMenu } from "../data.js";
import { productPath } from "../utils/productPath.js";

/**
 * Page titles and descriptions for search results, used by BOTH the server
 * (server/services/seoMeta.js, the HTML Google reads first) and the app
 * (src/components/Seo.jsx, what it reads after running the page). Keep them
 * here only: when the two disagreed on a product's address, Google had two
 * answers for the same page.
 */

const TOWN = BUSINESS.address.locality;

// What people type ("visiting card printing in Purnia"), per saved category.
const CATEGORY_SEO = {
  "Visiting Cards": {
    title: `Visiting Card Printing in ${TOWN}`,
    description: `Matte, glossy, velvet, spot UV, gold foil and kraft visiting cards printed in ${TOWN}, Bihar. Order online, with delivery across India or free shop pickup.`,
  },
  "Business Stationery": {
    title: `Bill Book and Letterhead Printing in ${TOWN}`,
    description: `Bill books, receipt and challan books, letterheads, envelopes, file folders and staff ID cards with your business name, printed in ${TOWN}, Bihar.`,
  },
  Banners: {
    title: `Banner Printing in ${TOWN}`,
    description: `Shop and event banners printed in ${TOWN}, Bihar. Order online or on WhatsApp, with delivery or free pickup from our shop.`,
  },
  "Labels & Packaging": {
    title: `Sticker, Label and Box Printing in ${TOWN}`,
    description: `Stickers, jar and bottle labels, printed boxes, carry bags, hang tags and packing tape with your brand, printed in ${TOWN}, Bihar.`,
  },
  "Clothing & Merchandise": {
    title: `T-Shirt Printing and Branded Gifts in ${TOWN}`,
    description: `Printed T-shirts, polos, hoodies, caps, bags, bottles and pens with your logo, from our press in ${TOWN}, Bihar.`,
  },
  "Photo Gifts": {
    title: `Photo Frames and Photo Mugs in ${TOWN}`,
    description: `Photo mugs, A3 frames with your own photo and framed devotional art, printed in ${TOWN}, Bihar and delivered across India.`,
  },
  Invitations: {
    title: `Wedding and Invitation Cards in ${TOWN}`,
    description: `Wedding card designs printed with your names and wording in ${TOWN}, Bihar. Free proof on WhatsApp before we print, and delivery across India.`,
  },
  "Wedding Cards": {
    title: `Wedding Card Designs in ${TOWN}`,
    description: `Hindu and Muslim wedding card designs printed with your names, date and venue in ${TOWN}, Bihar. Free proof on WhatsApp before we print.`,
  },
  "Institutional Supplies": {
    // /institutions is the page for "school printing"; this one is the list of items.
    title: `School Registers, ID Cards and Certificates in ${TOWN}`,
    description: `Student ID cards, report cards, diaries, certificates, registers, OMR sheets and exam papers for schools and colleges, printed in ${TOWN}, Bihar.`,
  },
  Stationery: {
    title: `Registers and Notebooks in ${TOWN}`,
    description: `Registers, notebooks and office stationery printed and bound in ${TOWN}, Bihar.`,
  },
};

export const categoryPath = (category) => `/products?category=${encodeURIComponent(category)}`;

/** Title, description and address of a category's listing page. */
export const categorySeo = (category) => {
  const label = categoryLabel(category);
  return {
    title: CATEGORY_SEO[category]?.title || label,
    description:
      CATEGORY_SEO[category]?.description ||
      `Shop custom ${label.toLowerCase()} at ${BUSINESS.name}: design online, order in bulk, and reorder fast.`,
    path: categoryPath(category),
    heading: label,
    intro: categoryInfo(category)?.description || "",
  };
};

/** Every category page worth listing in search, in menu order. */
export const searchableCategories = categoryMenu.map((item) => item.category);

// Search results show about 155 characters. Cut at a sentence or a word, so
// the part about the minimum order and Purnia still fits after it.
const clip = (text, max) => {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean.replace(/[\s.,;:]+$/, "");
  const cut = clean.slice(0, max + 1);
  const sentenceEnd = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (sentenceEnd > max / 2) return cut.slice(0, sentenceEnd);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s.,;:–-]+$/, "")}…`;
};

/** Title, description and address of a product page. */
export const productSeo = (product) => {
  const minimum = Number(product.minimumOrderQty) || 0;
  const about = clip(product.description, 95);
  const facts = [
    minimum > 1 ? `Minimum ${minimum}.` : "",
    `Printed in ${TOWN}, Bihar, delivered across India.`,
  ]
    .filter(Boolean)
    .join(" ");
  return {
    title: new RegExp(`\\b${TOWN}\\b`, "i").test(product.name) ? product.name : `${product.name} in ${TOWN}`,
    description: about ? `${about}${/[…!?]$/.test(about) ? "" : "."} ${facts}` : facts,
    path: productPath(product),
  };
};

export const INSTITUTIONS_SEO = {
  title: `School and College Printing Press in ${TOWN}`,
  description: `Question papers, answer booklets, registers, ID cards, report cards and certificates for schools and colleges, printed in ${TOWN}, Bihar. Buy online or ask for a bulk quote.`,
  path: "/institutions",
};

/** True if `product` belongs on a category's page (its own or a category under it). */
export const isInCategory = (product, category) => categoryFamily(category).includes(product.category);
