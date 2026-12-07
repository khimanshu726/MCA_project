import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expandSearchTerms } from "../../server/utils/searchSynonyms.js";
import { estimateDelivery, productionDays, transitForPincode } from "../utils/deliveryEstimate";
import { computePricing } from "../utils/pricingCore";
import { asPickupPricing, computeClientCartPricing, PRICING_DEFAULTS } from "../utils/pricing";
import { formatCardDetails, getCardDetails, setCardDetails } from "../utils/cardDetails";
import { productPath } from "../utils/productPath";
import { parentCategory } from "../data";
import CardDetailsForm from "../components/CardDetailsForm";
import DeliveryEstimate from "../components/DeliveryEstimate";
import ShippingPage from "../pages/info/ShippingPage";
import RefundPage from "../pages/info/RefundPage";

vi.mock("../components/AddToCartButton", () => ({ default: () => <button type="button">Add to cart</button> }));
vi.mock("../components/ui/WishlistButton", () => ({ default: () => null }));
const { default: ProductCard } = await import("../components/ProductCard");

describe("search understands local words", () => {
  it.each([
    ["shadi card", "wedding"],
    ["vivah", "wedding"],
    ["nimantran patra", "invitation"],
    ["शादी कार्ड", "wedding"],
    ["flex", "banner"],
    ["bill book", "bill book"],
    ["I card", "ID card"],
  ])("%s also searches for %s", (query, term) => {
    expect(expandSearchTerms(query)).toContain(term);
  });

  it("keeps the query as typed first and adds nothing for an ordinary word", () => {
    expect(expandSearchTerms("Classic")).toEqual(["Classic"]);
    expect(expandSearchTerms("shadi card")[0]).toBe("shadi card");
    expect(expandSearchTerms("  ")).toEqual([]);
  });
});

describe("delivery estimate by pincode", () => {
  it("knows Purnia, the rest of Bihar and the rest of India", () => {
    expect(transitForPincode("854301")).toMatchObject({ area: "Purnia", min: 1, max: 1 });
    expect(transitForPincode("800001")).toMatchObject({ area: "Bihar", min: 2, max: 4 });
    expect(transitForPincode("110001")).toMatchObject({ area: "India", min: 4, max: 7 });
    expect(transitForPincode("12345")).toBeNull();
    expect(transitForPincode("012345")).toBeNull();
  });

  it("reads production days from how admins type lead times", () => {
    expect(productionDays("Ready in 3-5 days")).toEqual([3, 5]);
    expect(productionDays("6")).toEqual([6, 6]);
    expect(productionDays("")).toEqual([3, 5]);
  });

  it("adds production (skipping Sundays) and transit", () => {
    // Monday 7 Dec 2026, 3-5 working days, then 4-7 days to Delhi.
    const estimate = estimateDelivery("110001", "Ready in 3-5 days", new Date(2026, 11, 7));
    expect(estimate.readyBy.toDateString()).toBe(new Date(2026, 11, 12).toDateString()); // Sat
    expect(estimate.from.toDateString()).toBe(new Date(2026, 11, 14).toDateString()); // Thu 10 + 4
    expect(estimate.to.toDateString()).toBe(new Date(2026, 11, 19).toDateString()); // Sat 12 + 7
  });

  it("shows the window and the free pickup date after a pincode is checked", () => {
    render(<DeliveryEstimate product={{ id: "p", leadTime: "Ready in 3-5 days" }} />);
    fireEvent.change(screen.getByLabelText(/Check delivery/), { target: { value: "854301" } });
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(screen.getByText(/Delivered to 854301 by/)).toBeInTheDocument();
    expect(screen.getByText(/pick it up free from our shop/)).toBeInTheDocument();
  });

  it("asks for a real pincode", () => {
    render(<DeliveryEstimate product={{ id: "q", leadTime: "4" }} />);
    fireEvent.change(screen.getByLabelText(/Check delivery/), { target: { value: "123" } });
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(screen.getByText("Enter a 6-digit pincode.")).toBeInTheDocument();
  });
});

describe("no platform fee, and free pickup", () => {
  const items = [{ price: 79, quantity: 2 }];

  it("charges no platform fee by default", () => {
    expect(PRICING_DEFAULTS.platformFee).toBe(0);
    expect(computeClientCartPricing(items).platformFee).toBe(0);
  });

  it("drops shipping for pickup, on the server's math and the browser's", () => {
    const config = { ...PRICING_DEFAULTS };
    const delivered = computePricing(items, null, config);
    const picked = computePricing(items, null, config, { pickup: true });
    expect(delivered.shipping).toBe(120);
    expect(picked.shipping).toBe(0);
    expect(picked.total).toBeCloseTo(delivered.total - 120, 2);
    expect(asPickupPricing(delivered)).toMatchObject({ shipping: 0, total: picked.total, savings: picked.savings });
  });

  it("doesn't count free shipping as a saving when nothing is shipped", () => {
    const big = [{ price: 600, quantity: 2 }];
    const config = { ...PRICING_DEFAULTS };
    const delivered = computePricing(big, null, config);
    const picked = computePricing(big, null, config, { pickup: true });
    expect(delivered.savings).toBe(120);
    expect(picked.savings).toBe(0);
    expect(asPickupPricing(delivered).savings).toBe(0);
  });
});

