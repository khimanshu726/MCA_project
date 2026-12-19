import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ShieldCheck, Truck, Store, Clock, MessageCircle, BadgeCheck } from "lucide-react";
import { whatsappUrl } from "../config/business";
import Seo, { SITE_URL } from "../components/Seo";
import AddToCartButton from "../components/AddToCartButton";
import PhotoCapsule from "../components/PhotoCapsule";
import CardDetailsForm from "../components/CardDetailsForm";
import DeliveryEstimate from "../components/DeliveryEstimate";
import ProductOptions from "../components/ProductOptions";
import BuyNowButton from "../components/BuyNowButton";
import ProductGallery from "../components/ProductGallery";
import ProductRail from "../components/cart/ProductRail";
import QuantitySelector from "../components/ui/QuantitySelector";
import WishlistButton from "../components/ui/WishlistButton";
import BulkPricingTable from "../components/BulkPricingTable";
import MobileBuyBar from "../components/MobileBuyBar";
import LoadError from "../components/ui/LoadError";
import { useProduct } from "../hooks/useProduct";
import { useProducts } from "../hooks/useProducts";
import { useRecentlyViewed } from "../hooks/useRecentlyViewed";
import {
  getDefaultOrderQty,
  getMinimumOrderQty,
  getQuantityStep,
  snapQuantity,
  isProductLowStock,
  isProductOutOfStock,
} from "../utils/productAvailability";
import { getUnitPrice } from "../utils/tierPricing";
import { formatLeadTime } from "../utils/leadTime";
import { productSeo } from "../config/seo";
import { productPath } from "../utils/productPath";
import { categoryFamily, categoryLabel, parentCategory } from "../data";
import { getTemplateForProduct, isCustomizableProduct } from "../customizer/templates";
import { BUSINESS } from "../config/business";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const fmt = (value) => currencyFormatter.format(value || 0);

const TRUST = [
  { icon: ShieldCheck, label: "Secure checkout", detail: "Encrypted payments" },
  { icon: Truck, label: "Pan-India shipping", detail: "+ local delivery in Purnia" },
  { icon: Store, label: "Free store pickup", detail: BUSINESS.addressShort },
];

// Wedding and event cards carry names, dates and venues; a proof before
// printing is what makes ordering them online feel safe.
const PROOF_CATEGORIES = new Set(categoryFamily("Invitations"));

/** "Invitations › Wedding Cards" for a sub-category, else the menu name. */
const categoryTrail = (category) => {
  const parent = parentCategory(category);
  return parent && parent !== category
    ? `${categoryLabel(parent)} › ${categoryLabel(category)}`
    : categoryLabel(category);
};

// Apparel and bags: the customer must pick a garment size or colour, and the
// template's measurements are the print area, not the product's size.
const OPTION_TEMPLATES = new Set(["clothing-merchandise", "polo-chest", "cap-front", "tote-print", "apron-bib"]);
const PRINT_AREA_TEMPLATES = new Set([...OPTION_TEMPLATES, "bottle-wrap", "pen-imprint", "photo-gifts"]);

const templateFor = (product) => (isCustomizableProduct(product) ? getTemplateForProduct(product) : null);

/** Size (or print area) and printed sides from the product's print template, if it has one. */
const printSpecs = (product) => {
  const template = templateFor(product);
  if (!template?.trim) return [];
  const what = PRINT_AREA_TEMPLATES.has(template.id) ? "Print area" : "Size";
  const specs = [`${what} ${template.trim.width} × ${template.trim.height} mm`];
  if (template.sides?.length > 1) specs.push(`Printed ${template.sides.map((side) => side.label).join(" + ")}`);
  return specs;
};

// Price with MRP + discount so the value reads at a glance. Rendered twice on
// phones (the summary above the gallery and, visually hidden, in the buy
// panel); both copies get the same numbers.
function DetailPrice({ unitPrice, isBulkPrice, hasDiscount, mrp, discountPercent }) {
  return (
    <>
      <div className="detail-price-block">
        <strong className="detail-price">{fmt(unitPrice)}</strong>
        {isBulkPrice ? <span className="detail-discount">Bulk price</span> : null}
        {hasDiscount ? (
          <>
            <span className="detail-mrp">{fmt(mrp)}</span>
            <span className="detail-discount">{discountPercent}% off</span>
          </>
        ) : null}
      </div>
      {hasDiscount ? <p className="detail-savings">You save {fmt(mrp - unitPrice)} per unit</p> : null}
    </>
  );
}

