/**
 * Ready-made designs for the studio, so a customer can pick a design and
 * change the name instead of starting from a blank page. Each design is
 * written in fractions of the printed area (0–1), so the same design fits
 * whatever size the product's template is, and is applied as ordinary
 * editable text and shape layers (see designToSide).
 *
 * Element shorthand:
 *   text(content, x, y, size, options)  x/y = centre, size = font size as a
 *                                       fraction of the printed height
 *   rect(x, y, w, h, fill, options) / ellipse(...) / line(x, y, w, colour)
 */
import { createShapeLayer, createTextLayer } from "./state/editorReducer.js";
import { measureTextLayerHeight } from "./engine/textMetrics.js";
import { getSafeRect } from "./templates.js";

const NAVY = "#1d3557";
const MAROON = "#7a1f2b";
const GOLD = "#b58a34";
const BRAND = "#b8461d";
const INK = "#17181b";
const GREY = "#6b6f76";
const TEAL = "#1f6f78";
const CREAM = "#faf8f4";

const text = (content, x, y, size, options = {}) => ({
  type: "text",
  content,
  x,
  y,
  size,
  ...options,
});
const rect = (x, y, w, h, fill, options = {}) => ({
  type: "shape",
  kind: "rect",
  x,
  y,
  w,
  h,
  fill,
  ...options,
});
const ellipse = (x, y, w, h, fill, options = {}) => ({
  type: "shape",
  kind: "ellipse",
  x,
  y,
  w,
  h,
  fill,
  ...options,
});
const line = (x, y, w, colour, thickness = 0.006) =>
  rect(x, y, w, thickness, colour);
const frame = (inset, colour, thickness = 0.008) => [
  rect(0.5, inset, 1 - inset * 2, thickness, colour),
  rect(0.5, 1 - inset, 1 - inset * 2, thickness, colour),
  rect(inset, 0.5, thickness * 0.7, 1 - inset * 2, colour),
  rect(1 - inset, 0.5, thickness * 0.7, 1 - inset * 2, colour),
];

const serif = "Playfair Display";
export const SPACING_EM = 0.04;
const sans = "Inter";

const VISITING_CARDS = [
  {
    id: "card-classic",
    label: "Classic",
    background: "#ffffff",
    elements: [
      rect(0.045, 0.5, 0.02, 0.62, NAVY),
      text("Rahul Verma", 0.42, 0.3, 0.14, {
        w: 0.68,
        align: "left",
        font: serif,
        weight: 700,
        color: NAVY,
      }),
      text("Proprietor", 0.42, 0.44, 0.075, {
        w: 0.68,
        align: "left",
        weight: 600,
        color: BRAND,
      }),
      line(0.24, 0.55, 0.32, "#c9ced6"),
      text("+91 90000 12345", 0.42, 0.66, 0.072, {
        w: 0.68,
        align: "left",
        color: INK,
      }),
      text("Manjhili Chowk, Purnia", 0.42, 0.79, 0.068, {
        w: 0.68,
        align: "left",
        color: GREY,
      }),
    ],
  },
  {
    id: "card-minimal",
    label: "Minimal",
    background: CREAM,
    elements: [
      text("PURNIA TRADERS", 0.5, 0.4, 0.13, {
        w: 0.86,
        weight: 700,
        spacing: 2,
        color: INK,
      }),
      text("Wholesale grocery & general store", 0.5, 0.53, 0.07, {
        w: 0.86,
        color: GREY,
      }),
      line(0.5, 0.65, 0.18, BRAND, 0.012),
      text("+91 90000 12345  ·  Purnia", 0.5, 0.78, 0.065, {
        w: 0.9,
        color: INK,
      }),
    ],
  },
  {
    id: "card-bold-band",
    label: "Bold band",
    background: "#ffffff",
    elements: [
      rect(0.82, 0.5, 0.36, 1.08, BRAND),
      text("PT", 0.82, 0.5, 0.3, {
        w: 0.34,
        weight: 700,
        color: "#ffffff",
        font: serif,
      }),
      text("Priya Tiwari", 0.33, 0.32, 0.13, {
        w: 0.58,
        align: "left",
        weight: 700,
        color: INK,
      }),
      text("Interior Designer", 0.33, 0.45, 0.075, {
        w: 0.58,
        align: "left",
        color: BRAND,
      }),
      text("+91 90000 12345", 0.33, 0.66, 0.07, {
        w: 0.58,
        align: "left",
        color: INK,
      }),
      text("priya.designs@mail.in", 0.33, 0.78, 0.065, {
        w: 0.58,
        align: "left",
        color: GREY,
      }),
    ],
  },
  {
    id: "card-gold-black",
    label: "Gold on black",
    background: INK,
    elements: [
      text("Kavya Jewellers", 0.5, 0.38, 0.15, {
        w: 0.9,
        font: serif,
        weight: 700,
        color: GOLD,
      }),
      line(0.5, 0.52, 0.3, GOLD, 0.008),
      text("Gold · Silver · Diamond", 0.5, 0.63, 0.07, {
        w: 0.9,
        spacing: 1,
        color: "#e8e2d4",
      }),
      text("+91 90000 12345  ·  Line Bazar, Purnia", 0.5, 0.8, 0.06, {
        w: 0.92,
        color: "#bfb8a8",
      }),
    ],
  },
  {
    id: "card-clinic",
    label: "Clinic",
    background: "#ffffff",
    elements: [
      rect(0.5, 0.1, 1.08, 0.24, TEAL),
      rect(0.1, 0.1, 0.035, 0.14, "#ffffff"),
      rect(0.1, 0.1, 0.06, 0.08, "#ffffff"),
      text("Dr. Ananya Singh", 0.5, 0.4, 0.13, {
        w: 0.9,
        font: serif,
        weight: 700,
        color: INK,
      }),
      text("MBBS, MD (Paediatrics)", 0.5, 0.53, 0.072, {
        w: 0.9,
        color: TEAL,
        weight: 600,
      }),
      text("Clinic: 10 am – 2 pm  ·  6 pm – 9 pm", 0.5, 0.7, 0.062, {
        w: 0.92,
        color: GREY,
      }),
      text("+91 90000 12345", 0.5, 0.82, 0.068, {
        w: 0.9,
        color: INK,
        weight: 600,
      }),
    ],
  },
  {
    id: "card-cafe",
    label: "Shop & café",
    background: "#f3efe7",
    elements: [
      ellipse(0.2, 0.5, 0.26, 0.46, BRAND),
      text("C", 0.2, 0.5, 0.22, {
        w: 0.2,
        font: serif,
        weight: 700,
        color: "#ffffff",
      }),
      text("Chai Corner", 0.62, 0.38, 0.13, {
        w: 0.62,
        align: "left",
        font: serif,
        weight: 700,
        color: INK,
      }),
      text("Fresh tea & snacks", 0.62, 0.52, 0.07, {
        w: 0.62,
        align: "left",
        color: BRAND,
      }),
      text("+91 90000 12345", 0.62, 0.7, 0.068, {
        w: 0.62,
        align: "left",
        color: INK,
      }),
    ],
  },
];

