// The primary nav is deliberately just the top-level destinations. Cart lives in
// the top-right actions (so it isn't duplicated here), and the Institutions
// catalog is reachable via the category shortcuts row.
export const navigationLinks = [
  { to: "/", label: "Home" },
  { to: "/products", label: "Products" },
  { to: "/customize", label: "Customize" },
];
import { BUSINESS } from "./config/business.js";


export const utilityLinks = [
  { label: "Help Center", detail: "Mon-Sat support" },
  { label: "Bulk Orders", detail: "Custom quotes" },
  { label: "Saved Designs", detail: "Resume anytime" },
];

const optimizeImage = (src, width = 1400, height) =>
  `${src}?auto=compress&cs=tinysrgb&w=${width}${height ? `&h=${height}&fit=crop` : ""}`;

const createImageSet = (src) => [
  optimizeImage(src, 1400, 1120),
  optimizeImage(src, 1200, 900),
  optimizeImage(src, 1200, 960),
];

const stockImages = {
  hero: "https://images.pexels.com/photos/36412293/pexels-photo-36412293.jpeg",
  businessCards: "https://images.pexels.com/photos/8947634/pexels-photo-8947634.jpeg",
  flyers: "https://images.pexels.com/photos/17976191/pexels-photo-17976191.jpeg",
  packaging: "https://images.pexels.com/photos/8015700/pexels-photo-8015700.jpeg",
  tshirt: "https://images.pexels.com/photos/12025472/pexels-photo-12025472.jpeg",
  mug: "https://images.pexels.com/photos/3747162/pexels-photo-3747162.jpeg",
  invitations: "https://images.pexels.com/photos/28931796/pexels-photo-28931796.jpeg",
  notebook: "https://images.pexels.com/photos/6373455/pexels-photo-6373455.jpeg",
  banner: "https://images.pexels.com/photos/12883028/pexels-photo-12883028.jpeg",
};

export const homepageBanner = {
  src: optimizeImage(stockImages.hero, 1800, 1100),
  alt: "Print shop worker reviewing large-format prints at a professional printing press",
};

/**
 * Cinematic hero media — drop-in slots.
 *
 * The hero ships with an on-brand animated CSS backdrop and needs none of these.
 * Each is an optional upgrade you can add later without touching component code:
 *
 *  - videoSrc:   a looping hero clip. Put the file at `public/videos/hero.mp4`
 *                and set `videoSrc: "/videos/hero.mp4"`. The <video> layer then
 *                mounts above the animated backdrop (muted, looped, playsInline)
 *                and is suppressed on mobile / reduced-motion, falling back to the
 *                poster below.
 *  - poster:     a still shown before/instead of the video (defaults to the hero
 *                banner image).
 *  - dividerSrc: a transparent PNG (e.g. an AI 3D shape) for the section divider.
 *                Leave empty to use the built-in on-brand SVG divider.
 */
export const heroMedia = {
  videoSrc: "/videos/hero.mp4",
  poster: optimizeImage(stockImages.hero, 1800, 1100),
  // Phones get a still instead of the video; a smaller crop keeps it light.
  posterSmall: optimizeImage(stockImages.hero, 800, 900),
  dividerSrc: "",
};

// The homepage category grid: six tiles, 3 × 2, named as in the menu, the highest-value
// categories first (wedding cards, then schools). Banners has one product,
// so it's reached from the menu and the occasion row instead of a tile.
export const categories = [
  {
    id: "invitations",
    title: "Invitations",
    titleHi: "शादी कार्ड",
    description: "Wedding and event invitations in every style, printed with your names and wording.",
    image: optimizeImage(stockImages.invitations, 900, 700),
    searchCategory: "Invitations",
  },
  {
    id: "institutions",
    title: "Institutions",
    titleHi: "स्कूल और कॉलेज",
    description: "ID cards, registers, diaries, certificates and exam supplies.",
    image: "/images/catalog/student-id-cards.jpg",
    to: "/institutions",
  },
  {
    id: "cards",
    title: "Visiting Cards",
    titleHi: "विज़िटिंग कार्ड",
    description: "Matte, foil, kraft and soft-touch business cards.",
    image: optimizeImage(stockImages.businessCards, 900, 700),
    searchCategory: "Visiting Cards",
  },
  {
    id: "packaging",
    title: "Packaging",
    titleHi: "लेबल और पैकेजिंग",
    description: "Boxes, sleeves, labels, tags and carry bags.",
    image: optimizeImage(stockImages.packaging, 900, 700),
    searchCategory: "Labels & Packaging",
  },
  {
    id: "merch",
    title: "Merchandise",
    titleHi: "टी-शर्ट और गिफ्ट",
    description: "T-shirts, caps, bottles and branded gifts.",
    image: optimizeImage(stockImages.tshirt, 900, 700),
    searchCategory: "Clothing & Merchandise",
  },
  {
    id: "photo-gifts",
    title: "Photo Gifts",
    titleHi: "फोटो गिफ्ट",
    description: "Personalised mugs, frames and keepsakes.",
    image: optimizeImage(stockImages.mug, 900, 700),
    searchCategory: "Photo Gifts",
  },
];

