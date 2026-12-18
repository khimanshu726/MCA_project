import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { CartProvider } from "../context/CartContext.jsx";
import { CheckoutProvider } from "../context/CheckoutContext.jsx";
import { useCartMerge } from "../hooks/useCartMerge.js";
import CheckoutAddressPage from "../pages/CheckoutAddressPage.jsx";
import PaymentFailedPage from "../pages/PaymentFailedPage.jsx";
import * as cartApi from "../api/cartApi.js";
import * as productsApi from "../api/productsApi.js";
import { loadBuyNowSession, storeBuyNowSession } from "../utils/buyNowSession.js";
import { openRazorpayCheckout } from "../utils/razorpayCheckout.js";

const auth = { current: { isAuthenticated: false, token: "", user: null } };
vi.mock("../context/UserAuthContext", () => ({ useUserAuth: () => auth.current }));
vi.mock("../api/cartApi.js");
vi.mock("../api/productsApi.js");
vi.mock("../utils/razorpayCheckout", () => ({ openRazorpayCheckout: vi.fn() }));
vi.mock("../components/AddressManager", () => ({ default: () => <p>Address form</p> }));
vi.mock("../components/Seo", () => ({ default: () => null }));

const CART_KEY = "elite-empressions-cart-items-v2";
const guestLine = { id: "cards", name: "Cards", price: 2, quantity: 100, category: "c", description: "d", images: ["x"] };
const serverCart = {
  items: [{ productId: "cards", quantity: 100, product: { id: "cards", name: "Cards", price: 2 }, unitPrice: 2 }],
  pricing: { subtotal: 200, total: 200 },
};

function MergeAtRoot() {
  useCartMerge();
  return null;
}

const start = (entry) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tree = () => (
    <QueryClientProvider client={queryClient}>
      <CartProvider>
        <MergeAtRoot />
        <MemoryRouter initialEntries={[entry]}>
          <CheckoutProvider>
            <Routes>
              <Route path="/checkout/address" element={<CheckoutAddressPage />} />
              <Route path="/payment-failed" element={<PaymentFailedPage />} />
              <Route path="/order-success/:id" element={<p>Order placed</p>} />
              <Route path="/cart" element={<p>Cart page</p>} />
            </Routes>
          </CheckoutProvider>
        </MemoryRouter>
      </CartProvider>
    </QueryClientProvider>
  );
  const view = render(tree());
  return () => view.rerender(tree());
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  window.sessionStorage.clear();
  productsApi.listProducts.mockResolvedValue({ items: [], total: 0 });
  cartApi.getCart.mockResolvedValue({ items: [], pricing: { subtotal: 0, total: 0 } });
  auth.current = { isAuthenticated: false, token: "", user: null };
});

describe("signing in at checkout", () => {
  const signInWith = async (merge) => {
    window.localStorage.setItem(CART_KEY, JSON.stringify([guestLine]));
    cartApi.mergeCartRemote.mockImplementation(merge);
    const rerender = start("/checkout/address");
    auth.current = { isAuthenticated: true, token: "", user: null };
    rerender();
    expect(screen.queryByText("Cart page")).toBeNull();
    auth.current = { isAuthenticated: true, token: "tok", user: null };
    rerender();
    // The new account's empty cart has arrived; the items are still on their way.
    await waitFor(() => expect(cartApi.getCart).toHaveBeenCalled());
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
  };

  it("keeps a new customer at checkout while their cart moves into the account", async () => {
    let finishMerge;
    await signInWith(() => new Promise((resolve) => (finishMerge = resolve)));
    expect(screen.queryByText("Cart page")).toBeNull();

    cartApi.getCart.mockResolvedValue(serverCart);
    await act(async () => finishMerge({ ...serverCart, clamped: [] }));
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));

    expect(screen.queryByText("Cart page")).toBeNull();
    expect(screen.getByText("Address form")).toBeTruthy();
    expect(screen.getByText("1 item")).toBeTruthy();
    expect(JSON.parse(window.localStorage.getItem(CART_KEY))).toEqual([]);
  });

  it("doesn't wait forever when the cart can't be moved", async () => {
    await signInWith(() => Promise.reject(new Error("offline")));
    await waitFor(() => expect(screen.getByText("Cart page")).toBeTruthy());
  });
});

describe("retrying a failed payment", () => {
  const retry = async (isBuyNow) => {
    window.localStorage.setItem(CART_KEY, JSON.stringify([guestLine]));
    storeBuyNowSession({ productId: "pads", quantity: 1 });
    openRazorpayCheckout.mockImplementation(async ({ onVerified }) => onVerified({ orderId: "EE-1" }));
    const order = { orderId: "EE-1", razorpayOrderId: "order_1", price: 540 };
    start({ pathname: "/payment-failed", state: { orderResponse: { order }, isBuyNow, designIds: [] } });
    fireEvent.click(screen.getByRole("button", { name: /Retry Payment/ }));
    await screen.findByText("Order placed");
  };

  it("leaves the cart alone when the purchase was a Buy Now", async () => {
    await retry(true);
    expect(JSON.parse(window.localStorage.getItem(CART_KEY))).toHaveLength(1);
    expect(loadBuyNowSession()).toBeNull();
  });

  it("empties the cart when the cart was bought", async () => {
    await retry(false);
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem(CART_KEY))).toEqual([]));
    expect(loadBuyNowSession()).not.toBeNull();
  });
});