const INVITATIONS = [
  {
    id: "invite-royal",
    label: "Royal wedding",
    background: MAROON,
    elements: [
      ...frame(0.05, GOLD),
      ...frame(0.075, GOLD, 0.003),
      text("SHUBH VIVAH", 0.5, 0.17, 0.035, {
        w: 0.8,
        weight: 600,
        spacing: 3,
        color: GOLD,
      }),
      text("Aarav", 0.5, 0.32, 0.09, {
        w: 0.8,
        font: serif,
        weight: 700,
        color: "#f3d9a4",
      }),
      text("weds", 0.5, 0.41, 0.035, {
        w: 0.6,
        font: serif,
        italic: true,
        color: GOLD,
      }),
      text("Diya", 0.5, 0.5, 0.09, {
        w: 0.8,
        font: serif,
        weight: 700,
        color: "#f3d9a4",
      }),
      text("request the pleasure of your company", 0.5, 0.6, 0.026, {
        w: 0.8,
        color: "#f1e6d2",
      }),
      text("Friday, 12 February 2027 · 7 pm", 0.5, 0.7, 0.032, {
        w: 0.84,
        weight: 600,
        color: "#ffffff",
      }),
      text("Hotel Sunrise, Purnia", 0.5, 0.77, 0.03, {
        w: 0.84,
        color: "#f1e6d2",
      }),
      text("RSVP: +91 90000 12345", 0.5, 0.88, 0.024, { w: 0.84, color: GOLD }),
    ],
  },
  {
    id: "invite-floral",
    label: "Floral pastel",
    background: "#fbf3ee",
    elements: [
      ellipse(0.05, 0.04, 0.5, 0.3, "#f2c9cf"),
      ellipse(0.95, 0.96, 0.5, 0.3, "#cfe3d2"),
      ellipse(0.2, 0.1, 0.22, 0.14, "#cfe3d2"),
      text("Together with their families", 0.5, 0.25, 0.028, {
        w: 0.8,
        italic: true,
        font: serif,
        color: GREY,
      }),
      text("Riya & Karan", 0.5, 0.38, 0.085, {
        w: 0.9,
        font: serif,
        weight: 700,
        color: "#5a3e4a",
      }),
      text("invite you to celebrate their wedding", 0.5, 0.48, 0.028, {
        w: 0.8,
        color: GREY,
      }),
      line(0.5, 0.56, 0.2, "#c98a96", 0.004),
      text("Sunday, 21 March 2027", 0.5, 0.64, 0.035, {
        w: 0.84,
        weight: 600,
        color: INK,
      }),
      text("Gulab Bagh, Purnia · 6 pm onwards", 0.5, 0.71, 0.028, {
        w: 0.84,
        color: GREY,
      }),
    ],
  },
  {
    id: "invite-modern",
    label: "Modern minimal",
    background: "#ffffff",
    elements: [
      line(0.5, 0.12, 0.5, INK, 0.003),
      text("THE WEDDING OF", 0.5, 0.24, 0.028, {
        w: 0.8,
        spacing: 4,
        weight: 600,
        color: GREY,
      }),
      text("Neha", 0.5, 0.36, 0.1, { w: 0.86, font: serif, color: INK }),
      text("&", 0.5, 0.45, 0.05, {
        w: 0.4,
        font: serif,
        italic: true,
        color: BRAND,
      }),
      text("Aditya", 0.5, 0.54, 0.1, { w: 0.86, font: serif, color: INK }),
      text("05 · 02 · 2027", 0.5, 0.68, 0.04, {
        w: 0.8,
        spacing: 3,
        weight: 600,
        color: INK,
      }),
      text("The Grand Palace, Purnia", 0.5, 0.76, 0.028, {
        w: 0.84,
        color: GREY,
      }),
      line(0.5, 0.88, 0.5, INK, 0.003),
    ],
  },
  {
    id: "invite-birthday",
    label: "Birthday party",
    background: "#dce4f2",
    elements: [
      ellipse(0.15, 0.12, 0.08, 0.055, "#f2c14e"),
      ellipse(0.85, 0.2, 0.06, 0.04, BRAND),
      ellipse(0.8, 0.85, 0.09, 0.06, "#7cc6a4"),
      ellipse(0.2, 0.88, 0.06, 0.04, "#f28c8c"),
      text("You're invited!", 0.5, 0.25, 0.06, {
        w: 0.86,
        font: serif,
        weight: 700,
        color: NAVY,
      }),
      text("Ira turns 5", 0.5, 0.4, 0.1, { w: 0.9, weight: 700, color: BRAND }),
      text("Saturday, 9 January · 4 pm", 0.5, 0.56, 0.035, {
        w: 0.86,
        weight: 600,
        color: INK,
      }),
      text("Fun Zone, Line Bazar, Purnia", 0.5, 0.64, 0.03, {
        w: 0.86,
        color: GREY,
      }),
      text("Games · Cake · Return gifts", 0.5, 0.74, 0.03, {
        w: 0.86,
        color: NAVY,
      }),
    ],
  },
];

const BANNERS = [
  {
    id: "banner-opening",
    label: "Grand opening",
    background: BRAND,
    elements: [
      rect(0.5, 0.9, 1.04, 0.22, "#f2c14e"),
      text("GRAND OPENING", 0.5, 0.36, 0.22, {
        w: 0.94,
        weight: 700,
        color: "#ffffff",
        spacing: 4,
      }),
      text("New store at Manjhili Chowk  ·  15 January", 0.5, 0.62, 0.08, {
        w: 0.9,
        color: "#ffffff",
      }),
      text("Call +91 90000 12345", 0.5, 0.895, 0.07, {
        w: 0.9,
        weight: 700,
        color: INK,
      }),
    ],
  },
  {
    id: "banner-sale",
    label: "Big sale",
    background: INK,
    elements: [
      text("BIG SALE", 0.5, 0.34, 0.28, {
        w: 0.9,
        weight: 700,
        color: "#f2c14e",
        spacing: 6,
      }),
      text("Up to 50% off  ·  This weekend only", 0.5, 0.64, 0.09, {
        w: 0.92,
        color: "#ffffff",
      }),
      text("Purnia Fashion House  ·  +91 90000 12345", 0.5, 0.84, 0.06, {
        w: 0.92,
        color: "#c9ced6",
      }),
    ],
  },
  {
    id: "banner-admissions",
    label: "Admissions open",
    background: NAVY,
    elements: [
      rect(0.5, 0.06, 1.04, 0.12, GOLD),
      text("ADMISSIONS OPEN 2026–27", 0.5, 0.36, 0.17, {
        w: 0.94,
        weight: 700,
        color: "#ffffff",
        spacing: 2,
      }),
      text(
        "Nursery to Class XII  ·  Smart classes  ·  Science labs",
        0.5,
        0.6,
        0.075,
        { w: 0.92, color: "#e3e9f2" },
      ),
      text(
        "Kosi Valley Public School  ·  Call +91 90000 12345",
        0.5,
        0.82,
        0.065,
        { w: 0.92, color: "#f3d9a4" },
      ),
    ],
  },
];

const COVERS = [
  {
    id: "cover-register",
    label: "Register cover",
    background: "#f3efe7",
    elements: [
      rect(0.5, 0.17, 1.06, 0.3, NAVY),
      text("ATTENDANCE REGISTER", 0.5, 0.15, 0.045, {
        w: 0.9,
        weight: 700,
        color: "#ffffff",
        spacing: 2,
      }),
      text("Session 2026–27", 0.5, 0.24, 0.03, { w: 0.9, color: "#cfd8e3" }),
      text("Kosi Valley Public School", 0.5, 0.42, 0.04, {
        w: 0.9,
        font: serif,
        weight: 700,
        color: NAVY,
      }),
      rect(0.5, 0.68, 0.76, 0.3, "#ffffff", {
        stroke: NAVY,
        strokeWidth: 0.6,
        radius: 2,
      }),
      text("Class  ____________", 0.5, 0.6, 0.03, {
        w: 0.66,
        align: "left",
        color: INK,
      }),
      text("Section  __________", 0.5, 0.68, 0.03, {
        w: 0.66,
        align: "left",
        color: INK,
      }),
      text("Teacher  __________", 0.5, 0.76, 0.03, {
        w: 0.66,
        align: "left",
        color: INK,
      }),
    ],
  },
  {
    id: "cover-notebook",
    label: "School notebook",
    background: TEAL,
    elements: [
      ellipse(0.85, 0.1, 0.5, 0.35, "#2b8790"),
      ellipse(0.1, 0.3, 0.3, 0.2, "#2b8790"),
      text("Kosi Valley Public School", 0.5, 0.2, 0.045, {
        w: 0.9,
        font: serif,
        weight: 700,
        color: "#ffffff",
      }),
      rect(0.5, 0.62, 0.8, 0.32, "#ffffff", { radius: 3 }),
      text("Name  ____________", 0.5, 0.52, 0.03, {
        w: 0.66,
        align: "left",
        color: TEAL,
      }),
      text("Class  ____________", 0.5, 0.6, 0.03, {
        w: 0.66,
        align: "left",
        color: TEAL,
      }),
      text("Subject  __________", 0.5, 0.68, 0.03, {
        w: 0.66,
        align: "left",
        color: TEAL,
      }),
      text("EXERCISE BOOK · 172 PAGES", 0.5, 0.92, 0.025, {
        w: 0.9,
        weight: 600,
        spacing: 2,
        color: "#d8eef0",
      }),
    ],
  },
];

const CERTIFICATES = [
  {
    id: "certificate-merit",
    label: "Certificate of merit",
    background: "#fffaf0",
    elements: [
      ...frame(0.04, MAROON, 0.012),
      ...frame(0.065, GOLD, 0.004),
      text("Kosi Valley Public School", 0.5, 0.17, 0.045, {
        w: 0.8,
        weight: 700,
        color: NAVY,
      }),
      text("Certificate of Merit", 0.5, 0.31, 0.09, {
        w: 0.86,
        font: serif,
        color: MAROON,
      }),
      text("This certificate is proudly presented to", 0.5, 0.42, 0.035, {
        w: 0.8,
        color: GREY,
      }),
      text("Ananya Singh", 0.5, 0.54, 0.09, {
        w: 0.8,
        font: serif,
        italic: true,
        color: NAVY,
      }),
      text(
        "for securing First Position in Class X, 2026–27",
        0.5,
        0.66,
        0.035,
        { w: 0.84, color: INK },
      ),
      line(0.25, 0.83, 0.22, INK, 0.003),
      line(0.75, 0.83, 0.22, INK, 0.003),
      text("Class Teacher", 0.25, 0.88, 0.03, { w: 0.3, color: GREY }),
      text("Principal", 0.75, 0.88, 0.03, { w: 0.3, color: GREY }),
    ],
  },
  {
    id: "certificate-participation",
    label: "Participation",
    background: "#ffffff",
    elements: [
      rect(0.06, 0.5, 0.12, 1.06, NAVY),
      rect(0.13, 0.5, 0.012, 1.06, GOLD),
      text("CERTIFICATE", 0.56, 0.22, 0.08, {
        w: 0.76,
        weight: 700,
        spacing: 5,
        color: NAVY,
      }),
      text("of Participation", 0.56, 0.32, 0.05, {
        w: 0.76,
        font: serif,
        italic: true,
        color: GOLD,
      }),
      text("Awarded to", 0.56, 0.44, 0.035, { w: 0.76, color: GREY }),
      text("Aarav Kumar", 0.56, 0.55, 0.085, {
        w: 0.76,
        font: serif,
        weight: 700,
        color: INK,
      }),
      text(
        "for taking part in the Annual Science Exhibition 2026",
        0.56,
        0.66,
        0.033,
        { w: 0.76, color: INK },
      ),
      line(0.56, 0.84, 0.25, INK, 0.003),
      text("Principal", 0.56, 0.89, 0.03, { w: 0.4, color: GREY }),
    ],
  },
];

