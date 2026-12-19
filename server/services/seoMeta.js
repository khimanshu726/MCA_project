import { BUSINESS } from "../../src/config/business.js";
import {
  INSTITUTIONS_SEO,
  categoryPath,
  categorySeo,
  isInCategory,
  productSeo,
  searchableCategories,
} from "../../src/config/seo.js";
import { WEDDING_CATEGORIES, weddingCardsPage } from "../../src/config/weddingCardsPage.js";
import { categoryLabel } from "../../src/data.js";
import { formatLeadTime } from "../../src/utils/leadTime.js";
import { productPath } from "../../src/utils/productPath.js";

/**
 * Server-side SEO metadata per route, mirroring src/components/Seo.jsx so a
 * crawler that doesn't run JavaScript (Google's first pass, and every social
 * link-preview bot) still gets the real title, description, canonical, Open
 * Graph, and structured data in the raw HTML. Canonical host is the apex
 * (BUSINESS.url) — see the redirect-loop fix.
 */
const SITE_URL = BUSINESS.url;
const SITE_NAME = BUSINESS.name;
const DEFAULT_DESCRIPTION =
  "Elite Impressions is a premium print shop for custom business cards, banners, packaging, invitations, and institutional supplies — easy to customize, fast to reorder.";
const DEFAULT_IMAGE =
  "https://images.pexels.com/photos/36412293/pexels-photo-36412293.jpeg?auto=compress&cs=tinysrgb&w=1200&h=630&fit=crop";

const localBusinessJsonLd = {
  "@context": "https://schema.org",
  "@type": "Store",
  name: SITE_NAME,
  legalName: BUSINESS.legalName,
  alternateName: BUSINESS.legalName,
  description:
    "Printing press in Purnia, Bihar for custom business cards, banners, invitations, wedding cards, packaging, merchandise, photo gifts, and institutional supplies. Pan-India shipping, local delivery, and store pickup.",
  url: SITE_URL,
  logo: `${SITE_URL}/favicon.svg`,
  image: DEFAULT_IMAGE,
  email: BUSINESS.email,
  telephone: BUSINESS.phone,
  priceRange: "₹₹",
  address: {
    "@type": "PostalAddress",
    streetAddress: BUSINESS.address.street,
    addressLocality: BUSINESS.address.locality,
    addressRegion: BUSINESS.address.region,
    postalCode: BUSINESS.address.postalCode,
    addressCountry: BUSINESS.address.country,
  },
  areaServed: BUSINESS.areaServed,
  openingHoursSpecification: [
    { "@type": "OpeningHoursSpecification", dayOfWeek: BUSINESS.openingDays, opens: BUSINESS.opens, closes: BUSINESS.closes },
  ],
  sameAs: [BUSINESS.instagram, BUSINESS.googleMapsUrl].filter(Boolean),
};

const productJsonLd = (product) => ({
  "@context": "https://schema.org",
  "@type": "Product",
  name: product.name,
  description: product.description,
  image: product.images,
  category: product.category,
  sku: product.sku || product.id,
  brand: { "@type": "Brand", name: SITE_NAME },
  offers: {
    "@type": "Offer",
    priceCurrency: "INR",
    price: product.price,
    url: `${SITE_URL}${productPath(product)}`,
    availability:
      Number(product.stock) >= (product.minimumOrderQty || 1)
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
  },
});