describe("wedding card details", () => {
  it("turns the form into one line for the order", () => {
    expect(
      formatCardDetails({
        names: "Aarav & Diya",
        date: "2027-02-12",
        venue: "Hotel Sunrise, Purnia",
        language: "Hindi",
        addOns: ["Sweet-box stickers"],
        notes: "",
      }),
    ).toBe("Names: Aarav & Diya · Date: 12 Feb 2027 · Venue: Hotel Sunrise, Purnia · Language: Hindi · Add-ons: Sweet-box stickers");
    expect(formatCardDetails(null)).toBe("");
  });

  it("keeps only known languages and add-ons", () => {
    setCardDetails("card-x", { names: "A", language: "French", addOns: ["Free car", "Sweet-box stickers"] });
    expect(getCardDetails("card-x")).toMatchObject({ language: "", addOns: ["Sweet-box stickers"] });
  });

  it("saves what the customer types", () => {
    render(<CardDetailsForm product={{ id: "card-y" }} />);
    fireEvent.change(screen.getByLabelText("Names on the card"), { target: { value: "Riya & Karan" } });
    fireEvent.click(screen.getByLabelText("Guest names printed on envelopes"));
    expect(getCardDetails("card-y")).toMatchObject({
      names: "Riya & Karan",
      addOns: ["Guest names printed on envelopes"],
    });
    expect(screen.getByText(/Saved for your proof/)).toBeInTheDocument();
  });
});

describe("readable product addresses and categories", () => {
  it("uses the slug when there is one", () => {
    expect(productPath({ id: "9f73-uuid", slug: "rajwada-om-wedding-card" })).toBe("/products/rajwada-om-wedding-card");
    expect(productPath({ id: "classic-card" })).toBe("/products/classic-card");
  });

  it("files Stationery and Wedding Cards under menu categories", () => {
    expect(parentCategory("Stationery")).toBe("Institutional Supplies");
    expect(parentCategory("Wedding Cards")).toBe("Invitations");
  });
});

describe("simplified product card", () => {
  it("shows the name as a link, the price for the minimum order and one button", () => {
    render(
      <MemoryRouter>
        <ProductCard
          product={{
            id: "classic-card",
            slug: "classic-visiting-card",
            name: "Classic Visiting Card",
            price: 18,
            minimumOrderQty: 100,
            stock: 1000,
            description: "350 gsm",
            images: [],
          }}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: "Classic Visiting Card" }).getAttribute("href")).toBe(
      "/products/classic-visiting-card",
    );
    expect(screen.getByText(/from/).textContent).toMatch(/from ₹18 each · min 100/);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByText("350 gsm")).not.toBeInTheDocument();
    expect(screen.queryByText("In stock")).not.toBeInTheDocument();
  });
});

describe("shipping and refund pages", () => {
  it("states charges, times and free pickup", () => {
    render(
      <MemoryRouter>
        <ShippingPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Shipping and pickup" })).toBeInTheDocument();
    expect(screen.getByText(/Delivery is ₹120 per order, and free on orders of ₹1,000 or more/)).toBeInTheDocument();
    expect(screen.getByText(/Rest of Bihar: 2–4 days/)).toBeInTheDocument();
  });

  it("states when you can cancel and how refunds are paid", () => {
    render(
      <MemoryRouter>
        <RefundPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Refunds and cancellations" })).toBeInTheDocument();
    expect(screen.getByText(/before printing begins/)).toBeInTheDocument();
    expect(screen.getByText(/5–7 working days/)).toBeInTheDocument();
  });
});

describe("the shop's GSTIN", () => {
  it("is a valid Bihar GSTIN", async () => {
    const { BUSINESS } = await import("../config/business");
    const { validateGstin } = await import("../utils/gst");
    const result = validateGstin(BUSINESS.gstin);
    expect(result.valid).toBe(true);
    expect(result.stateCode).toBe("10");
  });

  it("is shown in the footer", async () => {
    const { default: SiteFooter } = await import("../components/SiteFooter");
    render(
      <MemoryRouter>
        <SiteFooter />
      </MemoryRouter>,
    );
    expect(screen.getByText(/GSTIN 10ADTPM9552H1Z8/)).toBeInTheDocument();
  });
});

describe("address and hours match the Google Business Profile", () => {
  it("uses Google's address and Mon–Sat 9 AM – 7 PM", async () => {
    const { BUSINESS } = await import("../config/business");
    expect(BUSINESS.addressDisplay).toBe("Bihar Press, Maheshkhunt - Madhepura - Purnia Rd, Madhubani, Purnia, Bihar 854301");
    expect(BUSINESS.address).toMatchObject({ locality: "Purnia", postalCode: "854301" });
    expect(BUSINESS.openingDays).toEqual(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]);
    expect([BUSINESS.opens, BUSINESS.closes, BUSINESS.hoursDisplay]).toEqual(["09:00", "19:00", "Mon–Sat, 9 AM – 7 PM"]);
  });
});
