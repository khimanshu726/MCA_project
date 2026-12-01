import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { TEMPLATES, getTemplateForProduct } from "../customizer/templates.js";
import { designToSide, designsForTemplate } from "../customizer/designLibrary.js";
import StudioAppBar from "../customizer/components/studio/StudioAppBar.jsx";
import OptionField from "../customizer/components/studio/OptionField.jsx";
import ProductContext from "../customizer/components/studio/ProductContext.jsx";
import LayersPanel from "../customizer/components/LayersPanel.jsx";
import MyDesignsPanel from "../customizer/components/studio/MyDesignsPanel.jsx";
import Slider from "../components/ui/Slider.jsx";
import { createInitialState } from "../customizer/state/editorReducer.js";

vi.mock("../context/UserAuthContext", () => ({
  useUserAuth: () => ({
    isAuthenticated: false,
    isLoading: false,
    signInWithPhoneOtp: vi.fn(),
    prepareSignIn: vi.fn(),
    completeSignIn: vi.fn(),
    primeAuthenticatedSession: vi.fn(),
    sessionEndedReason: null,
    clearSessionEndedReason: vi.fn(),
    signInCustomerWithGoogle: vi.fn(),
  }),
}));

vi.mock("../hooks/useDesigns.js", () => ({
  useDesigns: () => ({ designs: [], isLoading: false, isAuthenticated: false }),
}));

const { default: UserLoginPage } = await import("../pages/UserLoginPage.jsx");

const appBarProps = {
  projectName: "My card",
  onProjectNameChange: vi.fn(),
  onBack: vi.fn(),
  sides: [{ id: "front", label: "Front" }],
  activeSideId: "front",
  onSideChange: vi.fn(),
  canUndo: true,
  canRedo: true,
  onUndo: vi.fn(),
  onRedo: vi.fn(),
  isDirty: true,
  isPersisting: false,
  isExporting: false,
  onPreview: vi.fn(),
  onSave: vi.fn(),
  onAddToCart: vi.fn(),
  onBuyNow: vi.fn(),
  isAuthenticated: false,
  draftSavedAt: Date.now(),
};

describe("help inside the studio", () => {
  it("puts a WhatsApp help link in the studio's top bar", () => {
    render(<StudioAppBar {...appBarProps} helpUrl="https://wa.me/910000000000?text=hi" onSignIn={vi.fn()} />);
    const link = screen.getByRole("link", { name: /Need help\? Chat with us on WhatsApp/ });
    expect(link.getAttribute("href")).toBe("https://wa.me/910000000000?text=hi");
    expect(link.getAttribute("target")).toBe("_blank");
  });

  it("offers a quick phone sign-in to keep a guest's design", () => {
    const onSignIn = vi.fn();
    render(<StudioAppBar {...appBarProps} onSignIn={onSignIn} />);
    fireEvent.click(screen.getByRole("button", { name: "Sign in with your phone to keep it" }));
    expect(onSignIn).toHaveBeenCalled();
  });
});

