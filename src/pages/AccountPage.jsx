import { Link } from "react-router-dom";
import { Heart, MapPin, PackageSearch, Palette } from "lucide-react";
import EmailVerificationBanner from "../components/EmailVerificationBanner";
import { useUserAuth } from "../context/UserAuthContext";
import { useOrders } from "../hooks/useOrders";
import { useAddresses } from "../hooks/useAddresses";
import { useWishlist } from "../hooks/useWishlist";
import { useDesigns } from "../hooks/useDesigns";
import Seo from "../components/Seo";

const formatDate = (isoString) =>
  new Date(isoString).toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

const PROVIDER_LABELS = {
  email: "Email & Password",
  mobile: "Phone Number",
  facebook: "Facebook",
  google: "Google",
};

function AccountPage() {
  const { authUser, refreshProfile, signOut, user } = useUserAuth();
  const { orders } = useOrders();
  const { addresses } = useAddresses();
  const { items: wishlistItems } = useWishlist();
  const { designs } = useDesigns();

  const accountName = user?.displayName || authUser?.displayName || user?.email || user?.mobile || "Customer";
  const contactLabel = user?.email || authUser?.email || user?.mobile || "Customer";
  const joinedLabel = user?.createdAt ? formatDate(user.createdAt) : "";
  const loginMethodLabel = PROVIDER_LABELS[user?.provider] || "Firebase";

  return (
    <main className="page-stack">
      <Seo title="My account" path="/account" noindex />
      <section className="section-panel">
        <div className="section-heading">
          <p className="eyebrow">User Dashboard</p>
          <h2>Welcome back to Elite Impressions.</h2>
          <p className="section-copy">Manage your profile and track all your previous orders natively.</p>
        </div>

        <EmailVerificationBanner authUser={authUser} refreshProfile={refreshProfile} />

        <div className="account-grid">
          <div className="summary-card">
            <p className="eyebrow">Profile</p>
            <div className="account-detail-list">
              <div className="summary-line">
                <span>Account name</span>
                <strong title={accountName}>{accountName}</strong>
              </div>
              <div className="summary-line">
                <span>Signed in as</span>
                {/* title carries the full address for a pointer user; the value
                    wraps rather than truncating, so nothing depends on hover —
                    which does not exist on touch. */}
                <strong title={contactLabel}>{contactLabel}</strong>
              </div>
              <div className="summary-line">
                <span>Login method</span>
                <strong>{loginMethodLabel}</strong>
              </div>
              {joinedLabel ? (
                <div className="summary-line">
                  <span>Joined</span>
                  <strong>{joinedLabel}</strong>
                </div>
              ) : null}
            </div>

            <div className="action-row" style={{ marginTop: "1.5rem" }}>
              <Link className="primary-button" to="/cart">Open Cart</Link>
              <button type="button" className="secondary-button" onClick={signOut}>Logout</button>
            </div>
          </div>

          <Link to="/account/orders" className="summary-card summary-card-link">
            <p className="eyebrow">Order History</p>
            <div className="account-detail-list">
              <div className="summary-line">
                <span className="summary-line-label">
                  <PackageSearch size={16} aria-hidden="true" /> Total orders
                </span>
                <strong>{orders.length}</strong>
              </div>
            </div>
            <p className="field-helper">View, track, cancel, or return your orders &rarr;</p>
          </Link>

          {/* The address book and wishlist were both server-backed and
              per-customer already; neither was reachable from here, so a
              customer had no way to see what the account actually held. */}
          <Link to="/account/addresses" className="summary-card summary-card-link">
            <p className="eyebrow">Saved Addresses</p>
            <div className="account-detail-list">
              <div className="summary-line">
                <span className="summary-line-label">
                  <MapPin size={16} aria-hidden="true" /> Saved addresses
                </span>
                <strong>{addresses.length}</strong>
              </div>
            </div>
            <p className="field-helper">Add, edit, or set a default for checkout &rarr;</p>
          </Link>

          <Link to="/wishlist" className="summary-card summary-card-link">
            <p className="eyebrow">Wishlist</p>
            <div className="account-detail-list">
              <div className="summary-line">
                <span className="summary-line-label">
                  <Heart size={16} aria-hidden="true" /> Saved items
                </span>
                <strong>{wishlistItems.length}</strong>
              </div>
            </div>
            <p className="field-helper">Products you saved for later &rarr;</p>
          </Link>

          <Link to="/account/designs" className="summary-card summary-card-link">
            <p className="eyebrow">My Designs</p>
            <div className="account-detail-list">
              <div className="summary-line">
                <span className="summary-line-label">
                  <Palette size={16} aria-hidden="true" /> Saved designs
                </span>
                <strong>{designs.length}</strong>
              </div>
            </div>
            <p className="field-helper">Saved customizations — reopen, duplicate, or reorder them &rarr;</p>
          </Link>
        </div>
      </section>
    </main>
  );
}

export default AccountPage;
