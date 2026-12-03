import { Link } from "react-router-dom";
import { Star, Palette, BadgeCheck, Banknote, Store, Heart, GraduationCap, Megaphone, Sparkles, Briefcase } from "lucide-react";
import Seo, { SITE_URL } from "../components/Seo";
import HeroCinematic from "../components/HeroCinematic";
import HeroDivider from "../components/HeroDivider";
import FeatureChessSection from "../components/FeatureChessSection";
import HomeFaqSection from "../components/home/HomeFaqSection";
import ImageCard from "../components/ImageCard";
import ProductCard from "../components/ProductCard";
import { getConfiguredSocialLinks } from "../config/socialLinks";
import { BUSINESS } from "../config/business";
import { useProducts } from "../hooks/useProducts";

const OG_IMAGE =
  "https://images.pexels.com/photos/36412293/pexels-photo-36412293.jpeg?auto=compress&cs=tinysrgb&w=1200&h=630&fit=crop";

// LocalBusiness structured data (Store is a LocalBusiness subtype). Every value
// is real — the NAP + hours come from the shared BUSINESS config that also feeds
// the footer, so search engines see them agree. `geo` is omitted (no coordinates
// provided); Google geocodes from the postal address.
const buildStoreJsonLd = () => {
  const sameAs = [...getConfiguredSocialLinks().map((profile) => profile.url), BUSINESS.googleMapsUrl].filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "Store",
    name: BUSINESS.name,
    legalName: BUSINESS.legalName,
    alternateName: BUSINESS.legalName,
    description:
      "Printing press in Purnia, Bihar for custom business cards, banners, invitations, wedding cards, packaging, merchandise, photo gifts, and institutional supplies. Pan-India shipping, local delivery, and store pickup.",
    url: SITE_URL,
    logo: `${SITE_URL}/favicon.svg`,
    image: OG_IMAGE,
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
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: BUSINESS.openingDays,
        opens: BUSINESS.opens,
        closes: BUSINESS.closes,
      },
    ],
    ...(sameAs.length ? { sameAs } : {}),
  };
};
import { categories, occasions, trustHighlights } from "../data";

const trustIcons = [Palette, BadgeCheck, Banknote, Store];

const ORDER_STEPS = [
  { title: "Choose", detail: "Pick a product, or ask us on WhatsApp." },
  { title: "Design or upload", detail: "Use a ready-made design, upload your file, or let us design it." },
  { title: "Approve the proof", detail: "We check your file and send a proof before printing." },
  { title: "Print & deliver", detail: "Delivered across India, or pick up free in Purnia." },
];
const occasionIcons = { wedding: Heart, school: GraduationCap, "shop-opening": Megaphone, festivals: Sparkles, corporate: Briefcase };