const BILL_BOOKS = [
  {
    id: "bill-tax-invoice",
    label: "Tax invoice",
    background: "#ffffff",
    elements: [
      text("GSTIN: your GST number", 0.27, 0.055, 0.016, { w: 0.42, align: "left", color: NAVY }),
      text("Mob: 90000 12345", 0.73, 0.055, 0.016, { w: 0.42, align: "right", color: NAVY }),
      text("Your Shop Name", 0.5, 0.11, 0.05, { w: 0.88, font: serif, weight: 700, color: NAVY }),
      text("What you sell · Your address, Purnia, Bihar 854301", 0.5, 0.155, 0.016, { w: 0.88, color: GREY }),
      rect(0.5, 0.2, 0.32, 0.034, NAVY),
      text("TAX INVOICE", 0.5, 0.2, 0.019, { w: 0.3, weight: 700, color: "#ffffff" }),
      text("No.", 0.14, 0.25, 0.018, { w: 0.16, align: "left", color: NAVY }),
      text("Date ____________", 0.76, 0.25, 0.018, { w: 0.36, align: "right", color: NAVY }),
      text("M/s", 0.14, 0.295, 0.018, { w: 0.16, align: "left", color: NAVY }),
      line(0.54, 0.305, 0.8, GREY, 0.0015),
      // The table: outline, heading row, column lines, total row.
      line(0.5, 0.335, 0.88, NAVY, 0.002),
      line(0.5, 0.38, 0.88, NAVY, 0.002),
      line(0.5, 0.765, 0.88, NAVY, 0.002),
      line(0.5, 0.815, 0.88, NAVY, 0.002),
      ...[0.06, 0.14, 0.56, 0.67, 0.79, 0.94].map((x) => rect(x, 0.575, 0.003, 0.48, NAVY)),
      text("#", 0.1, 0.358, 0.016, { w: 0.07, weight: 700, color: NAVY }),
      text("Particulars", 0.35, 0.358, 0.016, { w: 0.4, weight: 700, color: NAVY }),
      text("Qty", 0.615, 0.358, 0.016, { w: 0.1, weight: 700, color: NAVY }),
      text("Rate", 0.73, 0.358, 0.016, { w: 0.11, weight: 700, color: NAVY }),
      text("Amount", 0.865, 0.358, 0.016, { w: 0.14, weight: 700, color: NAVY }),
      text("Total", 0.35, 0.79, 0.018, { w: 0.4, align: "right", weight: 700, color: NAVY }),
      text("Goods once sold will not be taken back.", 0.27, 0.85, 0.013, { w: 0.42, align: "left", color: GREY }),
      text("For Your Shop Name", 0.73, 0.85, 0.016, { w: 0.42, align: "right", weight: 700, color: NAVY }),
      text("Authorised signatory", 0.73, 0.935, 0.013, { w: 0.42, align: "right", color: GREY }),
    ],
  },  {
    id: "bill-cash-memo",
    label: "Cash memo",
    background: "#ffffff",
    elements: [
      ...frame(0.035, MAROON, 0.003),
      text("CASH MEMO", 0.5, 0.075, 0.02, { w: 0.5, weight: 700, color: MAROON }),
      text("Your Shop Name", 0.5, 0.125, 0.052, { w: 0.84, font: serif, weight: 700, color: MAROON }),
      text("Your address, Purnia  ·  +91 90000 12345", 0.5, 0.17, 0.016, { w: 0.84, color: GREY }),
      line(0.5, 0.2, 0.84, MAROON, 0.002),
      text("No.", 0.16, 0.235, 0.018, { w: 0.16, align: "left", color: INK }),
      text("Date ____________", 0.74, 0.235, 0.018, { w: 0.36, align: "right", color: INK }),
      text("Name", 0.16, 0.28, 0.018, { w: 0.16, align: "left", color: INK }),
      line(0.57, 0.29, 0.7, GREY, 0.0015),
      rect(0.5, 0.335, 0.84, 0.036, MAROON),
      text("Particulars", 0.34, 0.335, 0.017, { w: 0.48, weight: 700, color: "#ffffff" }),
      text("Amount ₹", 0.79, 0.335, 0.017, { w: 0.24, weight: 700, color: "#ffffff" }),
      ...[0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75].map((y) => line(0.5, y, 0.84, "#d9c7c9", 0.0012)),
      rect(0.66, 0.552, 0.003, 0.4, MAROON),
      text("Total", 0.5, 0.785, 0.02, { w: 0.26, align: "right", weight: 700, color: MAROON }),
      line(0.5, 0.815, 0.84, MAROON, 0.002),
      text("Thank you, visit again", 0.28, 0.9, 0.016, { w: 0.4, align: "left", italic: true, color: GREY }),
      text("Signature", 0.74, 0.92, 0.015, { w: 0.36, align: "right", color: GREY }),
    ],
  },
];

const CHALLAN = {
  id: "bill-delivery-challan",
  label: "Delivery challan",
  background: "#ffffff",
  elements: [
    rect(0.5, 0.0, 1.05, 0.06, BRAND),
    text("Your Business Name", 0.5, 0.085, 0.046, { w: 0.88, font: serif, weight: 700, color: BRAND }),
    text("Your address, Purnia, Bihar  ·  +91 90000 12345", 0.5, 0.13, 0.016, { w: 0.88, color: GREY }),
    rect(0.5, 0.175, 0.46, 0.036, BRAND),
    text("DELIVERY CHALLAN", 0.5, 0.175, 0.02, { w: 0.44, weight: 700, color: "#ffffff" }),
    text("No.", 0.14, 0.225, 0.018, { w: 0.16, align: "left", color: INK }),
    text("Date ____________", 0.76, 0.225, 0.018, { w: 0.36, align: "right", color: INK }),
    text("To", 0.14, 0.27, 0.018, { w: 0.16, align: "left", color: INK }),
    line(0.54, 0.28, 0.8, GREY, 0.0015),
    text("Vehicle no.", 0.17, 0.315, 0.018, { w: 0.22, align: "left", color: INK }),
    line(0.6, 0.325, 0.68, GREY, 0.0015),
    line(0.5, 0.355, 0.88, BRAND, 0.002),
    line(0.5, 0.4, 0.88, BRAND, 0.002),
    line(0.5, 0.8, 0.88, BRAND, 0.002),
    ...[0.06, 0.14, 0.7, 0.94].map((x) => rect(x, 0.5775, 0.003, 0.445, BRAND)),
    text("#", 0.1, 0.378, 0.016, { w: 0.07, weight: 700, color: BRAND }),
    text("Goods", 0.42, 0.378, 0.016, { w: 0.5, weight: 700, color: BRAND }),
    text("Quantity", 0.82, 0.378, 0.016, { w: 0.22, weight: 700, color: BRAND }),
    text("Received the above goods in good condition.", 0.5, 0.83, 0.014, { w: 0.88, align: "left", color: GREY }),
    line(0.21, 0.92, 0.3, GREY, 0.0015),
    line(0.79, 0.92, 0.3, GREY, 0.0015),
    text("Receiver's signature", 0.21, 0.942, 0.013, { w: 0.3, color: GREY }),
    text("For Your Business Name", 0.79, 0.942, 0.013, { w: 0.3, color: GREY }),
  ],
};

/** A numbered slip with lines to fill in: receipts and vouchers differ only in their words. */
const slip = (id, label, title, colour, [who, sum, why], signature) => ({
  id,
  label,
  background: "#ffffff",
  elements: [
    text("Your Business Name", 0.36, 0.11, 0.075, {
      w: 0.6,
      align: "left",
      font: serif,
      weight: 700,
      color: colour,
    }),
    text("Your address, Purnia  ·  +91 90000 12345", 0.36, 0.19, 0.032, { w: 0.6, align: "left", color: GREY }),
    rect(0.81, 0.12, 0.26, 0.085, colour),
    text(title, 0.81, 0.12, 0.042, { w: 0.25, weight: 700, color: "#ffffff" }),
    line(0.5, 0.245, 0.88, colour, 0.004),
    text("No.", 0.14, 0.32, 0.04, { w: 0.16, align: "left", color: INK }),
    text("Date ____________", 0.76, 0.32, 0.04, { w: 0.36, align: "right", color: INK }),
    ...[who, sum, why].flatMap((name, i) => [
      text(name, 0.2, 0.42 + i * 0.1, 0.038, { w: 0.28, align: "left", color: INK }),
      line(0.64, 0.44 + i * 0.1, 0.6, GREY, 0.003),
    ]),
    ...[0.745, 0.895].map((y) => rect(0.2, y, 0.28, 0.005, colour)),
    ...[0.06, 0.34].map((x) => rect(x, 0.82, 0.0035, 0.155, colour)),
    text("₹", 0.1, 0.82, 0.07, { w: 0.07, weight: 700, color: INK }),
    line(0.78, 0.86, 0.32, GREY, 0.003),
    text(signature, 0.78, 0.9, 0.03, { w: 0.32, color: GREY }),
  ],
});

const RECEIPTS = [
  slip("receipt-cash", "Cash receipt", "RECEIPT", MAROON, ["Received from", "Rupees (in words)", "Towards"], "Receiver's signature"),
  slip("receipt-voucher", "Payment voucher", "VOUCHER", NAVY, ["Paid to", "Rupees (in words)", "On account of"], "Approved by"),
];

