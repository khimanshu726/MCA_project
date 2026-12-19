import { describe, it, expect } from "vitest";
import { resolveRouteMeta, injectMeta } from "../services/seoMeta.js";
import { categoryPath, productSeo, searchableCategories } from "../../src/config/seo.js";
import { WEDDING_CARDS_PATH } from "../../src/config/weddingCardsPage.js";

const APEX = "https://eliteimpressions.co.in";
const TEMPLATE = `<!doctype html><html><head><title>Elite Impressions | Premium Print Shop</title></head><body><div id="root"></div></body></html>`;

describe("resolveRouteMeta", () => {
  it("home: LocalBusiness schema with real NAP + apex canonical", () => {
    const meta = resolveRouteMeta("/", null, null);
    expect(meta.title).toMatch(/Printing Press in Purnia/);
    expect(meta.canonical).toBe(`${APEX}/`);
    const ld = meta.jsonLd[0];
    expect(ld["@type"]).toBe("Store");
    // Links the "Bihar Press" Google Business Profile to the Elite Impressions site.
    expect(ld.name).toBe("Elite Impressions");
    expect(ld.legalName).toBe("Bihar Press");
    expect(ld.alternateName).toBe("Bihar Press");
    expect(ld.telephone).toBe("+919288675153");
    expect(ld.address.addressLocality).toBe("Purnia");
    expect(ld.address.postalCode).toBe("854301");
    // Binds the site entity to the Google Business Profile + Instagram.
    expect(ld.sameAs).toContain("https://maps.google.com/?cid=6410261252108927573");
    expect(ld.sameAs.some((u) => /instagram/.test(u))).toBe(true);
  });

  it("products with a category: category-aware title + self canonical", () => {
    const meta = resolveRouteMeta("/products", "Visiting Cards", null);
    expect(meta.title).toBe("Visiting Card Printing in Purnia | Elite Impressions");
    expect(meta.heading).toBe("Visiting Cards");
    expect(meta.canonical).toBe(`${APEX}/products?category=Visiting%20Cards`);
  });

  it("product page: product title/description/canonical + Product schema", () => {
    const product = {
      id: "classic-card",
      name: "Classic Visiting Card",
      description: "350 gsm premium stock.",
      images: ["https://img/1.jpg"],
      price: 18,
      stock: 500,
      minimumOrderQty: 100,
      category: "Visiting Cards",
      sku: "CC-1",
    };
    const meta = resolveRouteMeta("/products/classic-card", null, product);
    expect(meta.title).toBe("Classic Visiting Card in Purnia | Elite Impressions");
    expect(meta.heading).toBe("Classic Visiting Card");
    expect(meta.description).toBe(
      "350 gsm premium stock. Minimum 100. Printed in Purnia, Bihar, delivered across India.",
    );
    expect(meta.canonical).toBe(`${APEX}/products/classic-card`);
    expect(meta.type).toBe("product");
    const ld = meta.jsonLd[0];
    expect(ld["@type"]).toBe("Product");
    expect(ld.offers.price).toBe(18);
    expect(ld.offers.availability).toBe("https://schema.org/InStock");
  });

  // Regression: the server named the id address while the sitemap, the shop's
  // links and the app used the slug, so Google saw two addresses for 29 products.
  it("product page: canonical and offer use the readable slug, like the sitemap and the app", () => {
    const product = { id: "5868b4cd-adc4", slug: "antique-gold-card", name: "Antique Gold Card", images: [], price: 32, stock: 500 };
    const meta = resolveRouteMeta("/products/5868b4cd-adc4", null, product);
    expect(meta.canonical).toBe(`${APEX}/products/antique-gold-card`);
    expect(meta.canonical).toBe(`${APEX}${productSeo(product).path}`);
    expect(meta.jsonLd[0].offers.url).toBe(`${APEX}/products/antique-gold-card`);
  });

  it("keeps a long description inside what search results show", () => {
    const { description } = productSeo({ name: "Card", slug: "card", minimumOrderQty: 100, description: "word ".repeat(80) });
    expect(description.length).toBeLessThanOrEqual(170);
    expect(description).toMatch(/word… Minimum 100\. Printed in Purnia/);
  });

  it("wedding card page: its own title, text, questions and designs", () => {
    const catalog = [
      { id: "w1", slug: "red-card", name: "Red Card", category: "Wedding Cards" },
      { id: "m1", slug: "mug", name: "Mug", category: "Photo Gifts" },
    ];
    const meta = resolveRouteMeta(WEDDING_CARDS_PATH, null, null, null, catalog);
    expect(meta.title).toBe("Wedding Card Printing in Purnia | Elite Impressions");
    expect(meta.canonical).toBe(`${APEX}${WEDDING_CARDS_PATH}`);
    const html = injectMeta(TEMPLATE, meta);
    expect(html).toContain("<h1>Wedding card printing in Purnia</h1>");
    expect(html).toContain('<a href="/products/red-card">Red Card</a>');
    expect(html).not.toContain("/products/mug");
    expect(html).toContain("How long does wedding card printing take?");
  });

  it("unknown path falls back to brand default", () => {
    const meta = resolveRouteMeta("/something", null, null);
    expect(meta.title).toBe("Elite Impressions | Premium Print Shop");
    expect(meta.canonical).toBe(`${APEX}/`);
  });
});

describe("injectMeta", () => {
  it("replaces the title and inserts one canonical + description + og + json-ld", () => {
    const meta = resolveRouteMeta("/", null, null);
    const html = injectMeta(TEMPLATE, meta);

    expect((html.match(/<title/g) || []).length).toBe(1);
    expect(html).toMatch(/<title data-ssr>[^<]*Printing Press in Purnia[^<]*<\/title>/);
    expect((html.match(/rel="canonical"/g) || []).length).toBe(1);
    expect(html).toContain(`<link rel="canonical" href="${APEX}/" data-ssr />`);
    // The page heading is in the HTML before any JavaScript runs.
    expect(html).toMatch(/<div id="root"><main class="ssr-shell"><h1>Printing Press in Purnia, Bihar<\/h1>/);
    expect(html).toContain('property="og:title"');
    expect(html).toContain('application/ld+json');
    // JSON-LD must be closed safely (no raw </script> breaking the tag).
    expect(html).not.toContain("</script></script>");
  });

  it("links every category and the wedding card page from every page", () => {
    const html = injectMeta(TEMPLATE, resolveRouteMeta("/faq", null, null));
    for (const category of searchableCategories) {
      expect(html).toContain(`href="${categoryPath(category)}"`);
    }
    expect(html).toContain(`href="${WEDDING_CARDS_PATH}"`);
  });

  it("escapes product text and leaves dollar signs alone", () => {
    const product = { id: "x", name: "A <b> $& card", description: "Costs $1 & $$", images: [], price: 1 };
    const html = injectMeta(TEMPLATE, resolveRouteMeta("/products/x", null, product));
    expect(html).toContain("<h1>A &lt;b&gt; $&amp; card</h1><p>Costs $1 &amp; $$</p>");
  });
});

describe("information pages", () => {
  it("gives each its own title and canonical URL instead of the home page's", () => {
    const privacy = resolveRouteMeta("/privacy", null, null);
    expect(privacy.title).toMatch(/^Privacy Policy/);
    expect(privacy.canonical).toBe("https://eliteimpressions.co.in/privacy");
    expect(resolveRouteMeta("/contact", null, null).description).toMatch(/WhatsApp/);
  });
});
