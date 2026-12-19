import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useProducts } from "../hooks/useProducts";
import { weddingCardsPage } from "../config/weddingCardsPage.js";
import WeddingCardsPage from "../pages/WeddingCardsPage.jsx";

vi.mock("../hooks/useProducts", () => ({ useProducts: vi.fn() }));
vi.mock("../components/ProductCard", () => ({ default: ({ product }) => <article>{product.name}</article> }));

const renderPage = () =>
  render(
    <MemoryRouter>
      <WeddingCardsPage />
    </MemoryRouter>,
  );

describe("wedding card printing page", () => {
  it("shows the designs, the steps and the questions", () => {
    useProducts.mockReturnValue({ data: { items: [{ id: "w1", name: "Red Card", images: [] }] }, isLoading: false });
    renderPage();

    expect(useProducts).toHaveBeenCalledWith(expect.objectContaining({ categories: ["Invitations", "Wedding Cards"] }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Wedding card printing in Purnia");
    expect(screen.getByText("Red Card")).toBeInTheDocument();
    for (const step of weddingCardsPage.steps) expect(screen.getByText(step.title)).toBeInTheDocument();
    for (const { q } of weddingCardsPage.questions) expect(screen.getByRole("heading", { name: q })).toBeInTheDocument();
  });

  it("offers a retry when the designs can't be loaded", () => {
    useProducts.mockReturnValue({ data: undefined, isLoading: false, isError: true, refetch: vi.fn() });
    renderPage();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});