const NOTEPADS = [
  {
    id: "notepad-ruled",
    label: "Ruled",
    background: "#ffffff",
    elements: [
      text("Your Business Name", 0.5, 0.075, 0.042, { w: 0.86, align: "left", font: serif, weight: 700, color: MAROON }),
      text("What you do, in a few words", 0.5, 0.115, 0.018, { w: 0.86, align: "left", color: GREY }),
      line(0.5, 0.145, 0.86, MAROON, 0.003),
      ...Array.from({ length: 16 }, (_, i) => line(0.5, 0.22 + i * 0.042, 0.86, "#c9ced4", 0.0012)),
      rect(0.5, 0.975, 1.05, 0.07, MAROON),
      text("+91 90000 12345  ·  Your address, Purnia", 0.5, 0.955, 0.016, { w: 0.86, color: "#ffffff" }),
    ],
  },
  {
    id: "notepad-plain",
    label: "Plain",
    background: CREAM,
    elements: [
      rect(0.5, 0.0, 1.05, 0.07, TEAL),
      text("NOTES", 0.5, 0.085, 0.026, { w: 0.86, weight: 700, spacing: 6, color: TEAL }),
      text("Your Business Name", 0.5, 0.9, 0.03, { w: 0.86, font: serif, weight: 700, color: TEAL }),
      text("+91 90000 12345  ·  Purnia, Bihar", 0.5, 0.935, 0.016, { w: 0.86, color: GREY }),
    ],
  },
];

const ADDRESS_LABELS = [
  {
    id: "label-stamp",
    label: "Stamp style",
    background: CREAM,
    elements: [
      ...frame(0.075, TEAL, 0.01),
      text("Your Business Name", 0.5, 0.19, 0.095, { w: 0.78, font: serif, weight: 700, color: TEAL }),
      text("Your address, Purnia 854301", 0.5, 0.29, 0.045, { w: 0.78, color: GREY }),
      line(0.5, 0.355, 0.78, TEAL, 0.006),
      text("TO", 0.17, 0.44, 0.06, { w: 0.12, align: "left", weight: 700, color: GOLD }),
      ...[0.48, 0.59, 0.7].map((y) => line(0.56, y, 0.64, GREY, 0.005)),
      rect(0.5, 0.82, 0.78, 0.1, TEAL),
      text("HANDLE WITH CARE", 0.5, 0.82, 0.05, { w: 0.74, weight: 700, spacing: 3, color: "#ffffff" }),
    ],
  },
  {
    id: "label-from-to",
    label: "From and To",
    background: "#ffffff",
    elements: [
      rect(0.0, 0.5, 0.1, 1.08, BRAND),
      text("FROM", 0.22, 0.14, 0.05, { w: 0.22, align: "left", weight: 700, color: BRAND }),
      text("Your Business Name, Purnia 854301", 0.53, 0.23, 0.052, { w: 0.84, align: "left", color: INK }),
      text("+91 90000 12345", 0.53, 0.32, 0.048, { w: 0.84, align: "left", color: GREY }),
      line(0.53, 0.4, 0.84, "#d8d2c4", 0.006),
      text("TO", 0.22, 0.49, 0.05, { w: 0.22, align: "left", weight: 700, color: BRAND }),
      ...[0.61, 0.73, 0.85].map((y) => line(0.53, y, 0.84, GREY, 0.005)),
    ],
  },
];

const EMPLOYEE_ID = {
  id: "id-employee",
  label: "Employee ID",
  background: "#ffffff",
  elements: [
    rect(0.5, 0.17, 1.08, 0.38, NAVY),
    text("Your Business Name", 0.5, 0.075, 0.042, { w: 0.9, weight: 700, color: "#ffffff" }),
    ellipse(0.5, 0.3, 0.44, undefined, "#e6e9ee"),
    text("PHOTO", 0.5, 0.3, 0.03, { w: 0.4, spacing: 2, color: GREY }),
    text("Employee Name", 0.5, 0.54, 0.05, { w: 0.92, font: serif, weight: 700, color: INK }),
    text("Job title", 0.5, 0.61, 0.033, { w: 0.92, color: NAVY }),
    line(0.5, 0.66, 0.5, GOLD, 0.004),
    text("ID  EMP-0001", 0.5, 0.72, 0.03, { w: 0.92, color: INK }),
    text("Blood group  O+", 0.5, 0.77, 0.03, { w: 0.92, color: INK }),
    text("+91 90000 12345", 0.5, 0.82, 0.03, { w: 0.92, color: INK }),
    rect(0.5, 0.97, 1.08, 0.1, NAVY),
  ],
};

const BUSINESS_FOLDER = {
  id: "folder-business",
  label: "Business",
  background: TEAL,
  elements: [
    rect(0.19, 0.14, 0.16, 0.12, "#ffffff"),
    text("Y", 0.19, 0.14, 0.07, { w: 0.14, font: serif, weight: 700, color: TEAL }),
    text("Your Business Name", 0.5, 0.27, 0.045, { w: 0.78, align: "left", font: serif, weight: 700, color: "#ffffff" }),
    text("What you do, in a few words", 0.5, 0.32, 0.02, { w: 0.78, align: "left", color: "#d5e6e8" }),
    line(0.2, 0.36, 0.18, GOLD, 0.004),
    text("Your address, Purnia  ·  +91 90000 12345", 0.5, 0.92, 0.018, { w: 0.78, align: "left", color: "#d5e6e8" }),
  ],
};

const DOCUMENTS = [
  {
    id: "doc-business-letterhead",
    label: "Business letterhead",
    background: "#ffffff",
    elements: [
      rect(0.12, 0.07, 0.11, 0.078, TEAL),
      text("Y", 0.12, 0.07, 0.042, { w: 0.1, font: serif, weight: 700, color: "#ffffff" }),
      text("Your Business Name", 0.565, 0.058, 0.032, {
        w: 0.72,
        align: "left",
        font: serif,
        weight: 700,
        color: TEAL,
      }),
      text("What you do, in a few words", 0.565, 0.09, 0.016, { w: 0.72, align: "left", color: GREY }),
      line(0.5, 0.13, 0.86, TEAL, 0.002),
      text("Date: ____________", 0.78, 0.165, 0.015, { w: 0.3, align: "right", color: GREY }),
      rect(0.5, 0.965, 1.04, 0.05, TEAL),
      text("Your address, Purnia, Bihar  ·  +91 90000 12345  ·  GSTIN", 0.5, 0.965, 0.014, {
        w: 0.9,
        color: "#ffffff",
      }),
    ],
  },
  {
    id: "doc-letterhead",
    label: "Letterhead",
    background: "#ffffff",
    elements: [
      ellipse(0.12, 0.07, 0.12, 0.085, NAVY),
      text("K", 0.12, 0.07, 0.045, {
        w: 0.1,
        font: serif,
        weight: 700,
        color: "#ffffff",
      }),
      text("Kosi Valley Public School", 0.55, 0.06, 0.03, {
        w: 0.74,
        align: "left",
        font: serif,
        weight: 700,
        color: NAVY,
      }),
      text("Manjhili Chowk, Purnia, Bihar 854301", 0.55, 0.09, 0.016, {
        w: 0.74,
        align: "left",
        color: GREY,
      }),
      line(0.5, 0.13, 0.86, MAROON, 0.003),
      text("Date: ____________", 0.78, 0.17, 0.016, {
        w: 0.3,
        align: "right",
        color: GREY,
      }),
      rect(0.5, 0.965, 1.04, 0.05, NAVY),
      text("+91 90000 12345  ·  office@yourschool.in", 0.5, 0.965, 0.014, {
        w: 0.9,
        color: "#ffffff",
      }),
    ],
  },
  {
    id: "doc-question-paper",
    label: "Question paper",
    background: "#ffffff",
    elements: [
      text("Kosi Valley Public School, Purnia", 0.5, 0.06, 0.026, {
        w: 0.9,
        weight: 700,
        color: INK,
      }),
      text("Half-Yearly Examination 2026–27", 0.5, 0.095, 0.02, {
        w: 0.9,
        color: INK,
      }),
      text(
        "Class: ____   Subject: __________   Time: 3 hrs   Max. Marks: 80",
        0.5,
        0.135,
        0.015,
        { w: 0.92, color: INK },
      ),
      line(0.5, 0.16, 0.9, INK, 0.0015),
      text(
        "General instructions: All questions are compulsory.",
        0.5,
        0.19,
        0.014,
        { w: 0.9, align: "left", italic: true, color: GREY },
      ),
      text(
        "Q1. ______________________________________________",
        0.5,
        0.25,
        0.016,
        { w: 0.9, align: "left", color: INK },
      ),
      text(
        "Q2. ______________________________________________",
        0.5,
        0.3,
        0.016,
        { w: 0.9, align: "left", color: INK },
      ),
    ],
  },
];

