import { describe, expect, it, vi, afterEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import QuantitySelector from "../components/ui/QuantitySelector";
import CartAddedNotice, { announceCartAdd } from "../components/CartAddedNotice";
import WhatsAppButton from "../components/WhatsAppButton";
import OrderSummaryCard from "../components/cart/OrderSummaryCard";
import ScrollToTop from "../components/ScrollToTop";
import { categoryLabel, occasionListing, occasions } from "../data";

afterEach(() => vi.restoreAllMocks());

describe("quantity below the minimum", () => {
  it("says why the number changed", () => {
    const onChange = vi.fn();
    render(<QuantitySelector value={10} onChange={onChange} min={10} max={500} ariaLabel="Quantity" />);
    const input = screen.getByRole("textbox", { name: "Quantity" });
    fireEvent.change(input, { target: { value: "3" } });
    fireEvent.blur(input);
    expect(screen.getByRole("status")).toHaveTextContent("Minimum order is 10");
    expect(input).toHaveValue("10");
  });

  it("says nothing for an allowed amount", () => {
    render(<QuantitySelector value={10} onChange={vi.fn()} min={10} max={500} ariaLabel="Quantity" />);
    const input = screen.getByRole("textbox", { name: "Quantity" });
    fireEvent.change(input, { target: { value: "40" } });
    fireEvent.blur(input);
    expect(screen.getByRole("status")).toHaveTextContent("");
  });
});

describe("added-to-cart confirmation", () => {
  it("shows the product and a View cart link after an add", () => {
    render(
      <MemoryRouter>
        <CartAddedNotice />
      </MemoryRouter>,
    );
    act(() => announceCartAdd({ name: "Classic Visiting Card" }));
    expect(screen.getByText("Added to cart")).toBeInTheDocument();
    expect(screen.getByText("Classic Visiting Card")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View cart" }).getAttribute("href")).toBe("/cart");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText("Added to cart")).not.toBeInTheDocument();
  });
});

describe("floating WhatsApp button", () => {
  it.each([
    ["/cart", false],
    ["/checkout/address", false],
    ["/products", true],
  ])("on %s is shown: %s", (path, shown) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <WhatsAppButton />
      </MemoryRouter>,
    );
    expect(Boolean(screen.queryByRole("link", { name: /WhatsApp/ }))).toBe(shown);
  });
});

describe("cart summary before a delivery choice", () => {
  const pricing = { subtotal: 158, discount: 0, couponDiscount: 0, platformFee: 0, tax: 7.9, shipping: 120, total: 285.9, savings: 0 };

  it("leaves shipping to checkout and totals before shipping", () => {
    render(
      <MemoryRouter>
        <OrderSummaryCard pricing={pricing} itemCount={1} onCheckout={vi.fn()} canCheckout shippingAtCheckout />
      </MemoryRouter>,
    );
    expect(screen.getByText("At checkout (free pickup available)")).toBeInTheDocument();
    expect(screen.getByText("Total before shipping")).toBeInTheDocument();
    expect(screen.getByText("₹166")).toBeInTheDocument();
  });
});

describe("shop by occasion", () => {
  it("opens a listing of the right categories for each occasion", () => {
    expect(occasionListing("shop-opening").categories).toEqual(["Banners", "Visiting Cards", "Business Stationery", "Labels & Packaging"]);
    expect(occasionListing("festivals").categories).toContain("Photo Gifts");
    expect(occasionListing("corporate").categories).toContain("Clothing & Merchandise");
    expect(occasionListing("nope")).toBeNull();
    for (const occasion of occasions) expect(occasion.to).toBeTruthy();
  });
});

describe("one name per category", () => {
  it("calls visiting cards Visiting Cards everywhere", () => {
    expect(categoryLabel("Visiting Cards")).toBe("Visiting Cards");
    expect(categoryLabel("Labels & Packaging")).toBe("Packaging");
    expect(categoryLabel("Clothing & Merchandise")).toBe("Merchandise");
  });
});

describe("links to a section of a page", () => {
  it("scrolls to the section once it appears, even if it renders late", async () => {
    const scrollIntoView = vi.fn();
    const target = { scrollIntoView };
    let calls = 0;
    vi.spyOn(document, "getElementById").mockImplementation(() => (++calls > 2 ? target : null));
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => setTimeout(callback, 0));
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => clearTimeout(id));
    render(
      <MemoryRouter initialEntries={["/contact#bulk"]}>
        <ScrollToTop />
      </MemoryRouter>,
    );
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledWith({ block: "start", behavior: "instant" }));
  });
});
