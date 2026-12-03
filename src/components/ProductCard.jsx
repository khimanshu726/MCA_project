import { Link } from "react-router-dom";
import AddToCartButton from "./AddToCartButton";
import PhotoCapsule from "./PhotoCapsule";
import ResponsiveImage from "./ResponsiveImage";
import WishlistButton from "./ui/WishlistButton";
import { warmImageCache } from "../utils/imageUrl";
import { isProductLowStock, isProductOutOfStock } from "../utils/productAvailability";
import { productPath } from "../utils/productPath";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

/**
 * A product in a listing, kept to what decides a click: photo, name, the
 * price for the minimum order and one button. The description, finishes and
 * lead time are on the product page; only a stock problem is called out here.
 */
function ProductCard({ product, className = "" }) {
  // Warm the browser cache for this product's secondary gallery images
  // before the detail page ever mounts — the listing thumbnail only ever
  // requests images[0], so images[1+] would otherwise start loading from
  // zero the moment someone lands on the product page.
  const handlePrefetch = () => warmImageCache(product.images?.slice(1, 4));
  const minimum = Number(product.minimumOrderQty) || 0;

  return (
    <article className={`product-card ${className}`.trim()} onMouseEnter={handlePrefetch} onFocus={handlePrefetch}>
      <div className="product-card-media">
        <ResponsiveImage
          src={product.images?.[0]}
          alt={product.name}
          className="card-image"
          aspectClassName="ratio-square"
          fit="contain"
          width={480}
        />
        <WishlistButton productId={product.id} className="wishlist-toggle-overlay" />
        {product.badge ? <span className="product-badge product-badge-overlay">{product.badge}</span> : null}
      </div>
      <div className="card-content">
        <h3>
          <Link className="product-card-name" to={productPath(product)}>
            {product.name}
          </Link>
        </h3>
        <p className="product-card-price">
          from <strong>{currencyFormatter.format(product.price)}</strong> each
          {minimum > 1 ? <span className="product-card-min"> · min {minimum}</span> : null}
        </p>
        {isProductOutOfStock(product) ? (
          <span className="status-pill out">Sold out</span>
        ) : isProductLowStock(product) ? (
          <span className="status-pill low">Only {product.stock} left</span>
        ) : null}
        <div className="product-card-footer">
          {/* A personalised product takes the customer's photo. */}
          {product.photoUpload ? <PhotoCapsule product={product} /> : null}
          <AddToCartButton product={product} className="mini-link mini-button" />
        </div>
      </div>

      {/* Makes the whole card one click target without nesting anchors: an
          absolutely-positioned link stretched over the card, below the
          interactive controls (lifted above it in CSS). Pointer convenience
          only — the product name is the real, focusable link. */}
      <Link
        to={productPath(product)}
        className="product-card-overlay-link"
        aria-hidden="true"
        tabIndex={-1}
        aria-label={product.name}
      />
    </article>
  );
}

export default ProductCard;