const WALL_ART = [
  {
    id: "wall-photo-caption",
    label: "Photo with name",
    background: "#f6f2ec",
    elements: [
      rect(0.5, 0.42, 0.84, 0.66, "#e3ddd3"),
      text("Add your photo here", 0.5, 0.4, 0.035, {
        w: 0.7,
        weight: 600,
        color: GREY,
      }),
      text("Uploads → choose your photo", 0.5, 0.45, 0.022, {
        w: 0.7,
        color: GREY,
      }),
      text("The Sharma Family", 0.5, 0.84, 0.06, {
        w: 0.9,
        font: serif,
        weight: 700,
        color: INK,
      }),
      text("Together since 2010", 0.5, 0.9, 0.025, {
        w: 0.9,
        italic: true,
        font: serif,
        color: GREY,
      }),
    ],
  },
  {
    id: "wall-quote",
    label: "Quote",
    background: INK,
    elements: [
      text("“", 0.5, 0.25, 0.15, { w: 0.4, font: serif, color: GOLD }),
      text("Home is where love lives", 0.5, 0.45, 0.075, {
        w: 0.82,
        font: serif,
        color: "#ffffff",
      }),
      line(0.5, 0.6, 0.2, GOLD, 0.003),
      text("THE VERMA HOME", 0.5, 0.68, 0.025, {
        w: 0.8,
        spacing: 4,
        color: "#d8d2c4",
      }),
    ],
  },
];

const TSHIRTS = [
  {
    id: "tee-team",
    label: "Team name",
    background: null,
    elements: [
      text("TEAM", 0.5, 0.25, 0.09, {
        w: 0.9,
        weight: 700,
        spacing: 6,
        color: BRAND,
      }),
      text("PURNIA", 0.5, 0.42, 0.16, { w: 0.95, weight: 700, color: INK }),
      text("2026", 0.5, 0.58, 0.07, {
        w: 0.6,
        weight: 700,
        spacing: 4,
        color: BRAND,
      }),
    ],
  },
  {
    id: "tee-event",
    label: "Event tee",
    background: null,
    elements: [
      ellipse(0.5, 0.3, 0.42, 0.31, NAVY),
      text("SPORTS", 0.5, 0.28, 0.06, {
        w: 0.4,
        weight: 700,
        color: "#ffffff",
      }),
      text("DAY", 0.5, 0.34, 0.05, { w: 0.4, weight: 700, color: "#f2c14e" }),
      text("Kosi Valley Public School", 0.5, 0.56, 0.045, {
        w: 0.9,
        font: serif,
        weight: 700,
        color: NAVY,
      }),
      text("Annual Meet 2026", 0.5, 0.63, 0.035, { w: 0.9, color: GREY }),
    ],
  },
];

const MUGS = [
  {
    id: "mug-papa",
    label: "Best papa",
    background: "#ffffff",
    elements: [
      text("World's Best", 0.5, 0.36, 0.13, {
        w: 0.6,
        font: serif,
        italic: true,
        color: GREY,
      }),
      text("PAPA", 0.5, 0.6, 0.3, {
        w: 0.6,
        weight: 700,
        color: BRAND,
        spacing: 4,
      }),
    ],
  },
  {
    id: "mug-birthday",
    label: "Happy birthday",
    background: "#fff6ea",
    elements: [
      ellipse(0.2, 0.25, 0.05, 0.12, "#f2c14e"),
      ellipse(0.8, 0.75, 0.05, 0.12, "#7cc6a4"),
      text("Happy Birthday", 0.5, 0.4, 0.17, {
        w: 0.6,
        font: serif,
        weight: 700,
        color: NAVY,
      }),
      text("Riya", 0.5, 0.66, 0.2, { w: 0.5, weight: 700, color: BRAND }),
    ],
  },
];

const ID_CARDS = [
  {
    id: "id-student",
    label: "Student ID",
    background: "#ffffff",
    elements: [
      rect(0.5, 0.09, 1.08, 0.2, NAVY),
      text("Kosi Valley Public School", 0.5, 0.09, 0.045, {
        w: 0.92,
        weight: 700,
        color: "#ffffff",
      }),
      rect(0.5, 0.36, 0.46, 0.3, "#dfe4ea"),
      text("PHOTO", 0.5, 0.36, 0.035, { w: 0.4, color: GREY, spacing: 2 }),
      text("Aarav Kumar", 0.5, 0.6, 0.065, {
        w: 0.9,
        font: serif,
        weight: 700,
        color: NAVY,
      }),
      text("Class VIII · Roll 21", 0.5, 0.68, 0.04, { w: 0.9, color: BRAND }),
      text("Blood group B+  ·  90000 12345", 0.5, 0.77, 0.032, {
        w: 0.92,
        color: GREY,
      }),
      rect(0.5, 0.94, 1.08, 0.12, MAROON),
      text("SESSION 2026–27", 0.5, 0.935, 0.035, {
        w: 0.9,
        weight: 700,
        spacing: 2,
        color: "#ffffff",
      }),
    ],
  },
];

const STICKERS = [
  {
    id: "sticker-thanks",
    label: "Thank you",
    background: BRAND,
    elements: [
      ellipse(0.5, 0.5, 0.86, 0.86, "#fff6ea"),
      text("THANK", 0.5, 0.4, 0.14, {
        w: 0.7,
        weight: 700,
        color: BRAND,
        spacing: 2,
      }),
      text("YOU", 0.5, 0.56, 0.14, {
        w: 0.7,
        weight: 700,
        color: BRAND,
        spacing: 2,
      }),
      text("for shopping with us", 0.5, 0.7, 0.06, {
        w: 0.7,
        italic: true,
        font: serif,
        color: GREY,
      }),
    ],
  },
];

const FOREST = "#1f3b2d";
const SAND = "#fff6ea";
const WHITE = "#ffffff";

/**
 * A month as seven centred columns (one text layer per weekday, one number
 * per line), so the dates line up without relying on spaces, which the text
 * engine collapses. x0/x1 are the first and last column centres, yTop the
 * weekday row; size is the font size as a fraction of the printed height.
 */
const monthGrid = (
  year,
  month,
  { x0, x1, yTop, size, head = BRAND, color = INK, colW = 0.1 },
) => {
  const first = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const rows = Math.ceil((first + days) / 7);
  const lineHeight = 1.25;
  const columns = [];
  for (let column = 0; column < 7; column += 1) {
    const x = x0 + ((x1 - x0) * column) / 6;
    columns.push(
      text(
        ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][column],
        x,
        yTop,
        size * 0.8,
        {
          w: colW,
          weight: 700,
          color: head,
        },
      ),
    );
    const lines = [];
    for (let row = 0; row < rows; row += 1) {
      const day = row * 7 + column - first + 1;
      lines.push(day >= 1 && day <= days ? String(day) : "");
    }
    columns.push(
      text(
        lines.join("\n"),
        x,
        yTop + size * 1.2 + (rows * size * lineHeight) / 2,
        size,
        {
          w: colW,
          lineHeight,
          color: column === 0 ? BRAND : color,
        },
      ),
    );
  }
  return columns;
};

const APRONS = [
  {
    id: "apron-cafe",
    label: "Café apron",
    background: null,
    elements: [
      text("CHAI CORNER", 0.5, 0.38, 0.1, {
        w: 0.86,
        weight: 700,
        color: BRAND,
      }),
      line(0.5, 0.47, 0.24, INK, 0.008),
      text("Since 2015", 0.5, 0.54, 0.06, {
        w: 0.7,
        font: serif,
        italic: true,
        color: INK,
      }),
      text("Line Bazar · Purnia", 0.5, 0.63, 0.04, { w: 0.8, color: GREY }),
    ],
  },
  {
    id: "apron-chef",
    label: "Chef's name",
    background: null,
    elements: [
      text("Chef", 0.5, 0.36, 0.09, {
        w: 0.6,
        font: serif,
        italic: true,
        color: GREY,
      }),
      text("RAHUL", 0.5, 0.5, 0.15, {
        w: 0.86,
        weight: 700,
        spacing: 2,
        color: INK,
      }),
      line(0.5, 0.61, 0.2, BRAND, 0.012),
    ],
  },
];

const BOTTLES = [
  {
    id: "bottle-name",
    label: "Name bottle",
    background: null,
    elements: [
      ellipse(0.5, 0.26, 0.3, undefined, BRAND),
      text("A", 0.5, 0.26, 0.09, {
        w: 0.3,
        font: serif,
        weight: 700,
        color: WHITE,
      }),
      text("Aarav", 0.5, 0.48, 0.1, {
        w: 0.86,
        font: serif,
        weight: 700,
        color: INK,
      }),
      text("Class VIII · Section B", 0.5, 0.58, 0.04, { w: 0.86, color: GREY }),
    ],
  },
  {
    id: "bottle-gym",
    label: "Stay hydrated",
    background: null,
    elements: [
      text("STAY", 0.5, 0.34, 0.08, { w: 0.86, weight: 700, color: TEAL }),
      text("HYDRATED", 0.5, 0.43, 0.08, { w: 0.88, weight: 700, color: TEAL }),
      line(0.5, 0.51, 0.3, INK, 0.006),
      text("Purnia Fitness Club", 0.5, 0.59, 0.038, { w: 0.88, color: GREY }),
    ],
  },
];

const CALENDARS = [
  {
    id: "calendar-school",
    label: "School calendar",
    background: WHITE,
    elements: [
      rect(0.5, 0.09, 1.04, 0.2, NAVY),
      text("Kosi Valley Public School", 0.5, 0.09, 0.06, {
        w: 0.9,
        weight: 700,
        color: WHITE,
      }),
      text("January 2027", 0.5, 0.28, 0.08, {
        w: 0.8,
        font: serif,
        weight: 700,
        color: NAVY,
      }),
      ...monthGrid(2027, 0, {
        x0: 0.17,
        x1: 0.83,
        yTop: 0.4,
        size: 0.055,
        head: NAVY,
      }),
    ],
  },
  {
    id: "calendar-photo",
    label: "Photo calendar",
    background: CREAM,
    elements: [
      rect(0.27, 0.5, 0.42, 0.8, "#dfe4ea"),
      text("YOUR PHOTO", 0.27, 0.5, 0.04, {
        w: 0.38,
        weight: 700,
        spacing: 3,
        color: GREY,
      }),
      text("January", 0.73, 0.17, 0.08, {
        w: 0.42,
        font: serif,
        weight: 700,
        color: BRAND,
      }),
      text("2027", 0.73, 0.26, 0.045, { w: 0.42, spacing: 4, color: GREY }),
      ...monthGrid(2027, 0, {
        x0: 0.545,
        x1: 0.915,
        yTop: 0.37,
        size: 0.045,
        colW: 0.06,
      }),
    ],
  },
];