function HomePage() {
  const { data, isLoading, refetch, isFetching } = useProducts({ featured: true, limit: 4 });
  const popularProducts = data?.items ?? [];

  // Belt and braces alongside the networkMode fix in main.jsx. Branching on
  // isLoading/isError alone assumes those two flags cover every non-success
  // state, and they don't — a paused or otherwise indeterminate query
  // satisfies neither and used to fall through here, rendering an empty grid
  // that reads as "this store has no best-sellers".
  //
  // `data` is the honest signal: absent means we never got an answer, whatever
  // the flags say. An answer that legitimately contains nothing is a different
  // situation and gets different words — telling someone we couldn't reach the
  // server when an admin has simply unfeatured everything would be a lie.
  const hasAnswer = Boolean(data);
  const couldNotLoad = !isLoading && !hasAnswer;
  const answeredButEmpty = !isLoading && hasAnswer && popularProducts.length === 0;

  return (
    <main className="page-stack home-stack">
      <Seo
        title="Printing Press in Purnia, Bihar"
        description="Bihar Press (Elite Impressions) is a printing press in Purnia, Bihar for custom business cards, banners, invitations, packaging, merchandise, and institutional supplies. Order online with pan-India shipping, local delivery in Purnia, and store pickup."
        path="/"
        jsonLd={buildStoreJsonLd()}
      />
      <HeroCinematic />
      <HeroDivider />

      <section className="trust-strip" aria-label="Store highlights">
        {trustHighlights.map((item, index) => {
          const Icon = trustIcons[index % trustIcons.length];
          return (
            <article key={item.title} className="trust-card">
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: "var(--ink-100)",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--ink-900)",
                  marginBottom: "0.75rem",
                }}
                aria-hidden="true"
              >
                <Icon size={18} strokeWidth={1.7} />
              </span>
              <h3>{item.title}</h3>
              <p>{item.detail}</p>
            </article>
          );
        })}
      </section>

      {/* How ordering actually works, as steps. */}
      <section className="section-panel order-steps-panel" aria-labelledby="order-steps-heading">
        <h2 id="order-steps-heading" className="order-steps-heading">
          How ordering works
        </h2>
        <ol className="order-steps">
          {ORDER_STEPS.map((step, index) => (
            <li key={step.title}>
              <span className="order-step-number" aria-hidden="true">
                {index + 1}
              </span>
              <span className="order-step-text">
                <strong>{step.title}</strong>
                <span>{step.detail}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="section-panel occasion-panel" aria-labelledby="occasion-heading">
        <div className="section-heading">
          <h2 id="occasion-heading">
            Shop by occasion <span className="heading-hindi" lang="hi">· मौके के हिसाब से</span>
          </h2>
        </div>
        <ul className="occasion-row">
          {occasions.map((occasion) => {
            const Icon = occasionIcons[occasion.id] || Sparkles;
            return (
              <li key={occasion.id}>
                <Link className="occasion-chip" to={occasion.to}>
                  <Icon size={20} strokeWidth={1.7} aria-hidden="true" />
                  <span className="occasion-title">{occasion.title}</span>
                  <span className="occasion-hindi" lang="hi">
                    {occasion.titleHi}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Category browsing + the "what we print" intro, merged into one section
          (they previously duplicated the same categories). Keeps the visual grid
          and the SEO-targeted "printing press in Purnia" copy. */}
      <section className="section-panel">
        <div className="section-heading">
          <p className="eyebrow">What we print</p>
          <h2>
            A printing press in Purnia for weddings, schools and business.{" "}
            <span className="heading-hindi" lang="hi">
              शादी, स्कूल और कारोबार की छपाई
            </span>
          </h2>
          <p className="section-copy">
            Elite Impressions is the online store of <strong>Bihar Press</strong>, a printing press in Purnia,
            Bihar. Order custom and personalized print online with pan-India shipping, local delivery in Purnia,
            and store pickup — from everyday business cards to full wedding invitation suites and institutional
            exam supplies.
          </p>
        </div>
        <div className="category-grid category-grid-6">
          {categories.map((category) => (
            <ImageCard
              key={category.id}
              imageSrc={category.image}
              imageAlt={category.title}
              title={category.title}
              subtitle={category.titleHi}
              description={category.description}
              // A card labelled "Visiting Cards" under a "Shop by category"
              // heading has to open the category, not one product from inside
              // it. This used to link to `/products/${category.productId}` —
              // a single hardcoded item's detail page — so choosing a category
              // committed the customer to one product, and adding a second
              // visiting card would have left the homepage still pointing at
              // whichever one was picked years earlier.
              //
              // `searchCategory` exists on this data for exactly this purpose
              // and matches the catalog's own category values.
              to={category.to || `/products?category=${encodeURIComponent(category.searchCategory)}`}
            />
          ))}
        </div>
      </section>

      <section className="section-panel">
        <div className="section-heading section-heading-row">
          <div>
            <p className="eyebrow">Popular now</p>
            <h2>Best-selling essentials for brands and events.</h2>
          </div>
          <Link className="secondary-button" to="/products">
            Explore full catalog
          </Link>
        </div>
        {isLoading ? (
          <p className="section-copy">Loading popular products&hellip;</p>
        ) : couldNotLoad ? (
          <div role="status">
            <p className="section-copy">
              We couldn&rsquo;t load popular products just now. The rest of the catalog is still available.
            </p>
            <div className="action-row">
              <button type="button" className="secondary-button" onClick={() => refetch()} disabled={isFetching}>
                {isFetching ? "Retrying…" : "Try again"}
              </button>
              <Link className="ghost-button" to="/products">
                Browse all products
              </Link>
            </div>
          </div>
        ) : answeredButEmpty ? (
          <div>
            <p className="section-copy">
              No products are featured right now &mdash; the full catalog is still open.
            </p>
            <div className="action-row">
              <Link className="secondary-button" to="/products">
                Browse all products
              </Link>
            </div>
          </div>
        ) : (
          <div className="product-grid">
            {popularProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Hidden on phones, where the homepage ran to ~13 screens. */}
      <section className="section-panel home-chess-panel">
        <div className="section-heading">
          <p className="eyebrow">What we offer</p>
          <h2>Design studio, bulk orders and finishes.</h2>
        </div>
        <FeatureChessSection />
      </section>

      {/* The stats strip (orders shipped, rating, rush, reprint guarantee) was
          removed: the facts in the strip near the top replace it. */}

      {/* Real reviews only. The invented testimonials that used to sit here were
          replaced with a link to genuine Google reviews for Bihar Press — honest
          social proof that also drives the review flywheel. */}
      <section className="section-panel">
        <div className="reviews-panel">
          <div className="reviews-copy">
            <p className="eyebrow">Reviews</p>
            <h2>See what our customers say on Google.</h2>
            <p className="section-copy">
              Bihar Press is a real print shop in Purnia serving customers locally and across India. Read genuine
              reviews on Google — and leave one after your next order.
            </p>
            <div className="action-row">
              <a
                className="primary-button"
                href={BUSINESS.googleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Star size={16} strokeWidth={1.8} aria-hidden="true" /> Review us on Google
              </a>
              <a
                className="secondary-button"
                href={BUSINESS.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Read our Google reviews
              </a>
            </div>
          </div>
        </div>
      </section>

      <HomeFaqSection />
    </main>
  );
}

export default HomePage;
