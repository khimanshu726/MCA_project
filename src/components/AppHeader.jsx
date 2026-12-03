import { useEffect, useRef } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ShoppingBag, Menu, X, Heart, MessageCircle } from "lucide-react";
import { whatsappUrl } from "../config/business";
import { categoryMenu, navigationLinks, parentCategory } from "../data";
import SearchAutocomplete from "./SearchAutocomplete";
import AccountMenu from "./AccountMenu";

function BrandBlock() {
  return (
    <Link to="/" className="brand-block" aria-label="Elite Impressions home">
      {/* The logo is a wordmark, not the page heading — each page owns its own
          single <h1> for SEO, so this is a styled span rather than an <h1>. */}
      <span className="brand-name">Elite Impressions</span>
    </Link>
  );
}

function AccountActions({ cartCount, wishlistCount, mobileOpen, onToggleMobile }) {
  return (
    <div className="account-actions">
      {/* Amazon-style account flyout: greeting + a menu of account links, with
          Sign Out living inside the menu (no separate logout button). */}
      <AccountMenu />
      <NavLink
        to="/wishlist"
        className={({ isActive }) => `nav-link utility-link ${isActive ? "active" : ""}`}
        aria-label={`Wishlist with ${wishlistCount} items`}
      >
        <Heart size={16} strokeWidth={1.8} aria-hidden="true" />
        <span className="hide-mobile">Wishlist</span>
        {wishlistCount > 0 ? <span className="nav-count">{wishlistCount}</span> : null}
      </NavLink>
      <NavLink
        to="/cart"
        className={({ isActive }) => `nav-link utility-link ${isActive ? "active" : ""}`}
        aria-label={`Cart with ${cartCount} ${cartCount === 1 ? "item" : "items"}`}
      >
        <ShoppingBag size={16} strokeWidth={1.8} aria-hidden="true" />
        <span className="hide-mobile">Cart</span>
        <span className="nav-count">{cartCount}</span>
      </NavLink>
      <button
        type="button"
        className="nav-link nav-button utility-link show-mobile"
        onClick={onToggleMobile}
        aria-label={mobileOpen ? "Close category menu" : "Open category menu"}
        aria-expanded={mobileOpen}
        aria-controls="mobile-category-menu"
      >
        {mobileOpen ? <X size={18} strokeWidth={1.8} /> : <Menu size={18} strokeWidth={1.8} />}
      </button>
    </div>
  );
}

function PrimaryNav() {
  return (
    <nav className="site-nav" aria-label="Primary navigation">
      {navigationLinks.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end={link.to === "/"}
          className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
        >
          {link.label}
        </NavLink>
      ))}
    </nav>
  );
}

function CategoryNav({ onCloseMobile }) {
  // The category being browsed is marked, so customers always see where they are.
  const location = useLocation();
  // A sub-category (Wedding Cards) lights up the header category it sits under.
  const browsing = location.pathname === "/products" ? new URLSearchParams(location.search).get("category") : null;
  const activeCategory = browsing ? parentCategory(browsing) : null;

  return (
    <nav id="mobile-category-menu" className="category-nav" aria-label="Category shortcuts">
      {categoryMenu.map((item) => (
        <Link
          key={item.label}
          className={`category-link ${item.category === activeCategory ? "active" : ""}`.trim()}
          aria-current={item.category === activeCategory ? "page" : undefined}
          to={`/products?category=${encodeURIComponent(item.category)}`}
          // Close the mobile menu on selection. Same-page category changes only
          // alter the query string, so the route-change auto-close wouldn't fire.
          onClick={onCloseMobile}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

// In the phone menu only: the pages people look for when they need help.
const HELP_LINKS = [
  { to: "/account/orders", label: "Track your order" },
  { to: "/contact", label: "Contact us" },
  { to: "/faq", label: "FAQ" },
  { to: "/about", label: "About us" },
];

function HelpNav({ onCloseMobile }) {
  return (
    <nav className="help-nav" aria-label="Help">
      {HELP_LINKS.map((link) => (
        <Link key={link.to} className="category-link" to={link.to} onClick={onCloseMobile}>
          {link.label}
        </Link>
      ))}
      <a
        className="category-link help-nav-whatsapp"
        href={whatsappUrl("Hi Elite Impressions, I have a question.")}
        target="_blank"
        rel="noopener noreferrer"
      >
        <MessageCircle size={16} aria-hidden="true" /> WhatsApp us
      </a>
    </nav>
  );
}

/**
 * Keeps --header-h on <html> equal to the header's real height, so
 * scroll-padding-top (styles.css) stops headings, #anchors and focused fields
 * from landing underneath the sticky header.
 */
function useHeaderHeightVar(ref) {
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const update = () => document.documentElement.style.setProperty("--header-h", `${Math.round(node.offsetHeight)}px`);
    update();
    if (typeof ResizeObserver !== "function") return undefined;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
}

function AppHeader({
  isScrolled,
  isCompact = false,
  isHidden = false,
  searchTerm,
  onSearchTermChange,
  onSearchSubmit,
  cartCount,
  wishlistCount,
  mobileOpen,
  onToggleMobile,
  onCloseMobile,
}) {
  const headerRef = useRef(null);
  useHeaderHeightVar(headerRef);
  return (
    <header ref={headerRef} className={`site-header ${isScrolled ? "is-scrolled" : ""} ${isCompact ? "is-compact" : ""} ${isHidden ? "is-hidden" : ""}`}>
      {/* The dark top band: logo, search and account, full width. */}
      <div className="header-top-band">
        <div className="header-main-row">
          <BrandBlock />

          <SearchAutocomplete
            searchTerm={searchTerm}
            onSearchTermChange={onSearchTermChange}
            onSubmit={onSearchSubmit}
          />

          <AccountActions
            cartCount={cartCount}
            wishlistCount={wishlistCount}
            mobileOpen={mobileOpen}
            onToggleMobile={onToggleMobile}
          />
        </div>
      </div>

      <div className={`header-nav-row ${mobileOpen ? "is-open" : ""}`}>
        <PrimaryNav />
        <CategoryNav onCloseMobile={onCloseMobile} />
        <HelpNav onCloseMobile={onCloseMobile} />
      </div>
    </header>
  );
}

export default AppHeader;