const CAPS = [
  {
    id: "cap-initials",
    label: "Initials",
    background: null,
    elements: [
      text("RK", 0.5, 0.5, 0.42, {
        w: 0.6,
        font: serif,
        weight: 700,
        color: INK,
      }),
    ],
  },
  {
    id: "cap-club",
    label: "Club name",
    background: null,
    elements: [
      text("PURNIA", 0.5, 0.4, 0.24, {
        w: 0.88,
        weight: 700,
        spacing: 2,
        color: INK,
      }),
      text("RIDERS CLUB", 0.5, 0.68, 0.11, {
        w: 0.86,
        weight: 600,
        spacing: 4,
        color: BRAND,
      }),
    ],
  },
];

const CARRY_BAGS = [
  {
    id: "bag-boutique",
    label: "Boutique",
    background: null,
    elements: [
      text("Meera", 0.5, 0.36, 0.12, {
        w: 0.8,
        font: serif,
        italic: true,
        weight: 700,
        color: MAROON,
      }),
      text("BOUTIQUE", 0.5, 0.48, 0.045, {
        w: 0.8,
        weight: 600,
        spacing: 8,
        color: INK,
      }),
      line(0.5, 0.55, 0.16, MAROON, 0.004),
      text("Bhatta Bazar, Purnia", 0.5, 0.62, 0.035, { w: 0.8, color: GREY }),
    ],
  },
  {
    id: "bag-store",
    label: "Store logo",
    background: null,
    elements: [
      ellipse(0.5, 0.32, 0.34, undefined, BRAND),
      text("PF", 0.5, 0.32, 0.1, {
        w: 0.3,
        font: serif,
        weight: 700,
        color: WHITE,
      }),
      text("Purnia Fashion House", 0.5, 0.56, 0.05, {
        w: 0.9,
        weight: 700,
        color: INK,
      }),
      text("Wear the season", 0.5, 0.63, 0.035, {
        w: 0.8,
        font: serif,
        italic: true,
        color: GREY,
      }),
    ],
  },
];

const ENVELOPES = [
  {
    id: "envelope-school",
    label: "School letter",
    background: WHITE,
    elements: [
      ellipse(0.1, 0.24, 0.08, undefined, NAVY),
      text("K", 0.1, 0.24, 0.1, {
        w: 0.08,
        font: serif,
        weight: 700,
        color: WHITE,
      }),
      text("Kosi Valley Public School", 0.48, 0.2, 0.08, {
        w: 0.6,
        align: "left",
        font: serif,
        weight: 700,
        color: NAVY,
      }),
      text("Madhubani, Purnia, Bihar 854301", 0.48, 0.3, 0.05, {
        w: 0.6,
        align: "left",
        color: GREY,
      }),
      text("To,", 0.71, 0.56, 0.06, { w: 0.4, align: "left", color: GREY }),
      rect(0.5, 0.96, 1, 0.04, NAVY),
    ],
  },
  {
    id: "envelope-business",
    label: "Business",
    background: CREAM,
    elements: [
      rect(0.02, 0.5, 0.04, 1, MAROON),
      text("Kavya Jewellers", 0.42, 0.2, 0.1, {
        w: 0.6,
        align: "left",
        font: serif,
        weight: 700,
        color: MAROON,
      }),
      text("Gold · Silver · Diamond", 0.42, 0.32, 0.05, {
        w: 0.6,
        align: "left",
        color: GOLD,
      }),
      text("Line Bazar, Purnia  ·  +91 90000 12345", 0.42, 0.41, 0.045, {
        w: 0.6,
        align: "left",
        color: GREY,
      }),
    ],
  },
];

const HANG_TAGS = [
  {
    id: "tag-price",
    label: "Price tag",
    background: MAROON,
    elements: [
      ellipse(0.5, 0.1, 0.16, undefined, CREAM),
      text("Meera", 0.5, 0.32, 0.08, {
        w: 0.82,
        font: serif,
        italic: true,
        weight: 700,
        color: WHITE,
      }),
      text("BOUTIQUE", 0.5, 0.4, 0.032, {
        w: 0.82,
        spacing: 4,
        color: "#f1d9a8",
      }),
      line(0.5, 0.48, 0.3, "#f1d9a8", 0.003),
      text("MRP ₹1,499", 0.5, 0.66, 0.055, {
        w: 0.82,
        weight: 700,
        color: WHITE,
      }),
      text("Size  M", 0.5, 0.75, 0.04, { w: 0.82, color: "#f1d9a8" }),
    ],
  },
  {
    id: "tag-handmade",
    label: "Handmade",
    background: CREAM,
    elements: [
      ellipse(0.5, 0.1, 0.16, undefined, WHITE),
      text("Handmade", 0.5, 0.38, 0.07, {
        w: 0.82,
        font: serif,
        italic: true,
        weight: 700,
        color: INK,
      }),
      text("with love", 0.5, 0.46, 0.045, {
        w: 0.82,
        font: serif,
        italic: true,
        color: BRAND,
      }),
      line(0.5, 0.56, 0.2, BRAND, 0.004),
      text("Purnia Crafts", 0.5, 0.74, 0.04, {
        w: 0.82,
        weight: 700,
        color: GREY,
      }),
    ],
  },
];

const JAR_LABELS = [
  {
    id: "jar-pickle",
    label: "Pickle jar",
    background: SAND,
    elements: [
      ...frame(0.06, BRAND, 0.008),
      text("Maa's", 0.5, 0.24, 0.09, {
        w: 0.82,
        font: serif,
        italic: true,
        weight: 700,
        color: BRAND,
      }),
      text("MANGO PICKLE", 0.5, 0.4, 0.075, {
        w: 0.86,
        weight: 700,
        color: INK,
      }),
      line(0.5, 0.5, 0.3, BRAND, 0.006),
      text("Homemade · 500 g", 0.5, 0.6, 0.045, { w: 0.82, color: INK }),
      text("Best before 6 months", 0.5, 0.7, 0.038, { w: 0.82, color: GREY }),
    ],
  },
  {
    id: "jar-honey",
    label: "Honey jar",
    background: "#f6d77a",
    elements: [
      ellipse(0.5, 0.5, 0.74, undefined, WHITE),
      text("PURE", 0.5, 0.36, 0.045, {
        w: 0.6,
        weight: 700,
        spacing: 6,
        color: GOLD,
      }),
      text("Honey", 0.5, 0.48, 0.12, {
        w: 0.66,
        font: serif,
        weight: 700,
        color: INK,
      }),
      text("from Kosi farms", 0.5, 0.6, 0.04, {
        w: 0.6,
        font: serif,
        italic: true,
        color: GREY,
      }),
    ],
  },
];

const SLEEVES = [
  {
    id: "sleeve-brand",
    label: "Brand sleeve",
    background: INK,
    elements: [
      text("PURNIA FASHION HOUSE", 0.5, 0.42, 0.11, {
        w: 0.86,
        weight: 700,
        spacing: 2,
        color: WHITE,
      }),
      text("New season  ·  Handpicked for you", 0.5, 0.62, 0.06, {
        w: 0.8,
        color: GOLD,
      }),
    ],
  },
  {
    id: "sleeve-thanks",
    label: "Thank you",
    background: CREAM,
    elements: [
      ...frame(0.1, BRAND, 0.02),
      text("Thank you for your order!", 0.5, 0.44, 0.12, {
        w: 0.84,
        font: serif,
        italic: true,
        weight: 700,
        color: BRAND,
      }),
      text("Kavya Jewellers  ·  Purnia", 0.5, 0.64, 0.055, {
        w: 0.8,
        color: GREY,
      }),
    ],
  },
];

const MAILER_LIDS = [
  {
    id: "lid-logo",
    label: "Logo lid",
    background: WHITE,
    elements: [
      ellipse(0.5, 0.36, 0.22, undefined, BRAND),
      text("KJ", 0.5, 0.36, 0.12, {
        w: 0.2,
        font: serif,
        weight: 700,
        color: WHITE,
      }),
      text("Kavya Jewellers", 0.5, 0.64, 0.08, {
        w: 0.8,
        font: serif,
        weight: 700,
        color: INK,
      }),
      text("HANDCRAFTED IN PURNIA", 0.5, 0.74, 0.035, {
        w: 0.8,
        spacing: 4,
        color: GREY,
      }),
    ],
  },
  {
    id: "lid-hello",
    label: "Hello!",
    background: BRAND,
    elements: [
      text("Hello!", 0.5, 0.42, 0.2, {
        w: 0.8,
        font: serif,
        weight: 700,
        color: WHITE,
      }),
      text("Your order from Purnia Fashion House is inside", 0.5, 0.62, 0.04, {
        w: 0.86,
        color: SAND,
      }),
    ],
  },
];

