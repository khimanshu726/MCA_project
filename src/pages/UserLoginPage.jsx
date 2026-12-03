import { Navigate, useLocation } from "react-router-dom";
import AuthSplitShell from "../components/AuthSplitShell";
import Seo from "../components/Seo";
import CustomerLoginCard from "../components/CustomerLoginCard";
import { useUserAuth } from "../context/UserAuthContext";

function UserLoginPage() {
  const location = useLocation();
  const { isAuthenticated, isLoading } = useUserAuth();
  // Default to Home after login, matching standard storefront behaviour. The
  // original destination is only honoured when a protected route sent the
  // customer here (ProtectedRoute sets location.state.from) — so a deliberate
  // "Login" from the header lands on Home, while an interrupted attempt to
  // reach /account, /wishlist, /checkout, etc. resumes there.
  const destination = location.state?.from || "/";
  // The design studio sends people here to keep their design on every
  // device; it promises a quick phone code, so that comes first.
  const preferPhone = location.state?.method === "phone";

  if (!isLoading && isAuthenticated) {
    return <Navigate to={destination} replace />;
  }

  return (
    <>
      <Seo
        title={preferPhone ? "Sign in with your phone" : "Sign in"}
        path="/login"
        noindex
      />
      <AuthSplitShell
        eyebrow="Welcome back!"
        title={
          preferPhone
            ? "Keep your design on every device"
            : "Login to your account"
        }
        subtitle={
          preferPhone
            ? "Enter your mobile number and we'll text you a code. Your design is waiting for you."
            : "Sign in to pick up your saved cart, delivery details, and print-ready orders."
        }
      >
        <CustomerLoginCard
          destination={destination}
          preferPhone={preferPhone}
        />
      </AuthSplitShell>
    </>
  );
}

export default UserLoginPage;