// "Shop by occasion" on the homepage. An occasion with `categories` opens its
// own listing (/products?occasion=…) of everything an occasion needs, across
// categories, instead of one loosely related category.
export const occasions = [
  { id: "wedding", title: "Wedding", titleHi: "शादी", to: "/products?category=Invitations" },
  { id: "school", title: "School & College", titleHi: "स्कूल", to: "/institutions" },
  {
    id: "shop-opening",
    title: "New Shop Opening",
    titleHi: "दुकान उद्घाटन",
    to: "/products?occasion=shop-opening",
    categories: ["Banners", "Visiting Cards", "Business Stationery", "Labels & Packaging"],
    description: "Banners, visiting cards, bill books, carry bags, stickers and packaging for opening day.",
  },
  {
    id: "festivals",
    title: "Diwali & Festivals",
    titleHi: "दिवाली और त्योहार",
    to: "/products?occasion=festivals",
    categories: ["Photo Gifts", "Labels & Packaging", "Clothing & Merchandise"],
    description: "Photo gifts, gift boxes, stickers and branded gifts for the festive season.",
  },
  {
    id: "corporate",
    title: "Corporate",
    titleHi: "कॉर्पोरेट",
    to: "/products?occasion=corporate",
    categories: ["Visiting Cards", "Business Stationery", "Clothing & Merchandise", "Labels & Packaging"],
    description: "Visiting cards, letterheads, staff T-shirts, caps, bottles, pens and branded packaging.",
  },
];

/** The occasion an `?occasion=` link names, if it has its own listing. */
export const occasionListing = (id) => occasions.find((entry) => entry.id === id && entry.categories) || null;

// The one list of shop categories, with the names customers see. `category`
// is the value products are saved with (admin-app/src/lib/catalogCategories.js);
// `label` is what the header, footer and products page call it, so the same
// category never shows up under two names.
export const categoryMenu = [
  {
    // One name per category everywhere (menu, filters, cart, product pages).
    // "Visiting Cards" is what customers in India call them.
    label: "Visiting Cards",
    category: "Visiting Cards",
    description: "Premium business cards with matte, foil, and soft-touch finishes.",
  },
  {
    label: "Business Stationery",
    category: "Business Stationery",
    description: "Bill books, letterheads, envelopes, folders and ID cards with your business name on them.",
  },
  {
    label: "Banners",
    category: "Banners",
    description: "Large-format storefront and event banners designed for high visibility.",
  },
  {
    label: "Packaging",
    category: "Labels & Packaging",
    description: "Boxes, sleeves, labels, and inserts for modern product presentation.",
  },
  {
    label: "Merchandise",
    category: "Clothing & Merchandise",
    description: "T-shirts and branded gifts with print-ready customization.",
  },
  {
    label: "Photo Gifts",
    category: "Photo Gifts",
    description: "Personalized mugs and keepsakes for gifting, events, and office branding.",
  },
  {
    label: "Invitations",
    category: "Invitations",
    description: "Elegant event invitations with layered cards and envelopes.",
  },
  {
    label: "Institutions",
    category: "Institutional Supplies",
    description: "Answer booklets, registers, and exam supplies for schools and colleges.",
  },
];

// Categories that live under a header category rather than in the header bar
// themselves: Wedding Cards are invitations. Their pages still work by URL.
export const subCategories = [
  {
    label: "Wedding Cards",
    category: "Wedding Cards",
    parent: "Invitations",
    description: "Wedding invitation designs in every style, printed in your colours and wording.",
  },
  {
    // Registers and notebooks are filed under Institutions, so the products
    // page no longer shows a "Stationery" filter the menu doesn't have.
    label: "Stationery",
    category: "Stationery",
    parent: "Institutional Supplies",
    description: "Registers, notebooks and office stationery.",
  },
];

const allCategoryEntries = () => [...categoryMenu, ...subCategories];

/** The customer-facing name of a saved product category ("Labels & Packaging" → "Packaging"). */
export const categoryLabel = (category) =>
  allCategoryEntries().find((item) => item.category === category)?.label || category;

/** The menu entry for a saved product category, or null. */
export const categoryInfo = (category) => allCategoryEntries().find((item) => item.category === category) || null;

/** The header category a category sits under ("Wedding Cards" → "Invitations"); itself if top-level. */
export const parentCategory = (category) =>
  subCategories.find((item) => item.category === category)?.parent || category;