const TAPES = [
  {
    id: "tape-brand",
    label: "Brand repeat",
    background: INK,
    elements: [
      text("Kavya Jewellers", 0.17, 0.5, 0.2, {
        w: 0.3,
        font: serif,
        weight: 700,
        color: GOLD,
      }),
      ellipse(0.335, 0.5, 0.01, undefined, GOLD),
      text("Kavya Jewellers", 0.5, 0.5, 0.2, {
        w: 0.3,
        font: serif,
        weight: 700,
        color: GOLD,
      }),
      ellipse(0.665, 0.5, 0.01, undefined, GOLD),
      text("Kavya Jewellers", 0.83, 0.5, 0.2, {
        w: 0.3,
        font: serif,
        weight: 700,
        color: GOLD,
      }),
    ],
  },
  {
    id: "tape-fragile",
    label: "Handle with care",
    background: "#f2c14e",
    elements: [
      text("HANDLE WITH CARE", 0.25, 0.5, 0.24, {
        w: 0.46,
        weight: 700,
        color: INK,
      }),
      rect(0.5, 0.5, 0.004, 0.6, INK),
      text("HANDLE WITH CARE", 0.75, 0.5, 0.24, {
        w: 0.46,
        weight: 700,
        color: INK,
      }),
    ],
  },
];

const PENS = [
  {
    id: "pen-name",
    label: "Your name",
    background: null,
    elements: [
      text("Rahul Kumar", 0.5, 0.5, 0.5, {
        w: 0.9,
        font: serif,
        italic: true,
        color: INK,
      }),
    ],
  },
  {
    id: "pen-brand",
    label: "Business name",
    background: null,
    elements: [
      text("KAVYA JEWELLERS", 0.5, 0.5, 0.45, {
        w: 0.94,
        weight: 700,
        spacing: 1,
        color: INK,
      }),
    ],
  },
];

const POLOS = [
  {
    id: "polo-crest",
    label: "School crest",
    background: null,
    elements: [
      ellipse(0.5, 0.36, 0.42, undefined, NAVY),
      text("KV", 0.5, 0.36, 0.16, {
        w: 0.36,
        font: serif,
        weight: 700,
        color: WHITE,
      }),
      text("Kosi Valley", 0.5, 0.68, 0.08, {
        w: 0.9,
        font: serif,
        weight: 700,
        color: NAVY,
      }),
      text("PUBLIC SCHOOL", 0.5, 0.78, 0.045, {
        w: 0.9,
        weight: 600,
        spacing: 3,
        color: NAVY,
      }),
    ],
  },
  {
    id: "polo-staff",
    label: "Staff",
    background: null,
    elements: [
      text("STAFF", 0.5, 0.4, 0.16, {
        w: 0.9,
        weight: 700,
        spacing: 4,
        color: INK,
      }),
      line(0.5, 0.53, 0.36, BRAND, 0.012),
      text("Purnia Fashion House", 0.5, 0.64, 0.055, { w: 0.9, color: GREY }),
    ],
  },
];

const PRODUCT_BOXES = [
  {
    id: "box-tea",
    label: "Tea box",
    background: FOREST,
    elements: [
      ...frame(0.05, GOLD, 0.005),
      text("Kosi Valley", 0.5, 0.24, 0.05, {
        w: 0.8,
        font: serif,
        italic: true,
        color: GOLD,
      }),
      text("ASSAM", 0.5, 0.4, 0.085, {
        w: 0.84,
        weight: 700,
        spacing: 4,
        color: WHITE,
      }),
      text("TEA", 0.5, 0.5, 0.085, {
        w: 0.84,
        weight: 700,
        spacing: 4,
        color: WHITE,
      }),
      line(0.5, 0.59, 0.3, GOLD, 0.003),
      text("Strong · Fresh · 250 g", 0.5, 0.67, 0.033, {
        w: 0.84,
        color: SAND,
      }),
    ],
  },
  {
    id: "box-gift",
    label: "Gift box",
    background: CREAM,
    elements: [
      ellipse(0.5, 0.34, 0.48, undefined, BRAND),
      text("K", 0.5, 0.34, 0.15, {
        w: 0.4,
        font: serif,
        weight: 700,
        color: WHITE,
      }),
      text("Kavya Jewellers", 0.5, 0.6, 0.055, {
        w: 0.86,
        font: serif,
        weight: 700,
        color: INK,
      }),
      text("A gift, handcrafted for you", 0.5, 0.68, 0.032, {
        w: 0.86,
        font: serif,
        italic: true,
        color: GREY,
      }),
    ],
  },
];

const TISSUE = [
  {
    id: "tissue-logo",
    label: "Logo repeat",
    background: SAND,
    elements: [0.14, 0.38, 0.62, 0.86].flatMap((y, row) =>
      [0.2, 0.5, 0.8].map((x, column) =>
        text("Kavya", x, y, 0.035, {
          w: 0.26,
          font: serif,
          italic: true,
          weight: 700,
          color: (row + column) % 2 ? GOLD : BRAND,
        }),
      ),
    ),
  },
  {
    id: "tissue-dots",
    label: "Confetti dots",
    background: WHITE,
    elements: [0.1, 0.3, 0.5, 0.7, 0.9].flatMap((y, row) =>
      [0.15, 0.5, 0.85].map((x, column) =>
        ellipse(
          x + (row % 2 ? 0.08 : -0.08),
          y,
          0.06,
          undefined,
          [BRAND, GOLD, TEAL][(row + column) % 3],
        ),
      ),
    ),
  },
];

const TOTES = [
  {
    id: "tote-reads",
    label: "Book club",
    background: null,
    elements: [
      text("Purnia", 0.5, 0.34, 0.08, {
        w: 0.8,
        font: serif,
        italic: true,
        color: BRAND,
      }),
      text("READS", 0.5, 0.48, 0.14, {
        w: 0.86,
        weight: 700,
        spacing: 4,
        color: INK,
      }),
      text("Book Club  ·  Est. 2024", 0.5, 0.61, 0.04, { w: 0.8, color: GREY }),
    ],
  },
  {
    id: "tote-plastic",
    label: "Say no to plastic",
    background: null,
    elements: [
      ellipse(0.5, 0.44, 0.62, undefined, TEAL),
      text("SAY NO", 0.5, 0.38, 0.075, { w: 0.56, weight: 700, color: WHITE }),
      text("TO PLASTIC", 0.5, 0.48, 0.065, {
        w: 0.58,
        weight: 700,
        color: WHITE,
      }),
      text("Purnia Green Club", 0.5, 0.84, 0.04, {
        w: 0.8,
        weight: 600,
        color: TEAL,
      }),
    ],
  },
];

const STAFF_ID = {
  id: "id-staff",
  label: "Staff ID",
  background: WHITE,
  elements: [
    rect(0.5, 0.17, 1.08, 0.38, TEAL),
    ellipse(0.5, 0.3, 0.44, undefined, WHITE),
    text("PHOTO", 0.5, 0.3, 0.03, { w: 0.4, spacing: 2, color: GREY }),
    text("Mrs. Sunita Devi", 0.5, 0.54, 0.05, {
      w: 0.92,
      font: serif,
      weight: 700,
      color: INK,
    }),
    text("Senior Teacher · Science", 0.5, 0.61, 0.033, {
      w: 0.92,
      color: TEAL,
    }),
    text("Staff ID  KVPS-0142", 0.5, 0.68, 0.03, { w: 0.92, color: GREY }),
    line(0.5, 0.78, 0.5, TEAL, 0.004),
    text("Kosi Valley Public School", 0.5, 0.84, 0.034, {
      w: 0.92,
      weight: 700,
      color: NAVY,
    }),
    text("Madhubani, Purnia", 0.5, 0.9, 0.03, { w: 0.92, color: GREY }),
  ],
};

const HANDMADE_STICKER = {
  id: "sticker-handmade",
  label: "Handmade",
  background: GOLD,
  elements: [
    ellipse(0.5, 0.5, 0.86, undefined, FOREST),
    text("HANDMADE", 0.5, 0.42, 0.09, {
      w: 0.7,
      weight: 700,
      spacing: 3,
      color: WHITE,
    }),
    text("in Purnia", 0.5, 0.56, 0.1, {
      w: 0.7,
      font: serif,
      italic: true,
      color: "#f1d9a8",
    }),
  ],
};

const EXAM_FOLDER = {
  id: "folder-exam",
  label: "Exam folder",
  background: NAVY,
  elements: [
    text("Kosi Valley Public School", 0.5, 0.2, 0.04, {
      w: 0.86,
      font: serif,
      weight: 700,
      color: WHITE,
    }),
    line(0.5, 0.26, 0.3, GOLD, 0.003),
    text("EXAMINATION", 0.5, 0.44, 0.05, {
      w: 0.86,
      weight: 700,
      spacing: 4,
      color: WHITE,
    }),
    text("FOLDER", 0.5, 0.51, 0.05, {
      w: 0.86,
      weight: 700,
      spacing: 4,
      color: GOLD,
    }),
    text("Name ____________________", 0.5, 0.74, 0.028, {
      w: 0.8,
      color: WHITE,
    }),
    text("Class ________   Roll ________", 0.5, 0.8, 0.028, {
      w: 0.8,
      color: WHITE,
    }),
  ],
};

