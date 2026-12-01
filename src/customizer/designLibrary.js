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

const DOCUMENTS = [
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

/** Which designs each print template offers. */
const LIBRARY = {
  "visiting-cards": VISITING_CARDS,
  invitations: INVITATIONS,
  "admit-card": VISITING_CARDS.slice(0, 2),
  banners: BANNERS,
  "a5-cover": COVERS,
  stationery: COVERS,
  folder: COVERS.slice(0, 1),
  certificate: CERTIFICATES,
  "a4-document": DOCUMENTS,
  "custom-print": DOCUMENTS,
  "wall-art": WALL_ART,
  "clothing-merchandise": TSHIRTS,
  "photo-gifts": MUGS,
  "id-card": ID_CARDS,
  "round-sticker": STICKERS,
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
