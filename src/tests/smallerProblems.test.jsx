import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import OrderSummaryCard from "../components/cart/OrderSummaryCard";
import OrdersPage from "../pages/OrdersPage";
import ProductDetailPage from "../pages/ProductDetailPage";
import { totalsRows } from "../../server/services/email/templates/layout.js";
import { canUndoCash, isCashDue, orderMoney } from "../../admin-app/src/lib/orderMoney";
import { request } from "../lib/api";

const api = vi.hoisted(() => ({ getCustomerOrders: vi.fn(), getProduct: vi.fn() }));
vi.mock("../api/ordersApi", async (load) => ({ ...(await load()), getCustomerOrders: api.getCustomerOrders }));
vi.mock("../api/productsApi", async (load) => ({
  ...(await load()),
  getProduct: api.getProduct,
  listProducts: async () => ({ items: [], total: 0 }),
}));
vi.mock("../context/UserAuthContext", () => ({ useUserAuth: () => ({ isAuthenticated: true, token: "t" }) }));
vi.mock("../hooks/useCart", () => ({ useCart: () => ({ addToCart: vi.fn(), items: [], cartItemIds: new Set() }) }));

const show = (page, path, at) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 1 } } })}>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route path={path} element={page} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => vi.resetAllMocks());

describe("when the server can't be reached", () => {
  const outage = new Error("We couldn't reach the shop just now.");

  it("My Orders doesn't claim there are no orders, and can try again", async () => {
    api.getCustomerOrders.mockRejectedValueOnce(outage).mockResolvedValueOnce({ orders: [] });
    show(<OrdersPage />, "/account/orders", "/account/orders");
    expect(await screen.findByText("We couldn't load your orders")).toBeInTheDocument();
    expect(screen.queryByText("No orders yet")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No orders yet")).toBeInTheDocument();
  });

  it("a product page says so, and says 'not found' only for a real 404", async () => {
    api.getProduct.mockRejectedValue(outage);
    const { unmount } = show(<ProductDetailPage />, "/products/:productId", "/products/mug");
    expect(await screen.findByText("We couldn't load this product")).toBeInTheDocument();
    unmount();

    api.getProduct.mockRejectedValue(Object.assign(new Error("Product not found."), { status: 404 }));
    show(<ProductDetailPage />, "/products/:productId", "/products/mug");
    expect(await screen.findByText("Product not found")).toBeInTheDocument();
  });

  it("the message is written for a customer", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(request("/products")).rejects.toThrow(/^We couldn't reach the shop just now\. Please check your internet/);
    vi.unstubAllGlobals();
  });
});

describe("the price breakdown adds up", () => {
  const numberIn = (text) => Number(text.replace(/[^\d.]/g, "")) * (text.includes("-") ? -1 : 1);

  it("at checkout", () => {
    render(
      <MemoryRouter>
        <OrderSummaryCard
          itemCount={1}
          canCheckout
          isAuthenticated
          onCheckout={vi.fn()}
          pricing={{ subtotal: 400, discount: 100, couponCode: "TEN", couponDiscount: 40, platformFee: 0, tax: 18, shipping: 50, total: 428, savings: 140 }}
        />
      </MemoryRouter>,
    );
    const amount = (label) => numberIn(screen.getByText(label).nextSibling.textContent);
    expect(amount("MRP total") + amount("Discount")).toBe(amount("Subtotal"));
    expect(amount("Subtotal") + amount("Coupon (TEN)") + amount("Tax") + amount("Shipping")).toBe(428);
  });

  it("in emails", () => {
    const rows = Object.fromEntries(
      totalsRows({ subtotal: 400, discountTotal: 100, couponCode: "TEN", couponDiscount: 40, taxAmount: 18, shippingCharge: 0 }),
    );
    expect(rows).toEqual({ "MRP total": 500, Discount: -100, Subtotal: 400, "Coupon (TEN)": -40, Tax: 18, Shipping: "Free" });
  });
});

describe("admin money", () => {
  const order = (orderStatus, paymentStatus, paymentMethod = "cod", price = 100) => ({ orderStatus, paymentStatus, paymentMethod, price });

  it("counts paid orders that stand, and cash still to collect", () => {
    expect(
      orderMoney([
        order("Delivered", "Paid"),
        order("Placed", "Paid", "upi", 250),
        order("Shipped", "Pending", "cod", 40),
        order("Cancelled", "Paid", "upi", 999),
        order("Refunded", "Refunded", "upi", 999),
        order("Cancelled", "Pending", "cod", 999),
        order("PaymentPending", "Pending", "upi", 999),
      ]),
    ).toEqual({ received: 350, toCollect: 40 });
  });

  it("offers the cash button only for cash orders that stand", () => {
    expect(isCashDue(order("Delivered", "Pending"))).toBe(true);
    expect(isCashDue(order("Cancelled", "Pending"))).toBe(false);
    expect(isCashDue(order("Placed", "Pending", "upi"))).toBe(false);
    expect(canUndoCash(order("Delivered", "Paid"))).toBe(true);
    expect(canUndoCash(order("Placed", "Paid", "upi"))).toBe(false);
  });
});