const withBrand = (title) => (title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} | Premium Print Shop`);

// The shop's information pages (src/pages/info), for crawlers and link previews.
const INFO_PAGES = {
  "/about": {
    title: "About Us",
    description:
      "Elite Impressions is the online shop of Bihar Press, a printing press in Purnia, Bihar: business cards, wedding invitations, banners, packaging, merchandise, photo gifts and school supplies.",
  },
  "/contact": {
    title: "Contact Us",
    description:
      "Contact Elite Impressions (Bihar Press, Purnia): WhatsApp, phone, email and shop address for print orders, bulk quotes and rush printing.",
  },
  "/faq": {
    title: "Frequently Asked Questions",
    description:
      "Answers about ordering print from Elite Impressions: customization, uploads, lead times, bulk orders, delivery and contact.",
  },
  "/privacy": {
    title: "Privacy Policy",
    description: "How Elite Impressions collects, uses and protects your details, uploaded artwork and photos.",
  },
  "/terms": {
    title: "Terms of Service",
    description:
      "Terms for ordering custom print from Elite Impressions: orders, your artwork, payment, cancellations and returns.",
  },
  "/shipping": {
    title: "Shipping and Pickup",
    description:
      "Delivery charges, delivery times across Purnia, Bihar and India, and free pickup from Elite Impressions in Madhubani, Purnia.",
  },
  "/refunds": {
    title: "Refunds and Cancellations",
    description:
      "Elite Impressions cancellation and refund policy: cancelling before printing, reprints for damaged or misprinted items, and refund times.",
  },
};

const productLink = (product) => ({ href: productPath(product), label: product.name });

const PAGE_LINKS = [
  { href: weddingCardsPage.path, label: weddingCardsPage.title },
  { href: "/institutions", label: "School and college printing" },
  { href: "/products", label: "Shop all products" },
  { href: "/about", label: "About us" },
  { href: "/shipping", label: "Shipping and pickup" },
  { href: "/faq", label: "Questions and answers" },
  { href: "/contact", label: "Contact us" },
];

// What every page ends with: the categories, the main pages and the shop's
// address, the same links the header and footer show once the app runs.
const siteSections = () => [
  {
    heading: "What we print",
    links: searchableCategories.map((name) => ({ href: categoryPath(name), label: categorySeo(name).title })),
  },
  {
    heading: `Visit ${BUSINESS.legalName} in ${BUSINESS.address.locality}`,
    paragraphs: [
      `${BUSINESS.addressDisplay}. Open ${BUSINESS.hoursDisplay}. Call or WhatsApp ${BUSINESS.phoneDisplay}.`,
    ],
    links: PAGE_LINKS,
  },
];

/** The page's own text and links, in the same words the app shows. */
const pageSections = (pathname, { category, product, collection, catalog }) => {
  if (product) {
    const minimum = Number(product.minimumOrderQty) || 0;
    const facts = [
      minimum > 1 ? `Minimum order: ${minimum}` : "",
      product.leadTime ? formatLeadTime(product.leadTime) : "",
      ...(product.materials || []),
    ].filter(Boolean);
    const related = catalog
      .filter((item) => item.id !== product.id)
      .filter((item) =>
        product.collectionId ? item.collectionId === product.collectionId : item.category === product.category,
      )
      .slice(0, 8);
    return [
      {
        heading: "Size, finishes and options",
        items: facts,
        paragraphs: [
          `Printed by ${BUSINESS.legalName} in ${BUSINESS.addressShort}, Bihar. Pick it up free from our shop or have it delivered anywhere in India.`,
        ],
      },
      ...(product.category
        ? [
            {
              heading: `More in ${categoryLabel(product.category)}`,
              links: [
                ...related.map(productLink),
                { href: categoryPath(product.category), label: `All ${categoryLabel(product.category)}` },
              ],
            },
          ]
        : []),
    ];
  }

  if (collection) {
    return [{ heading: "Designs", links: catalog.filter((item) => item.collectionId === collection.id).map(productLink) }];
  }

  if (pathname === weddingCardsPage.path) {
    return [
      {
        heading: "Wedding card designs",
        links: catalog.filter((item) => WEDDING_CATEGORIES.includes(item.category)).map(productLink),
      },
      { heading: "How to order", items: weddingCardsPage.steps.map((step) => `${step.title}: ${step.text}`) },
      ...weddingCardsPage.questions.map(({ q, a }) => ({ heading: q, paragraphs: [a] })),
    ];
  }

  if (pathname === "/products") {
    const listed = category && category !== "All" ? catalog.filter((item) => isInCategory(item, category)) : catalog;
    return [{ heading: "Products", links: listed.map(productLink) }];
  }

  if (pathname === "/institutions") {
    return [
      {
        heading: "Institutional supplies",
        links: catalog.filter((item) => item.category === "Institutional Supplies").map(productLink),
      },
    ];
  }

  return [];
};

/**
 * Resolve metadata for a path. `category` is the ?category= value (products
 * page); `product` is the resolved product doc for /products/:id (or null);
 * `catalog` is the light product list (seoCatalog.js) the page's links come from.
 */
export function resolveRouteMeta(pathname, category, product, collection = null, catalog = []) {
  const meta = resolveHeadMeta(pathname, category, product, collection);
  const sections = pageSections(pathname, { category, product, collection, catalog });
  return { ...meta, sections: [...sections, ...siteSections()].filter((s) => s.links?.length || s.items?.length || s.paragraphs?.length) };
}

function resolveHeadMeta(pathname, category, product, collection) {
  const base = { image: DEFAULT_IMAGE, type: "website", jsonLd: [] };

  if (pathname === weddingCardsPage.path) {
    return {
      ...base,
      title: withBrand(weddingCardsPage.title),
      heading: weddingCardsPage.heading,
      description: weddingCardsPage.description,
      intro: weddingCardsPage.intro,
      canonical: `${SITE_URL}${weddingCardsPage.path}`,
    };
  }

  // Collection page (e.g. every wedding card design in one place)
  if (/^\/collections\/[^/]+$/.test(pathname) && collection) {
    return {
      ...base,
      title: withBrand(collection.name),
      description:
        collection.description ||
        `Browse every ${collection.name} design at Elite Impressions — order online with pan-India shipping.`,
      canonical: `${SITE_URL}/collections/${collection.slug}`,
      image: collection.coverImage || DEFAULT_IMAGE,
    };
  }

  // Product detail
  const productMatch = /^\/products\/[^/]+$/.test(pathname);
  if (productMatch && product) {
    return {
      ...base,
      title: withBrand(productSeo(product).title),
      heading: product.name,
      description: productSeo(product).description,
      intro: product.description,
      // The same address the sitemap, the shop's own links and the app use.
      canonical: `${SITE_URL}${productSeo(product).path}`,
      image: product.images?.[0] || DEFAULT_IMAGE,
      type: "product",
      jsonLd: [productJsonLd(product)],
    };
  }

  if (pathname === "/" || pathname === "") {
    return {
      ...base,
      title: withBrand("Printing Press in Purnia, Bihar"),
      description:
        "Bihar Press (Elite Impressions) is a printing press in Purnia, Bihar for custom business cards, banners, invitations, packaging, merchandise, and institutional supplies. Order online with pan-India shipping, local delivery in Purnia, and store pickup.",
      canonical: `${SITE_URL}/`,
      jsonLd: [localBusinessJsonLd],
    };
  }

  if (pathname === "/products") {
    if (category && category !== "All") {
      const seo = categorySeo(category);
      return {
        ...base,
        title: withBrand(seo.title),
        heading: seo.heading,
        description: seo.description,
        canonical: `${SITE_URL}${seo.path}`,
      };
    }
    return {
      ...base,
      title: withBrand("Shop All Print Products"),
      description:
        "Browse Elite Impressions' full catalog — business cards, banners, invitations, wedding cards, packaging, merchandise, and institutional supplies.",
      canonical: `${SITE_URL}/products`,
    };
  }

  if (pathname === "/institutions") {
    return {
      ...base,
      title: withBrand(INSTITUTIONS_SEO.title),
      description: INSTITUTIONS_SEO.description,
      canonical: `${SITE_URL}/institutions`,
    };
  }

  if (pathname === "/customize" || /^\/customize\//.test(pathname)) {
    return {
      ...base,
      title: withBrand("Design Studio — Customize Your Print"),
      description:
        "Design your print online: start from a template, upload your own artwork, and see a live preview before you order.",
      canonical: `${SITE_URL}/customize`,
    };
  }

  const infoPage = INFO_PAGES[pathname];
  if (infoPage) {
    return {
      ...base,
      title: withBrand(infoPage.title),
      description: infoPage.description,
      canonical: `${SITE_URL}${pathname}`,
    };
  }

  // Fallback: brand default pointing at the homepage.
  return {
    ...base,
    title: withBrand(null),
    description: DEFAULT_DESCRIPTION,
    canonical: `${SITE_URL}/`,
  };
}

/**
 * Metadata for a URL the storefront doesn't have (served with a 404 status).
 * Matches the client's "Page not found" screen and keeps it out of the index.
 */
export function notFoundRouteMeta(pathname) {
  return {
    image: DEFAULT_IMAGE,
    type: "website",
    jsonLd: [],
    title: withBrand("Page not found"),
    description: "The page you were looking for doesn't exist.",
    canonical: `${SITE_URL}${pathname}`,
    noindex: true,
  };
}

const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch],
  );

const sectionHtml = ({ heading, paragraphs = [], items = [], links = [] }) =>
  `<section><h2>${escapeHtml(heading)}</h2>` +
  paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join("") +
  (items.length ? `<ul>${items.map((text) => `<li>${escapeHtml(text)}</li>`).join("")}</ul>` : "") +
  (links.length
    ? `<ul>${links.map(({ href, label }) => `<li><a href="${escapeHtml(href)}">${escapeHtml(label)}</a></li>`).join("")}</ul>`
    : "") +
  `</section>`;

/**
 * Splice resolved metadata into an index.html template: replace the fallback
 * <title>, then insert description/canonical/robots/OG/Twitter/JSON-LD before
 * </head>, and put the page's heading and description inside #root so the
 * HTML carries content and links before any JavaScript runs (React replaces it when it
 * starts). Every injected head tag is marked data-ssr: the app removes them at
 * start-up and renders its own (src/main.jsx), so they are never doubled or
 * left stale after navigating. Returns the new HTML string.
 */
export function injectMeta(template, meta) {
  const tags = [
    `<meta name="description" content="${escapeHtml(meta.description)}" data-ssr />`,
    `<link rel="canonical" href="${escapeHtml(meta.canonical)}" data-ssr />`,
    `<meta name="robots" content="${meta.noindex ? "noindex, follow" : "index, follow"}" data-ssr />`,
    `<meta property="og:type" content="${escapeHtml(meta.type)}" data-ssr />`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" data-ssr />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" data-ssr />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" data-ssr />`,
    `<meta property="og:url" content="${escapeHtml(meta.canonical)}" data-ssr />`,
    `<meta property="og:image" content="${escapeHtml(meta.image)}" data-ssr />`,
    `<meta name="twitter:card" content="summary_large_image" data-ssr />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" data-ssr />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" data-ssr />`,
    `<meta name="twitter:image" content="${escapeHtml(meta.image)}" data-ssr />`,
    ...(meta.jsonLd || []).map(
      (data) =>
        `<script type="application/ld+json" data-ssr>${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`,
    ),
  ].join("\n    ");

  // "Classic Visiting Card | Elite Impressions" → "Classic Visiting Card".
  const heading = meta.heading || String(meta.title || "").split(" | ")[0] || SITE_NAME;
  const sections = meta.sections || [];
  const shell =
    `<main class="ssr-shell"><h1>${escapeHtml(heading)}</h1><p>${escapeHtml(meta.intro || meta.description)}</p>` +
    `<p><a href="/products">Shop all products</a> · <a href="/contact">Contact us</a></p>` +
    (sections.length ? `<div class="ssr-more">${sections.map(sectionHtml).join("")}</div>` : "") +
    `</main>`;

  // Replaced through functions, so a "$" in a product's text stays a "$".
  const titled = template.replace(/<title>[\s\S]*?<\/title>/i, () => `<title data-ssr>${escapeHtml(meta.title)}</title>`);
  const withHead = titled.replace(/<\/head>/i, () => `    ${tags}\n  </head>`);
  return withHead.replace(/<div id="root"><\/div>/i, () => `<div id="root">${shell}</div>`);
}
