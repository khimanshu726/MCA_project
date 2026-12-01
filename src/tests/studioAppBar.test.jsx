import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import StudioAppBar from "../customizer/components/studio/StudioAppBar";

const renderBar = (props = {}) =>
  render(
    <StudioAppBar
      projectName="My card"
      onProjectNameChange={vi.fn()}
      onBack={vi.fn()}
      sides={[{ id: "front", label: "Front" }]}
      activeSideId="front"
      onSideChange={vi.fn()}
      canUndo
      canRedo
      onUndo={vi.fn()}
      onRedo={vi.fn()}
      isDirty={false}
      isPersisting={false}
      isExporting={false}
      onPreview={vi.fn()}
      onSave={vi.fn()}
      onAddToCart={vi.fn()}
      onBuyNow={vi.fn()}
      {...props}
    />,
  );

describe("StudioAppBar", () => {
  // On phones the Preview / Add to cart / Save text is hidden and only the
  // icon shows; without an aria-label those buttons announced nothing.
  it("names every button, including the ones that are icon-only on phones", () => {
    renderBar();

    for (const name of ["Back", "Undo", "Redo", "Save", "Preview", "Add to cart", "Buy now"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    const unnamed = screen.getAllByRole("button").filter((button) => !button.getAttribute("aria-label") && !button.textContent.trim());
    expect(unnamed).toHaveLength(0);
  });

  it("names the Add to cart button while the design is being prepared", () => {
    renderBar({ isExporting: true });
    expect(screen.getByRole("button", { name: "Preparing your design" })).toBeInTheDocument();
  });

  it("gives the toolbar buttons a 44px height and a visible label on phones", () => {
    renderBar();
    for (const name of ["Undo", "Redo", "Back", "Save", "Preview"]) {
      const button = screen.getByRole("button", { name });
      expect(button.className).toMatch(/max-lg:h-11/);
      expect(button.className).toMatch(/shrink-0/);
      expect(button.textContent).toContain(name);
    }
  });

  it("moves Add to cart and Buy now to the buy bar below desktop width", () => {
    renderBar();
    for (const name of ["Add to cart", "Buy now"]) {
      expect(screen.getByRole("button", { name }).className).toMatch(/max-lg:hidden/);
    }
  });

  it("says where a guest's design is kept, and offers sign-in", () => {
    renderBar({ isDirty: true, isAuthenticated: false, draftSavedAt: Date.now(), onSignIn: vi.fn() });
    expect(screen.getByText(/Saved on this device/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in with your phone to keep it" })).toBeInTheDocument();
    expect(screen.queryByText(/^Saving…$/)).not.toBeInTheDocument();
  });

  it("shows the real server save state for a signed-in customer", () => {
    const { rerender } = renderBar({ isAuthenticated: true, saveStatus: "saving" });
    expect(screen.getByText(/Saving…/)).toBeInTheDocument();
    rerender(
      <StudioAppBar
        projectName="My card"
        onProjectNameChange={vi.fn()}
        onBack={vi.fn()}
        sides={[{ id: "front", label: "Front" }]}
        activeSideId="front"
        onSideChange={vi.fn()}
        onUndo={vi.fn()}
        onRedo={vi.fn()}
        isDirty={false}
        isPersisting={false}
        isExporting={false}
        onPreview={vi.fn()}
        onSave={vi.fn()}
        onAddToCart={vi.fn()}
        onBuyNow={vi.fn()}
        isAuthenticated
        saveStatus="error"
      />,
    );
    expect(screen.getByText(/Not saved/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