const ADMIT_CARDS = [
  {
    id: "admit-exam",
    label: "Admit card",
    background: WHITE,
    elements: [
      rect(0.5, 0.1, 1.04, 0.2, NAVY),
      text("Kosi Valley Public School", 0.5, 0.1, 0.07, {
        w: 0.9,
        weight: 700,
        color: WHITE,
      }),
      text("ADMIT CARD", 0.5, 0.29, 0.07, {
        w: 0.8,
        weight: 700,
        spacing: 4,
        color: NAVY,
      }),
      text("Half-Yearly Examination 2026–27", 0.5, 0.37, 0.045, {
        w: 0.86,
        color: GREY,
      }),
      rect(0.81, 0.62, 0.2, 0.36, "#dfe4ea"),
      text("PHOTO", 0.81, 0.62, 0.04, { w: 0.18, spacing: 2, color: GREY }),
      text("Name:  Aarav Kumar", 0.37, 0.52, 0.05, {
        w: 0.6,
        align: "left",
        color: INK,
      }),
      text("Class:  VIII · Section B", 0.37, 0.61, 0.05, {
        w: 0.6,
        align: "left",
        color: INK,
      }),
      text("Roll No.:  21", 0.37, 0.7, 0.05, {
        w: 0.6,
        align: "left",
        weight: 700,
        color: INK,
      }),
      line(0.81, 0.86, 0.2, INK, 0.004),
      text("Principal", 0.81, 0.91, 0.035, { w: 0.2, color: GREY }),
    ],
  },
  {
    id: "admit-hall",
    label: "Hall ticket",
    background: CREAM,
    elements: [
      ...frame(0.05, MAROON, 0.008),
      text("Kosi Valley Public School", 0.5, 0.18, 0.07, {
        w: 0.86,
        font: serif,
        weight: 700,
        color: MAROON,
      }),
      text("HALL TICKET", 0.5, 0.3, 0.055, {
        w: 0.8,
        weight: 700,
        spacing: 4,
        color: INK,
      }),
      line(0.5, 0.37, 0.2, MAROON, 0.004),
      text("Roll No.", 0.5, 0.46, 0.045, { w: 0.6, color: GREY }),
      text("2026 / 0421", 0.5, 0.56, 0.1, { w: 0.8, weight: 700, color: INK }),
      text("Exam centre: Main Building, Room 4", 0.5, 0.7, 0.042, {
        w: 0.86,
        color: INK,
      }),
      text("Reporting time 9:00 am", 0.5, 0.79, 0.042, {
        w: 0.86,
        color: GREY,
      }),
    ],
  },
];

const FLYERS = [
  {
    id: "flyer-sale",
    label: "Sale flyer",
    background: BRAND,
    elements: [
      text("MEGA SALE", 0.5, 0.2, 0.09, { w: 0.88, weight: 700, color: WHITE }),
      text("Up to 50% off", 0.5, 0.31, 0.06, {
        w: 0.8,
        font: serif,
        italic: true,
        color: SAND,
      }),
      rect(0.5, 0.54, 0.8, 0.22, WHITE),
      text("15–17 January", 0.5, 0.5, 0.05, {
        w: 0.74,
        weight: 700,
        color: BRAND,
      }),
      text("10 am to 9 pm", 0.5, 0.58, 0.035, { w: 0.74, color: INK }),
      text("Purnia Fashion House", 0.5, 0.8, 0.04, {
        w: 0.86,
        weight: 700,
        color: WHITE,
      }),
      text("Bhatta Bazar, Purnia  ·  +91 90000 12345", 0.5, 0.86, 0.025, {
        w: 0.86,
        color: SAND,
      }),
    ],
  },
  {
    id: "flyer-admission",
    label: "Admissions",
    background: WHITE,
    elements: [
      rect(0.5, 0.16, 1.04, 0.32, NAVY),
      text("ADMISSIONS OPEN", 0.5, 0.12, 0.05, {
        w: 0.9,
        weight: 700,
        spacing: 2,
        color: WHITE,
      }),
      text("2026–27", 0.5, 0.21, 0.05, {
        w: 0.6,
        weight: 700,
        color: "#f2c14e",
      }),
      text("Kosi Valley Public School", 0.5, 0.4, 0.04, {
        w: 0.9,
        font: serif,
        weight: 700,
        color: NAVY,
      }),
      text("Nursery to Class X", 0.5, 0.47, 0.035, { w: 0.8, color: GREY }),
      text("•  Smart classrooms", 0.5, 0.58, 0.035, {
        w: 0.6,
        align: "left",
        color: INK,
      }),
      text("•  School bus service", 0.5, 0.65, 0.035, {
        w: 0.6,
        align: "left",
        color: INK,
      }),
      text("•  Sports and music", 0.5, 0.72, 0.035, {
        w: 0.6,
        align: "left",
        color: INK,
      }),
      rect(0.5, 0.93, 1.04, 0.16, "#f2c14e"),
      text("Call +91 90000 12345", 0.5, 0.92, 0.04, {
        w: 0.86,
        weight: 700,
        color: NAVY,
      }),
    ],
  },
];

/** Which designs each print template offers. */
const LIBRARY = {
  "visiting-cards": VISITING_CARDS,
  invitations: INVITATIONS,
  "admit-card": ADMIT_CARDS,
  "marketing-materials": FLYERS,
  banners: BANNERS,
  "a5-cover": COVERS,
  stationery: COVERS,
  folder: [EXAM_FOLDER, BUSINESS_FOLDER, COVERS[0]],
  certificate: CERTIFICATES,
  "a4-document": DOCUMENTS,
  "bill-book": [...BILL_BOOKS, CHALLAN],
  "receipt-book": RECEIPTS,
  notepad: NOTEPADS,
  "address-label": ADDRESS_LABELS,
  "custom-print": DOCUMENTS,
  "wall-art": WALL_ART,
  "clothing-merchandise": TSHIRTS,
  "photo-gifts": MUGS,
  "id-card": [...ID_CARDS, STAFF_ID, EMPLOYEE_ID],
  "round-sticker": [...STICKERS, HANDMADE_STICKER],
  "apron-bib": APRONS,
  "bottle-wrap": BOTTLES,
  "calendar-page": CALENDARS,
  "cap-front": CAPS,
  "carry-bag": CARRY_BAGS,
  "envelope-dl": ENVELOPES,
  "hang-tag": HANG_TAGS,
  "jar-label": JAR_LABELS,
  "labels-packaging": SLEEVES,
  "mailer-lid": MAILER_LIDS,
  "packing-tape": TAPES,
  "pen-imprint": PENS,
  "polo-chest": POLOS,
  "product-box": PRODUCT_BOXES,
  "tissue-paper": TISSUE,
  "tote-print": TOTES,
};

export const designsForTemplate = (template) => LIBRARY[template?.id] || [];

/**
 * Turns a design into the layers and background of one side of the canvas,
 * in millimetres (layer x/y are centres, measured on the full canvas
 * including the bleed).
 */
export function designToSide(design, template) {
  const { width: trimW, height: trimH } = template.trim;
  const bleed = template.bleed;
  const safe = getSafeRect(template);
  const layers = design.elements.map((element) => {
    const x = bleed + element.x * trimW;
    const y = bleed + element.y * trimH;
    if (element.type === "text") {
      const layer = createTextLayer({
        template,
        text: element.content,
        name: element.content.slice(0, 24),
      });
      Object.assign(layer, {
        x,
        y,
        width: (element.w ?? 0.8) * trimW,
        fontSize: element.size * trimH,
        fontFamily: element.font || sans,
        fontWeight: element.weight || 400,
        italic: Boolean(element.italic),
        align: element.align || "center",
        // spacing is in steps of 0.04em (the studio stores letter spacing in em).
        letterSpacing: (element.spacing || 0) * SPACING_EM,
        lineHeight: element.lineHeight || layer.lineHeight,
        color: element.color || INK,
      });
      // Keep the text box inside the dashed line. The words fit, but a box
      // wider than the safe area would still raise a "too close to the edge"
      // warning on a design the customer has not touched yet.
      const left = Math.max(layer.x - layer.width / 2, safe.x);
      const right = Math.min(layer.x + layer.width / 2, safe.x + safe.width);
      layer.x = (left + right) / 2;
      layer.width = right - left;
      layer.height = measureTextLayerHeight(layer);
      return layer;
    }
    const layer = createShapeLayer({
      template,
      kind: element.kind,
      name: element.kind === "ellipse" ? "Circle" : "Shape",
    });
    Object.assign(layer, {
      x,
      y,
      width: element.w * trimW,
      height:
        element.kind === "ellipse" && element.h === undefined
          ? element.w * trimW
          : element.h * trimH,
      fill: element.fill,
      stroke: element.stroke || layer.stroke,
      strokeWidth: element.strokeWidth || 0,
      cornerRadius: element.radius || 0,
    });
    // Bands drawn edge to edge run a little past the trim on purpose (into
    // the bleed), but never past the canvas itself.
    if (element.kind !== "ellipse") {
      const canvasW = trimW + bleed * 2;
      const canvasH = trimH + bleed * 2;
      const left = Math.max(layer.x - layer.width / 2, 0);
      const right = Math.min(layer.x + layer.width / 2, canvasW);
      const top = Math.max(layer.y - layer.height / 2, 0);
      const bottom = Math.min(layer.y + layer.height / 2, canvasH);
      Object.assign(layer, {
        x: (left + right) / 2,
        y: (top + bottom) / 2,
        width: right - left,
        height: bottom - top,
      });
    }
    return layer;
  });
  const background = design.background
    ? { type: "color", value: design.background }
    : null;
  return { layers, background };
}
