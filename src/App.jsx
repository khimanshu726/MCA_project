import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import AppLayout from "./components/AppLayout";
import AccountPage from "./pages/AccountPage";
import CartPage from "./pages/CartPage";
import CheckoutAddressPage from "./pages/CheckoutAddressPage";
import CheckoutReviewPage from "./pages/CheckoutReviewPage";
// The design studio is the heaviest part of the bundle (canvas engine, Radix,
// Tailwind layer). Lazy-loaded so it isn't shipped to everyone on first paint —
// only visitors who open /customize download it.
const CustomizePage = lazy(() => import("./pages/CustomizePage"));
import HomePage from "./pages/HomePage";
import InstitutionsPage from "./pages/InstitutionsPage";
import ProductDetailPage from "./pages/ProductDetailPage";
import ProductsPage from "./pages/ProductsPage";
import WeddingCardsPage from "./pages/WeddingCardsPage";
import CollectionPage from "./pages/CollectionPage";
import OrderSuccessPage from "./pages/OrderSuccessPage";
import PaymentFailedPage from "./pages/PaymentFailedPage";
import OrdersPage from "./pages/OrdersPage";
import OrderDetailPage from "./pages/OrderDetailPage";
import MyDesignsPage from "./pages/MyDesignsPage";
import AccountAddressesPage from "./pages/AccountAddressesPage";
import UserLoginPage from "./pages/UserLoginPage";

import AuthActionPage from "./pages/AuthActionPage";
import WishlistPage from "./pages/WishlistPage";
import AboutPage from "./pages/info/AboutPage";
import ContactPage from "./pages/info/ContactPage";
import FaqPage from "./pages/info/FaqPage";
import PrivacyPage from "./pages/info/PrivacyPage";
import TermsPage from "./pages/info/TermsPage";
import ShippingPage from "./pages/info/ShippingPage";
import RefundPage from "./pages/info/RefundPage";
import NotFoundPage from "./pages/NotFoundPage";
import ProtectedRoute from "./components/ProtectedRoute";
import ScrollToTop from "./components/ScrollToTop";
import StudioLoading from "./customizer/components/studio/StudioLoading.jsx";
import { CheckoutProvider } from "./context/CheckoutContext";
import { useCartMerge } from "./hooks/useCartMerge";

function CheckoutLayout() {
  return (
    <CheckoutProvider>
      <Outlet />
    </CheckoutProvider>
  );
}

// Full-viewport fallback while the lazily-loaded studio chunk downloads.

function App() {
  // Mounted at the router root rather than inside AppLayout so it observes
  // the guest -> authenticated transition wherever it happens — including
  // /login (which renders outside AppLayout) and /customize. Previously
  // AppLayout mounted fresh *after* login had already resolved, so the
  // merge was skipped until the next full page load.
  useCartMerge();

  return (
    <>
      {/* Router-root, so it covers every internal navigation — footer links,
          header nav, cards, breadcrumbs — rather than only the places someone
          remembered to wire it up. */}
      <ScrollToTop />
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/:productId" element={<ProductDetailPage />} />
          <Route path="/collections/:slug" element={<CollectionPage />} />
          <Route path="/wedding-card-printing-purnia" element={<WeddingCardsPage />} />
          <Route path="/institutions" element={<InstitutionsPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/shipping" element={<ShippingPage />} />
          <Route path="/refunds" element={<RefundPage />} />
          <Route path="/cart" element={<CartPage />} />
          {/* Checkout now requires a signed-in customer (guest checkout is
              retired): a guest who reaches /checkout gets the auth modal over
              the page, and their guest cart is merged into the account on
              sign-in (see useCartMerge), so nothing in the basket is lost. */}
          <Route
            path="/checkout"
            // Checkout asks only for a mobile number and a texted code (no
            // password); the account is made from that number.
            element={
              <ProtectedRoute reason="Enter your mobile number to check out. No password needed." preferPhone>
                <CheckoutLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="address" replace />} />
            <Route path="address" element={<CheckoutAddressPage />} />
            <Route path="review" element={<CheckoutReviewPage />} />
          </Route>
          <Route
            path="/account"
            element={
              <ProtectedRoute reason="Sign in to your account">
                <AccountPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/wishlist"
            element={
              <ProtectedRoute reason="Sign in to view your wishlist">
                <WishlistPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account/orders"
            element={
              <ProtectedRoute reason="Sign in to view your orders">
                <OrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account/addresses"
            element={
              <ProtectedRoute reason="Sign in to manage your addresses">
                <AccountAddressesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account/designs"
            element={
              <ProtectedRoute reason="Sign in to view your saved designs">
                <MyDesignsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account/orders/:orderId"
            element={
              <ProtectedRoute reason="Sign in to view your order">
                <OrderDetailPage />
              </ProtectedRoute>
            }
          />
          <Route path="/order-success" element={<OrderSuccessPage />} />
          <Route path="/order-success/:orderId" element={<OrderSuccessPage />} />
          <Route path="/payment-failed" element={<PaymentFailedPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        {/* The design studio owns its full viewport: it renders its own app bar
            instead of the storefront's promo strip + header + footer, the same
            way the auth screens do. Two stacked headers is what made it read as
            an editor bolted into an ecommerce page. */}
        <Route
          path="/customize"
          element={
            <Suspense fallback={<StudioLoading />}>
              <CustomizePage />
            </Suspense>
          }
        />
        <Route
          path="/customize/:productId"
          element={
            <Suspense fallback={<StudioLoading />}>
              <CustomizePage />
            </Suspense>
          }
        />
        <Route path="/login" element={<UserLoginPage />} />
        <Route path="/register" element={<Navigate to="/login" replace />} />
        {/* Branded landing for Firebase verification / password-reset links
            (configure the custom action URL to point here — see docs/AUTH.md). */}
        <Route path="/auth/action" element={<AuthActionPage />} />
      </Routes>
    </>
  );
}

export default App;