// True while the element is off screen. Without IntersectionObserver (old
// browsers, tests) it reports off screen, so the sticky bar is simply always
// available on phones.
function useIsOffScreen(ref) {
  const [isOffScreen, setIsOffScreen] = useState(true);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof window.IntersectionObserver !== "function") return undefined;
    const observer = new window.IntersectionObserver(([entry]) => setIsOffScreen(!entry.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  });
  return isOffScreen;
}

function DetailSkeleton() {
  return (
    <main className="page-stack">
      <section className="detail-layout">
        <div className="image-shell ratio-square detail-skeleton-media">
          <div className="image-skeleton" aria-hidden="true" />
        </div>
        <article className="section-panel detail-panel" aria-hidden="true">
          <span className="skeleton-bar" style={{ width: "35%", height: "0.8rem" }} />
          <span className="skeleton-bar" style={{ width: "80%", height: "2rem" }} />
          <span className="skeleton-bar" style={{ width: "40%", height: "1.5rem" }} />
          <span className="skeleton-bar" style={{ width: "100%" }} />
          <span className="skeleton-bar" style={{ width: "92%" }} />
          <span className="skeleton-bar" style={{ width: "60%" }} />
        </article>
      </section>
    </main>
  );
}

function ProductDetailPage() {
  const { productId } = useParams();
  const { data: product, isLoading, error, refetch, isFetching } = useProduct(productId);
  const navigate = useNavigate();
  // A design in a collection suggests its sibling designs; anything else, its
  // category. (The collection is only attached while it's live.)
  const collection = product?.collection ?? null;
  const { data: relatedData } = useProducts(
    collection ? { collection: collection.id, limit: 24 } : { category: product?.category, limit: 12 },
  );
  const [activeImage, setActiveImage] = useState(null);
  const [quantity, setQuantity] = useState(1);
  // The sticky phone buy bar shows only while the page's own buy buttons are
  // scrolled out of view.
  const buyButtonsRef = useRef(null);
  const buyButtonsOffScreen = useIsOffScreen(buyButtonsRef);
  const { recordView } = useRecentlyViewed();

  useEffect(() => {
    if (product?.images?.[0]) {
      setActiveImage(product.images[0]);
    }
  }, [product]);

  // Reset the chosen quantity to the product's default (its MOQ) whenever the
  // product changes — e.g. navigating between items via the related rail.
  useEffect(() => {
    if (product) {
      setQuantity(getDefaultOrderQty(product));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

  // An old address (a slug from before a rename, or the id) moves to the
  // product's current readable one, without adding a history entry.
  useEffect(() => {
    if (product?.slug && productId !== product.slug) {
      navigate(productPath(product), { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.slug, productId]);

  useEffect(() => {
    if (product?.id) {
      recordView(product.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

  if (isLoading) {
    return <DetailSkeleton />;
  }

  if (!product && error && error.status !== 404) {
    return (
      <main className="page-stack">
        <LoadError what="this product" onRetry={refetch} isRetrying={isFetching} />
      </main>
    );
  }

  if (!product) {
    return (
      <main className="page-stack">
        {/* Without this the page kept the generic site title and was indexable.
            The server answers unknown product URLs with a 404 status as well. */}
        <Seo title="Product not found" path={`/products/${productId}`} noindex />
        <section className="empty-state-card">
          <p className="eyebrow">Product not found</p>
          <h3>This product may have been removed or is no longer available.</h3>
          <Link className="secondary-button" to="/products">
            Back to products
          </Link>
        </section>
      </main>
    );
  }

  const outOfStock = isProductOutOfStock(product);
  const lowStock = isProductLowStock(product);
  // Volume pricing: the price shown follows the quantity selected below.
  const unitPrice = getUnitPrice(product, quantity);
  const isBulkPrice = unitPrice < Number(product.price);
  const hasDiscount = product.mrp > unitPrice;
  const discountPercent = hasDiscount ? Math.round(((product.mrp - unitPrice) / product.mrp) * 100) : 0;
  // Quantity bounds mirror the cart's rules: floor at the product's MOQ, ceiling
  // at what's actually in stock. Only offer the stepper when there's a real range
  // to choose from — a fixed-MOQ product just uses that quantity.
  const minQty = getMinimumOrderQty(product);
  const qtyStep = getQuantityStep(product);
  // The most that can be ordered on the product's step grid within stock.
  const maxQty = snapQuantity(Math.max(minQty, Number(product.stock) || minQty), { min: minQty, step: qtyStep }, "down");
  const showStepper = !outOfStock && maxQty > minQty;
  // A bulk range can start off the step grid; pick the first allowed quantity in it.
  const selectBulkQuantity = (next) =>
    setQuantity(snapQuantity(next, { min: minQty, max: maxQty, step: qtyStep }, "up"));
  const related = (relatedData?.items ?? []).filter((entry) => entry.id !== product.id).slice(0, 8);

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    image: product.images,
    category: product.category,
    sku: product.sku || product.id,
    brand: { "@type": "Brand", name: "Elite Impressions" },
    offers: {
      "@type": "Offer",
      priceCurrency: "INR",
      price: product.price,
      url: `${SITE_URL}${productPath(product)}`,
      availability: outOfStock ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
    },
  };

  return (
    <main className="page-stack">
      <Seo
        {...productSeo(product)}
        image={product.images?.[0]}
        type="product"
        jsonLd={productJsonLd}
      />
      <section className="detail-layout">
        {/* Phones: name and price above the gallery, so they're on the first
            screen. aria-hidden because the real <h1> and price are in the buy
            panel below (visually hidden there on phones). Hidden on desktop. */}
        <div className="detail-mobile-summary" aria-hidden="true">
          <p className="detail-mobile-title">{product.name}</p>
          <DetailPrice
            unitPrice={unitPrice}
            isBulkPrice={isBulkPrice}
            hasDiscount={hasDiscount}
            mrp={product.mrp}
            discountPercent={discountPercent}
          />
        </div>

        <ProductGallery
          images={product.images}
          productName={product.name}
          activeImage={activeImage ?? product.images[0]}
          onSelect={setActiveImage}
        />

        <article className="section-panel detail-panel">
          {collection ? (
            <Link className="eyebrow detail-category-link" to={`/collections/${collection.slug}`}>
              <span aria-hidden="true">← </span>
              {collection.name}
              {product.designType ? ` · ${product.designType}` : ""}
            </Link>
          ) : (
            <Link className="eyebrow detail-category-link" to={`/products?category=${encodeURIComponent(product.category)}`}>
              {categoryTrail(product.category)}
            </Link>
          )}
          <h1 className="detail-title">{product.name}</h1>

          <div className="detail-panel-price">
            <DetailPrice
              unitPrice={unitPrice}
              isBulkPrice={isBulkPrice}
              hasDiscount={hasDiscount}
              mrp={product.mrp}
              discountPercent={discountPercent}
            />
          </div>

          {/* Availability + lead time, stated together rather than hidden in a pill. */}
          <p className={`detail-availability ${outOfStock ? "is-out" : lowStock ? "is-low" : "is-in"}`}>
            <Clock size={15} strokeWidth={1.8} aria-hidden="true" />
            {outOfStock ? "Out of stock" : lowStock ? `Only ${product.stock} left` : "In stock"}
            {product.leadTime ? ` · ${formatLeadTime(product.leadTime)}` : ""}
            {product.minimumOrderQty ? ` · MOQ ${product.minimumOrderQty}` : ""}
            {/* The number customers can quote on a call or WhatsApp. */}
            {product.code ? <span className="detail-product-code"> · Product no. {product.code}</span> : null}
          </p>
          {/* Questions about this product go straight to WhatsApp, with the
              product named so the shop knows which one. */}
          <a
            className="whatsapp-link detail-whatsapp"
            href={whatsappUrl(
              `Hi Elite Impressions, I have a question about ${product.name}${product.code ? ` (${product.code})` : ""}.`,
            )}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={16} strokeWidth={2} aria-hidden="true" /> Ask about this on WhatsApp
          </a>

          {showStepper ? (
            <BulkPricingTable
              product={product}
              quantity={quantity}
              onSelectQuantity={selectBulkQuantity}
              maxQuantity={maxQty}
            />
          ) : null}

          {/* Quantity + the two purchase actions form one group. The stepper
              feeds both buttons, so it sits directly above them; they get their
              own equal-width row so neither reads as secondary to the other and
              they stack cleanly on a phone. */}
          <div className="detail-buy" ref={buyButtonsRef}>
            {/* A personalised product is printed with the customer's photo. */}
            {product.photoUpload ? (
              <div className="detail-photo-row">
                <div>
                  <span className="detail-qty-label">Your photo</span>
                  <p className="detail-photo-hint">We print this product with your photo.</p>
                </div>
                <PhotoCapsule product={product} size="lg" />
              </div>
            ) : null}
            {PROOF_CATEGORIES.has(product.category) ? <CardDetailsForm product={product} /> : null}
            {OPTION_TEMPLATES.has(templateFor(product)?.id) ? (
              <ProductOptions product={product} template={templateFor(product)} />
            ) : null}
            {showStepper ? (
              <div className="detail-qty-row">
                <span className="detail-qty-label">Quantity</span>
                <QuantitySelector
                  value={quantity}
                  onChange={setQuantity}
                  min={minQty}
                  max={maxQty}
                  step={qtyStep}
                  ariaLabel={`Quantity of ${product.name}`}
                />
              </div>
            ) : null}
            {/* What the chosen quantity costs, not just the price of one. */}
            {quantity > 1 ? (
              <p className="detail-line-total" aria-live="polite">
                {fmt(unitPrice)} × {quantity} = <strong>{fmt(unitPrice * quantity)}</strong>
              </p>
            ) : null}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <AddToCartButton
                product={product}
                quantity={quantity}
                variant="secondary"
                size="lg"
                className="w-full"
              />
              <BuyNowButton product={product} quantity={quantity} size="lg" className="w-full" />
            </div>
            <p className="detail-pay-badges" aria-label="Ways to pay">
              <span>UPI</span>
              <span>Cards &amp; netbanking</span>
              <span>Cash on delivery</span>
            </p>
          </div>

          {!outOfStock ? <DeliveryEstimate product={product} /> : null}

          {PROOF_CATEGORIES.has(product.category) ? (
            <div className="detail-proof">
              <BadgeCheck size={18} strokeWidth={1.8} aria-hidden="true" />
              <p>
                <strong>Free proof on WhatsApp before printing.</strong> We send you a proof with your names, date
                and venue, and print only after you approve it.
              </p>
            </div>
          ) : null}

          <div className="action-row detail-secondary-actions">
            <Link className="primary-button" to={`/customize/${product.id}`}>
              Customize this product
            </Link>
            <WishlistButton productId={product.id} className="wishlist-toggle-inline" />
            <Link className="secondary-button" to="/cart">
              View cart
            </Link>
          </div>

          {/* The reading comes after the purchase, so the buy buttons sit on
              the first screen beside the photo. */}
          <p className="section-copy detail-description">{product.description}</p>
          <p className="section-copy detail-printed-in">
            Printed by {BUSINESS.legalName} in {BUSINESS.addressShort}, Bihar. Pick it up free from our shop or have it
            delivered anywhere in India.
          </p>

          {product.materials?.length || printSpecs(product).length ? (
            <div className="detail-specs">
              <h2 className="detail-specs-heading">Size, finishes &amp; options</h2>
              <ul className="detail-specs-list">
                {[...printSpecs(product), ...(product.materials ?? [])].map((material) => (
                  <li key={material}>{material}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* Trust row — the real fulfilment facts, near the buy actions. */}
          <ul className="detail-trust">
            {TRUST.map(({ icon: Icon, label, detail }) => (
              <li key={label}>
                <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
                <span>
                  <strong>{label}</strong>
                  <em>{detail}</em>
                </span>
              </li>
            ))}
          </ul>
        </article>
      </section>

      {related.length > 0 ? (
        <section className="section-panel">
          <ProductRail
            title={collection ? `More designs in ${collection.name}` : `More in ${categoryLabel(product.category)}`}
            products={related}
            className=""
          />
        </section>
      ) : null}

      {!outOfStock ? (
        <>
          <MobileBuyBar product={product} quantity={quantity} unitPrice={unitPrice} isVisible={buyButtonsOffScreen} />
          {/* Room for the bar, so it never covers the end of the page on phones. */}
          <div className="mobile-buy-bar-spacer" aria-hidden="true" />
        </>
      ) : null}
    </main>
  );
}

export default ProductDetailPage;