/** A category and the ones under it ("Invitations" → ["Invitations", "Wedding Cards"]). */
export const categoryFamily = (category) => [
  category,
  ...subCategories.filter((item) => item.parent === category).map((item) => item.category),
];

export const products = [
  {
    id: "classic-card",
    name: "Classic Visiting Card",
    price: 18,
    category: "Visiting Cards",
    description: "350 gsm premium stock with crisp business branding and optional rounded corners.",
    images: createImageSet(stockImages.businessCards),
    badge: "Best Seller",
    leadTime: "Ready in 3-5 days",
    materials: ["Matte", "Soft Touch", "Rounded Corners"],
    minimum: "MOQ 100",
    audience: "Small business essentials",
  },
  {
    id: "mailer-box",
    name: "Mailer Box Sleeve",
    price: 66,
    category: "Labels & Packaging",
    description: "Short-run branded sleeve for ecommerce packaging and launch kits.",
    images: createImageSet(stockImages.packaging),
    badge: "Premium Finish",
    leadTime: "Ready in 5-7 days",
    materials: ["Sleeves", "Labels", "Short-run packaging"],
    minimum: "MOQ 50",
    audience: "Ecommerce launches",
  },
  {
    id: "logo-tee",
    name: "Logo T-Shirt",
    price: 14,
    category: "Clothing & Merchandise",
    description: "Soft cotton tee with front chest print and back graphic support.",
    images: createImageSet(stockImages.tshirt),
    badge: "Team Pick",
    leadTime: "Ready in 5-7 days",
    materials: ["Cotton", "Front print", "Back print"],
    minimum: "MOQ 10",
    audience: "Staff uniforms and events",
  },
  {
    id: "photo-mug",
    name: "Custom Photo Mug",
    price: 9,
    category: "Photo Gifts",
    description: "Ceramic mug for event gifts, office branding, or personalized keepsakes.",
    images: createImageSet(stockImages.mug),
    badge: "Gift Ready",
    leadTime: "Ready in 3-4 days",
    materials: ["Ceramic", "Full-wrap print", "11 oz"],
    minimum: "MOQ 6",
    audience: "Corporate gifting",
  },
  {
    id: "wedding-suite",
    name: "Wedding Invitation Suite",
    price: 92,
    category: "Invitations",
    description: "Invitation, RSVP, and detail card bundle with layered premium stocks.",
    images: createImageSet(stockImages.invitations),
    badge: "Event Collection",
    leadTime: "Ready in 6-8 days",
    materials: ["Layered cards", "Envelope add-ons", "Foil options"],
    minimum: "MOQ 50",
    audience: "Weddings and celebrations",
  },
  {
    id: "storefront-banner",
    name: "Storefront Banner",
    price: 79,
    category: "Banners",
    description: "Weather-ready vinyl banner for launches, sales, and storefront promotions.",
    images: createImageSet(stockImages.banner),
    badge: "Large Format",
    leadTime: "Ready in 4-6 days",
    materials: ["Vinyl", "Eyelets", "Outdoor-safe"],
    minimum: "MOQ 1",
    audience: "Storefront campaigns",
  },
  // Institutional Supplies — for schools, universities & colleges. Placeholder
  // pricing/imagery; refine in the admin panel. Bulk/custom runs route through
  // the "Request a bulk quote" flow on the Institutions page.
  {
    id: "question-papers",
    name: "Question Papers",
    price: 8,
    category: "Institutional Supplies",
    description: "Confidential exam question paper printing with secure handling for schools, colleges, and universities.",
    images: createImageSet(stockImages.flyers),
    badge: "Exam Season",
    leadTime: "Ready in 3-5 days",
    materials: ["70-80 gsm", "Sealed handling", "Bulk runs"],
    minimum: "MOQ 500",
    audience: "Schools, colleges & universities",
    options: [
      { label: "Paper type", values: ["70 gsm", "80 gsm", "90 gsm"] },
      { label: "Size", values: ["A4", "A3", "Legal"] },
    ],
  },
  {
    id: "attendance-register",
    name: "Attendance Register",
    price: 140,
    category: "Institutional Supplies",
    description: "Durable hardbound attendance registers for classrooms, departments, and staff rooms.",
    images: createImageSet(stockImages.notebook),
    badge: "Hardbound",
    leadTime: "Ready in 4-6 days",
    materials: ["Hardbound", "Ruled pages", "Long-life stock"],
    minimum: "MOQ 10",
    audience: "Schools, colleges & universities",
  },
  {
    id: "general-register",
    name: "General Register",
    price: 320,
    category: "Institutional Supplies",
    description: "Institutional General Register (admission & withdrawal) with archival-grade paper and custom ruling.",
    images: createImageSet(stockImages.notebook),
    badge: "Archival",
    leadTime: "Ready in 5-7 days",
    materials: ["Archival paper", "Custom ruling", "Hardbound"],
    minimum: "MOQ 5",
    audience: "Schools, colleges & universities",
  },
  {
    id: "service-book",
    name: "Service Book",
    price: 60,
    category: "Institutional Supplies",
    description: "Employee service record books for staff HR records, printed to institutional format.",
    images: createImageSet(stockImages.notebook),
    leadTime: "Ready in 4-6 days",
    materials: ["Standard format", "Ruled", "Bound"],
    minimum: "MOQ 10",
    audience: "Schools, colleges & universities",
  },
  {
    id: "answer-booklet",
    name: "Answer Booklet",
    price: 6,
    category: "Institutional Supplies",
    description: "Ruled examination answer booklets with cover page fields and optional serial numbering.",
    images: createImageSet(stockImages.flyers),
    badge: "Exam Season",
    leadTime: "Ready in 3-5 days",
    materials: ["Ruled pages", "Cover fields", "Optional numbering"],
    minimum: "MOQ 500",
    audience: "Schools, colleges & universities",
    options: [
      { label: "Paper type", values: ["70 gsm", "80 gsm"] },
      { label: "Size", values: ["A4", "Legal"] },
      { label: "Pages", values: ["8", "16", "24", "32"] },
    ],
  },
];

