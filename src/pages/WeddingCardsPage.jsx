import { Link } from "react-router-dom";
import { MapPin, MessageCircle } from "lucide-react";
import Seo from "../components/Seo";
import ProductCard from "../components/ProductCard";
import LoadError from "../components/ui/LoadError";
import { useProducts } from "../hooks/useProducts";
import { BUSINESS, whatsappUrl } from "../config/business";
import { categoryPath } from "../config/seo";
import { WEDDING_CATEGORIES, weddingCardsPage as page } from "../config/weddingCardsPage";

/**
 * Landing page for wedding card printing in Purnia: the designs, how ordering
 * works and the questions families ask, in one place for people who arrive
 * from a search. The words live in config/weddingCardsPage.js.
 */
function WeddingCardsPage() {
  const { data, isLoading, isError, refetch } = useProducts({
    categories: WEDDING_CATEGORIES,
    withCollectionDesigns: true,
    limit: 100,
  });
  const designs = data?.items ?? [];

  return (
    <main className="page-stack">
      <Seo title={page.title} description={page.description} path={page.path} image={designs[0]?.images?.[0]} />

      <section className="section-panel">
        <div className="section-heading">
          <p className="eyebrow">
            {BUSINESS.legalName} · {BUSINESS.addressShort}
          </p>
          <h1>{page.heading}</h1>
          <p className="hero-cinematic-hindi" lang="hi">
            {page.headingHi}
          </p>
          <p className="section-copy">{page.intro}</p>
          <div className="action-row">
            <a className="primary-button" href="#designs">
              See the designs
            </a>
            <a
              className="secondary-button whatsapp-link"
              href={whatsappUrl("Hi Elite Impressions, I'd like to order wedding cards.")}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle size={16} aria-hidden="true" /> WhatsApp us
            </a>
          </div>
        </div>
      </section>

      <section id="designs" className="section-panel">
        <div className="section-heading section-heading-row">
          <h2>Wedding card designs</h2>
          <Link className="secondary-button" to={categoryPath("Invitations")}>
            View in catalogue
          </Link>
        </div>
        {isLoading ? (
          <p className="section-copy">Loading designs&hellip;</p>
        ) : isError ? (
          <LoadError what="the wedding card designs" onRetry={refetch} />
        ) : (
          <div className="product-grid">
            {designs.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      <section className="section-panel order-steps-panel" aria-labelledby="wedding-steps-heading">
        <h2 id="wedding-steps-heading" className="order-steps-heading">
          How to order
        </h2>
        <ol className="order-steps">
          {page.steps.map((step, index) => (
            <li key={step.title}>
              <span className="order-step-number" aria-hidden="true">
                {index + 1}
              </span>
              <span className="order-step-text">
                <strong>{step.title}</strong>
                <span>{step.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="section-panel info-page">
        <div className="info-page-body">
          <h2>Questions about wedding cards</h2>
          {page.questions.map(({ q, a }) => (
            <div key={q}>
              <h3>{q}</h3>
              <p>{a}</p>
            </div>
          ))}
          <p>
            <a href={BUSINESS.googleMapsUrl} target="_blank" rel="noopener noreferrer">
              <MapPin size={15} aria-hidden="true" /> Open our shop in Google Maps
            </a>
          </p>
        </div>
      </section>
    </main>
  );
}

export default WeddingCardsPage;
