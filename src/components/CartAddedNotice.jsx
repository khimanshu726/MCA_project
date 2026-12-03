import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CheckCircle2, X } from "lucide-react";

export const CART_ADDED_EVENT = "elite:cart-added";

/** Tell the notice a product went into the cart (AddToCartButton calls this). */
export const announceCartAdd = (product) => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CART_ADDED_EVENT, { detail: { name: product?.name || "Item" } }));
};

/**
 * "Added to cart — View cart": a short confirmation after any add, from any
 * page. Before, the only sign was the cart count changing in the header.
 * Mounted once in the layout; hides itself after a few seconds.
 */
function CartAddedNotice() {
  const [added, setAdded] = useState(null);
  const timerRef = useRef(null);
  const { pathname } = useLocation();

  useEffect(() => {
    const onAdded = (event) => {
      setAdded({ name: event.detail?.name || "Item", at: Date.now() });
      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setAdded(null), 4500);
    };
    window.addEventListener(CART_ADDED_EVENT, onAdded);
    return () => {
      window.removeEventListener(CART_ADDED_EVENT, onAdded);
      window.clearTimeout(timerRef.current);
    };
  }, []);

  // Moving to another page (the cart itself, say) dismisses it.
  useEffect(() => setAdded(null), [pathname]);

  if (!added) return null;

  return (
    <div className="cart-added-notice" role="status" aria-live="polite" key={added.at}>
      <CheckCircle2 size={18} aria-hidden="true" className="cart-added-icon" />
      <p>
        <strong>Added to cart</strong>
        <span>{added.name}</span>
      </p>
      <Link to="/cart" className="cart-added-link">
        View cart
      </Link>
      <button type="button" className="cart-added-close" aria-label="Close" onClick={() => setAdded(null)}>
        <X size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

export default CartAddedNotice;