// Plain facts customers can hold us to, in place of slogans.
export const trustHighlights = [
  { title: "Free design help", detail: "No file? WhatsApp us your text and photo and we design it." },
  { title: "Proof before printing", detail: "Wedding cards get a free WhatsApp proof; every file is checked." },
  { title: "Cash on delivery", detail: "Or pay by UPI, card or netbanking." },
  { title: "Free pickup in Purnia", detail: `Collect from our shop in ${BUSINESS.addressShort}.` },
];

export const businessEssentials = [
  {
    id: "starter-kit",
    title: "Business starter kit",
    description: "Visiting cards, packaging, and branded merchandise for a polished launch.",
    ctaLabel: "Build your kit",
    ctaTo: "/products?category=Visiting%20Cards",
  },
  {
    id: "retail-promo",
    title: "Retail promotion set",
    description: "Banners and packaging sleeves built for storefront promotions and seasonal sales.",
    ctaLabel: "Shop promotion print",
    ctaTo: "/products?category=Banners",
  },
];

/**
 * Alternating "chess" feature rows on the homepage. Each row has an optional
 * per-row `videoSrc` drop-in slot (same mechanism as `heroMedia`): set it to a
 * file under `public/videos/` to swap the still image for a looping clip. Copy
 * reuses the store's existing value props (studio, bulk/institutional, finishes).
 */
export const homeFeatures = [
  {
    id: "studio",
    eyebrow: "Design studio",
    title: "Design it your way, in minutes.",
    description:
      "Start from an industry template, upload your own artwork, or hand it to our team — a cleaner customization flow that gets you print-ready fast.",
    cta: { label: "Open the studio", to: "/customize" },
    image: optimizeImage(stockImages.businessCards, 1200, 900),
    imageAlt: "Designing a premium business card layout in the studio",
    videoSrc: "",
    poster: optimizeImage(stockImages.businessCards, 1200, 900),
  },
  {
    id: "institutional",
    eyebrow: "For teams & institutions",
    title: "Built for big runs and bulk orders.",
    description:
      "From short runs to campaign volumes — plus registers, papers, and record books for schools, colleges, and universities, printed to institutional formats.",
    cta: { label: "Explore institutional supplies", to: "/institutions" },
    image: optimizeImage(stockImages.notebook, 1200, 900),
    imageAlt: "Stack of hardbound institutional registers and record books",
    videoSrc: "",
    poster: optimizeImage(stockImages.notebook, 1200, 900),
  },
  {
    id: "finishes",
    eyebrow: "Premium finishes",
    title: "Finishes that feel launch-ready.",
    description:
      "Matte, soft-touch, foil, and packaging built for shelf and hand — premium print execution with consistent color and zero surprises on reorder.",
    cta: { label: "Browse the catalog", to: "/products" },
    image: optimizeImage(stockImages.packaging, 1200, 900),
    imageAlt: "Premium branded packaging with foil and soft-touch finishes",
    videoSrc: "",
    poster: optimizeImage(stockImages.packaging, 1200, 900),
  },
];

export const inspirationLinks = [
  {
    id: "industry-templates",
    title: "Templates by industry",
    description: "Beauty, food, retail, studio, and event-ready layout ideas for faster customization.",
    to: "/customize",
  },
  {
    id: "logo-and-branding",
    title: "Branding help",
    description: "Logo-friendly products and coordinated print pieces to create a consistent visual identity.",
    to: "/customize",
  },
  {
    id: "bulk-orders",
    title: "Bulk order guidance",
    description: "Plan larger print runs with grouped products, quantities, and delivery expectations.",
    to: "/cart",
  },
];