describe("every control has a name", () => {
  it("names a slider after what it changes, not 'Value'", () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    render(<Slider label="Letter spacing" value={0} min={0} max={1} step={0.1} />);
    expect(screen.getByRole("slider", { name: "Letter spacing" })).toBeInTheDocument();
    expect(screen.queryByRole("slider", { name: "Value" })).not.toBeInTheDocument();
  });

  it("names the Paper dropdown with its label and current choice", () => {
    const option = { id: "paper", label: "Paper", values: ["350 GSM Matte", "350 GSM Gloss", "Textured Ivory"] };
    render(<OptionField option={option} value="350 GSM Matte" onChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Paper: 350 GSM Matte" })).toBeInTheDocument();
  });

  it("names the product card in the side panel", () => {
    const template = getTemplateForProduct({ id: "p", name: "Classic Visiting Card", category: "Visiting Cards" });
    render(
      <ProductContext
        product={{ id: "p", name: "Classic Visiting Card", price: 2, images: [] }}
        template={template}
        design={createInitialState({ template, productId: "p" }).design}
        quantity={100}
        onQuantityChange={vi.fn()}
        actions={{ setOption: vi.fn() }}
        onOpenProductPicker={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Classic Visiting Card: change product" })).toBeInTheDocument();
  });

  it("shows each layer's name and names its buttons after it", () => {
    const actions = {
      selectLayer: vi.fn(),
      updateLayer: vi.fn(),
      reorderLayer: vi.fn(),
      duplicateLayer: vi.fn(),
      removeLayer: vi.fn(),
    };
    const layers = [
      { id: "a", name: "Shop name", type: "text" },
      { id: "b", name: "Phone", type: "text" },
    ];
    render(<LayersPanel layers={layers} selectedLayerId="b" actions={actions} />);

    fireEvent.click(screen.getByRole("button", { name: "Select Shop name" }));
    expect(actions.selectLayer).toHaveBeenCalledWith("a");
    fireEvent.click(screen.getByRole("button", { name: "Hide Shop name" }));
    expect(actions.updateLayer).toHaveBeenCalledWith("a", { hidden: true });
    expect(screen.getByRole("button", { name: "Lock Phone" })).toBeInTheDocument();
    // Move / duplicate / delete only for the selected layer, so names fit.
    expect(screen.getAllByRole("button", { name: "Delete" })).toHaveLength(1);
    expect(screen.getByText("Shop name")).toBeInTheDocument();
  });
});

describe("ready-made designs for every product", () => {
  it("gives every print template at least two designs", () => {
    for (const template of Object.values(TEMPLATES)) {
      expect({ id: template.id, count: designsForTemplate(template).length >= 2 }).toEqual({
        id: template.id,
        count: true,
      });
    }
  });

  it("lays a calendar month out in weekday columns with the right dates", () => {
    const template = TEMPLATES["calendar-page"];
    const design = designsForTemplate(template).find((d) => d.id === "calendar-school");
    const { layers } = designToSide(design, template);
    // 1 January 2027 is a Friday, so Sunday's column starts on the 3rd.
    const sunday = layers.find((layer) => layer.type === "text" && layer.text.startsWith("\n3\n"));
    expect(sunday.text).toBe("\n3\n10\n17\n24\n31");
    expect(layers.some((layer) => layer.text === "1\n8\n15\n22\n29\n")).toBe(true);
  });
});

describe("quick phone sign-in from the studio", () => {
  const renderLogin = (state) =>
    render(
      <MemoryRouter initialEntries={[{ pathname: "/login", state }]}>
        <Routes>
          <Route path="/login" element={<UserLoginPage />} />
        </Routes>
      </MemoryRouter>,
    );

  it("puts the phone number first when the studio sends someone to sign in", () => {
    renderLogin({ from: "/customize/classic-card", method: "phone" });
    expect(screen.getByText("Keep your design on every device")).toBeInTheDocument();
    const phone = screen.getByLabelText("Phone Number");
    const email = screen.getByLabelText("Email Address");
    // Phone field comes before the email field in the page order.
    expect(phone.compareDocumentPosition(email) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getAllByLabelText("Phone Number")).toHaveLength(1);
  });

  it("keeps the usual order for an ordinary login", () => {
    renderLogin(undefined);
    expect(screen.getByText("Login to your account")).toBeInTheDocument();
    const phone = screen.getByLabelText("Phone Number");
    const email = screen.getByLabelText("Email Address");
    expect(email.compareDocumentPosition(phone) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("brings a guest back to their design after signing in from My Designs", () => {
    render(
      <MemoryRouter initialEntries={["/customize/classic-card"]}>
        <Routes>
          <Route path="/customize/:id" element={<MyDesignsPanel />} />
          <Route path="/login" element={<LoginProbe />} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("link", { name: "Sign in with phone" }));
    const probe = screen.getByTestId("login-state");
    expect(within(probe).getByText('{"from":"/customize/classic-card","method":"phone"}')).toBeInTheDocument();
  });
});

import { useLocation } from "react-router-dom";
function LoginProbe() {
  const location = useLocation();
  return <p data-testid="login-state">{JSON.stringify(location.state)}</p>;
}
