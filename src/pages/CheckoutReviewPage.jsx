import { useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Store, Truck } from "lucide-react";
import OrderNotesCard from "../components/OrderNotesCard";
import PaymentSelector from "../components/PaymentSelector";
import OrderSummaryCard from "../components/cart/OrderSummaryCard";
import CheckoutProgress from "../components/checkout/CheckoutProgress";
import ResponsiveImage from "../components/ResponsiveImage";
import Toast from "../components/ui/Toast";
import { currencyFormatter } from "../components/ui/PriceDisplay";
import { useCheckout } from "../context/CheckoutContext";
import { useCheckoutSource } from "../hooks/useCheckoutSource";
import QuantitySelector from "../components/ui/QuantitySelector";
import { useUserAuth } from "../context/UserAuthContext";
import { useToast } from "../hooks/useToast";
import { createOrder, createRazorpayOrder } from "../lib/api";
import { buildOrderFormData } from "../utils/checkout";
import { asPickupPricing } from "../utils/pricing";
import { BUSINESS } from "../config/business";
import { usePersonalPhotoMap } from "../utils/personalPhotos";
import PhotoCapsule from "../components/PhotoCapsule";
import { openRazorpayCheckout } from "../utils/razorpayCheckout";
import { validateCheckoutFile } from "../utils/orderValidation";
import { MAX_DESIGN_FILES, designFilesForOrder, removeCheckoutDesigns } from "../customizer/checkoutDesigns";
import { useCart } from "../hooks/useCart";
import { useCheckoutDesigns } from "../hooks/useCheckoutDesigns";
import StudioDesignsCard from "../components/checkout/StudioDesignsCard";
import Seo from "../components/Seo";

function ReviewLineItem({ item, photoProduct }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-ink-100 bg-white p-3">
      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-ink-50">
        <ResponsiveImage src={item.images?.[0]} alt={item.name} aspectClassName="ratio-square" width={56} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink-900">{item.name}</p>
        <p className="text-xs text-ink-500">Qty {item.quantity}</p>
      </div>
      <p className="text-sm font-semibold text-ink-900">{currencyFormatter.format(item.price * item.quantity)}</p>
      {/* A personalised line shows its photo and lets the customer add or change it here. */}
      {photoProduct ? (
        <div className="flex w-full justify-end">
          <PhotoCapsule product={photoProduct} />
        </div>
      ) : null}
    </div>
  );
}

function CheckoutReviewPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {
    items,
    cartItems,
    pricing: sourcePricing,
    isAuthenticated,
    isLoading,
    isError,
    refetch,
    isRefetching,
    clearSource,
    applyCoupon,
    removeCoupon,
    isApplyingCoupon,
    isBuyNow,
    emptyRedirect,
    quantity,
    setQuantity,
    minQuantity,
    maxQuantity,
    quantityStep,
    isMissing: sourceIsMissing,
    isOutOfStock: sourceIsOutOfStock,
    exceedsStock,
    priceChanged,
    customization,
  } = useCheckoutSource();
  const { updateQuantity } = useCart();
  const { user, token } = useUserAuth();
  const { toast, pushToast, dismiss } = useToast();
  const {
    addressState,
    paymentMethod,
    setPaymentMethod,
    deliveryMethod,
    setDeliveryMethod,
    customInstructions,
    setCustomInstructions,
    designFile,
    setDesignFile,
    fileError,
    setFileError,
  } = useCheckout();

  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [orderMessage, setOrderMessage] = useState("");
  // Once an order is placed, clearSource() empties the source and re-renders
  // this page a beat before the navigate("/order-success") below actually
  // takes effect — without this flag, the empty-cart guard fires first and
  // redirects to /cart, clobbering the intended navigation.
  const [hasCompletedOrder, setHasCompletedOrder] = useState(false);

  // Designs made in the studio go with the order by themselves.
  const {
    designs: storedDesigns,
    isLoading: isLoadingDesigns,
    removeDesign,
  } = useCheckoutDesigns({ isBuyNow, buyNowKey: customization?.designKey });

  const activeItems = useMemo(() => items.filter((item) => !item.savedForLater), [items]);
  const purchasableCartItems = useMemo(
    () =>
      cartItems.filter((item) =>
        activeItems.some((entry) => entry.productId === item.id && !entry.isOutOfStock && !entry.isMissing),
      ),
    [cartItems, activeItems],
  );

  // Only the designs of what is being bought: a line that is saved for later or
  // sold out keeps its design for next time.
  const designs = storedDesigns.filter((design) => purchasableCartItems.some((item) => item.id === design.productId));
  const designFiles = designFilesForOrder(designs, purchasableCartItems);

  // Personalised lines need the customer's photo before the order can be placed.
  const personalPhotos = usePersonalPhotoMap();
  const photoProductsById = useMemo(
    () =>
      new Map(
        activeItems.filter((entry) => entry.product?.photoUpload).map((entry) => [entry.productId, entry.product]),
      ),
    [activeItems],
  );
  const missingPhotoNames = purchasableCartItems
    .filter((item) => photoProductsById.has(item.id) && !personalPhotos[item.id])
    .map((item) => item.name);

  // Free pickup from the shop drops shipping; the server prices it the same way.
  const isPickup = deliveryMethod === "pickup";
  const pricing = isPickup ? asPickupPricing(sourcePricing) : sourcePricing;
  const shipping = pricing.shipping;
  const effectiveAddress = addressState.effectiveAddress;

  if (isError && !hasCompletedOrder) {
    return (
      <main className="page-stack">
        <Seo title="Checkout" path="/checkout/review" noindex />
        <LoadError what="your checkout" onRetry={refetch} isRetrying={isRefetching} />
      </main>
    );
  }

  // Same race as CheckoutAddressPage: check the raw (synchronous) item
  // count for the guard, not purchasableCartItems, which depends on live
  // product data that hasn't loaded yet on a hard refresh/direct nav.
  if (!hasCompletedOrder && !isLoading && activeItems.length === 0) {
    return <Navigate to={emptyRedirect} replace />;
  }
  if (!effectiveAddress || addressState.hasErrors) {
    return <Navigate to="/checkout/address" replace />;
  }

  // A Buy Now whose product went out of stock, was archived, or whose
  // quantity now exceeds what's on hand must not reach the payment step —
  // the order endpoint would reject it after the customer has already been
  // charged the attention of a payment modal.
  const buyNowBlocker = !isBuyNow
    ? null
    : sourceIsMissing
      ? "This product is no longer available."
      : sourceIsOutOfStock
        ? "This product just went out of stock."
        : exceedsStock
          ? `Only ${maxQuantity} left — reduce the quantity to continue.`
          : null;

  const canPlaceOrder = !isPlacingOrder && !isLoadingDesigns && purchasableCartItems.length > 0 && !buyNowBlocker;

  const handleFileChange = (event) => {
    const nextFile = event.target.files?.[0] ?? null;
    const nextError = validateCheckoutFile(nextFile);
    setDesignFile(nextFile);
    setFileError(nextError);
    setOrderMessage("");
  };

  // Taking out one of several designs also takes out its share of the print
  // run: there is nothing to print on those any more.
  const handleRemoveDesign = async (design) => {
    const siblings = designs.filter((other) => other.productId === design.productId);
    const line = purchasableCartItems.find((item) => item.id === design.productId);
    const total = siblings.reduce((sum, other) => sum + other.quantity, 0);
    await removeDesign(design.id);
    if (siblings.length > 1 && line?.quantity === total) {
      await updateQuantity(design.productId, total - design.quantity);
    }
  };

  // Sent and ordered, so they must not go with the next order too.
  const forgetDesigns = () => void removeCheckoutDesigns(designs.map((design) => design.id));

  const finalizeCodOrder = (order) => {
    setHasCompletedOrder(true);
    pushToast({ type: "success", message: "Order placed successfully." });
    setCustomInstructions("");
    setDesignFile(null);
    setFileError("");
    forgetDesigns();
    // Cart checkout empties the cart; a Buy Now drops only its own session.
    clearSource();
    navigate(`/order-success/${order.orderId}`, { replace: true, state: { order } });
  };

  const startOnlinePayment = async (response) => {
    const prefill = {
      name: effectiveAddress.fullName,
      email: effectiveAddress.email || user?.email || "",
      contact: effectiveAddress.phoneNumber,
    };
    // Everything the failed-payment page needs to retry against the SAME
    // Razorpay order (or cancel it and release the stock reservation).
    const failureState = (reason) => ({
      reason,
      orderResponse: { order: response.order, razorpay: response.razorpay },
      prefill,
      isBuyNow,
      designIds: designs.map((design) => design.id),
    });

    setIsPlacingOrder(false);

    await openRazorpayCheckout({
      orderResponse: response,
      prefill,
      onVerified: (order) => {
        setHasCompletedOrder(true);
        pushToast({ type: "success", message: "Payment successful." });
        setCustomInstructions("");
        setDesignFile(null);
        setFileError("");
        forgetDesigns();
        // For a Buy Now this drops only the purchase session — the customer's
        // cart is left exactly as they left it.
        clearSource();
        navigate(`/order-success/${order.orderId}`, { replace: true, state: { order } });
      },
      onTerminalFailure: (reason) => {
        navigate("/payment-failed", { state: failureState(reason) });
      },
    });
  };

  const handlePlaceOrder = async () => {
    if (missingPhotoNames.length) {
      setOrderMessage(`Add your photo for ${missingPhotoNames.join(", ")} before placing the order.`);
      return;
    }

    const nextFileError = validateCheckoutFile(designFile);
    if (nextFileError) {
      setFileError(nextFileError);
      setOrderMessage("Please correct the design file before placing the order.");
      return;
    }

    if (designFiles.length > MAX_DESIGN_FILES) {
      setOrderMessage(
        `One order can carry ${MAX_DESIGN_FILES} print files and this one has ${designFiles.length}. Please split it into two orders.`,
      );
      return;
    }

    setIsPlacingOrder(true);
    setOrderMessage("");

    try {
      const formData = buildOrderFormData({
        effectiveAddress,
        email: effectiveAddress.email || user?.email || "",
        paymentMethod,
        shipping,
        deliveryMethod,
        customInstructions,
        cartItems: purchasableCartItems,
        designFile,
        designFiles,
        couponCode: pricing.couponCode,
      });
      const orderToken = isAuthenticated && token ? token : null;

      const response =
        paymentMethod === "cod"
          ? await createOrder(formData, orderToken)
          : await createRazorpayOrder(formData, orderToken);

      if (response.order.paymentMethod !== "cod" && response.order.razorpayOrderId) {
        await startOnlinePayment(response);
        return;
      }

      finalizeCodOrder(response.order);
    } catch (submitError) {
      const errorMessage = submitError.payload?.message || submitError.message || "Unable to place the order.";
      setOrderMessage(errorMessage);
      pushToast({ type: "error", message: errorMessage });

      const errorCode = submitError.payload?.code;
      if (errorCode === "OUT_OF_STOCK" || errorCode === "INVALID_QUANTITY" || errorCode === "PRODUCT_NOT_FOUND" || errorCode === "COUPON_INVALID") {
        queryClient.invalidateQueries({ queryKey: ["cart"] });
        queryClient.invalidateQueries({ queryKey: ["products"] });
      }
    } finally {
      setIsPlacingOrder(false);
    }
  };

  return (
    <main className="page-stack">
      <Seo title="Checkout" path="/checkout/review" noindex />
      <Toast toast={toast} onDismiss={dismiss} />

      <section className="section-panel">
        <div className="mb-6">
          <CheckoutProgress currentStep={3} />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
          <div className="flex flex-col gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">Step 3 of 4</p>
              <h2 className="mt-1 font-display text-2xl text-ink-900">Review your order</h2>
            </div>

            <div className="rounded-2xl border border-ink-100 bg-white p-4 sm:p-5">
              <h3 className="mb-3 font-display text-lg text-ink-900">How you&rsquo;ll get it</h3>
              <div role="radiogroup" aria-label="Delivery or pickup" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  {
                    value: "delivery",
                    Icon: Truck,
                    title: "Deliver to my address",
                    detail: sourcePricing.shipping > 0 ? `Shipping ${currencyFormatter.format(sourcePricing.shipping)}` : "Free shipping",
                  },
                  {
                    value: "pickup",
                    Icon: Store,
                    title: "Pick up from our shop",
                    detail: `Free · ${BUSINESS.address.street}, ${BUSINESS.address.locality} · ${BUSINESS.hoursDisplay}`,
                  },
                ].map(({ value, Icon, title, detail }) => {
                  const isActive = deliveryMethod === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      onClick={() => setDeliveryMethod(value)}
                      className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                        isActive ? "border-brand-500 bg-brand-50" : "border-ink-100 bg-white hover:border-ink-300"
                      }`}
                    >
                      <Icon size={18} className={`mt-0.5 shrink-0 ${isActive ? "text-brand-600" : "text-ink-500"}`} aria-hidden="true" />
                      <span className="flex flex-col">
                        <span className="text-sm font-semibold text-ink-900">{title}</span>
                        <span className="text-xs text-ink-500">{detail}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              {isPickup ? (
                <p className="mt-3 text-xs leading-relaxed text-ink-500">
                  We&rsquo;ll message you on WhatsApp when your order is ready to collect.
                </p>
              ) : null}
            </div>

            <div className="rounded-2xl border border-ink-100 bg-white p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-display text-lg text-ink-900">{isPickup ? "Your details" : "Delivery address"}</h3>
                <button
                  type="button"
                  className="text-sm font-semibold text-brand-600 hover:underline"
                  onClick={() => navigate("/checkout/address")}
                >
                  Change
                </button>
              </div>
              <div className="text-sm text-ink-700">
                <p className="font-medium text-ink-900">{effectiveAddress.fullName}</p>
                <p>{effectiveAddress.phoneNumber}</p>
                <p>
                  {effectiveAddress.addressLine1}
                  {effectiveAddress.addressLine2 ? `, ${effectiveAddress.addressLine2}` : ""}
                </p>
                {effectiveAddress.landmark ? <p>Landmark: {effectiveAddress.landmark}</p> : null}
                <p>
                  {effectiveAddress.city}, {effectiveAddress.state} - {effectiveAddress.pincode}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-ink-100 bg-white p-4 sm:p-5">
              {/* A Buy Now is a single-item purchase, not the customer's
                  basket — calling it a cart here would suggest their actual
                  cart is what's being bought. */}
              <h3 className="mb-3 font-display text-lg text-ink-900">
                {isBuyNow ? `Order summary (${purchasableCartItems.length} item)` : `Items (${purchasableCartItems.length})`}
              </h3>
              <div className="flex flex-col gap-2">
                {purchasableCartItems.map((item) => (
                  <ReviewLineItem key={item.id} item={item} photoProduct={photoProductsById.get(item.id)} />
                ))}
              </div>

              {isBuyNow && setQuantity ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-4">
                  <div>
                    <p className="text-sm font-medium text-ink-900">Quantity</p>
                    <p className="text-xs text-ink-500">
                      {minQuantity > 1 ? `Minimum order ${minQuantity}` : "Totals update as you change this"}
                    </p>
                  </div>
                  <QuantitySelector
                    value={quantity}
                    onChange={setQuantity}
                    min={minQuantity}
                    max={maxQuantity || minQuantity}
                    step={quantityStep || 1}
                    ariaLabel="Order quantity"
                  />
                </div>
              ) : null}

              {priceChanged ? (
                <p
                  className="mt-3 rounded-xl border border-gold-500/30 bg-bone-100 px-3 py-2 text-xs text-ink-700"
                  role="status"
                >
                  The price of this product changed while you were checking out. The total shown is current.
                </p>
              ) : null}

              {buyNowBlocker ? (
                <p className="mt-3 rounded-xl bg-danger-100/50 px-3 py-2 text-xs text-danger-600" role="alert">
                  {buyNowBlocker}
                </p>
              ) : null}
            </div>

            <StudioDesignsCard designs={designs} onRemove={handleRemoveDesign} disabled={isPlacingOrder} />

            <PaymentSelector paymentMethod={paymentMethod} onChange={setPaymentMethod} />
            <OrderNotesCard
              customInstructions={customInstructions}
              onInstructionsChange={setCustomInstructions}
              designFile={designFile}
              fileError={fileError}
              onFileChange={handleFileChange}
            />

            {orderMessage ? (
              <div className="rounded-xl border border-ink-100 bg-white px-4 py-3 text-sm text-ink-700">
                {orderMessage}
              </div>
            ) : null}
          </div>

          <aside className="flex flex-col gap-4">
            <OrderSummaryCard
              pricing={pricing}
              itemCount={purchasableCartItems.length}
              onCheckout={handlePlaceOrder}
              canCheckout={canPlaceOrder}
              checkoutDisabledReason={isPlacingOrder ? "Processing your order..." : buyNowBlocker || ""}
              isPlacingOrder={isPlacingOrder}
              isAuthenticated={isAuthenticated}
              isApplyingCoupon={isApplyingCoupon}
              onApplyCoupon={applyCoupon}
              onRemoveCoupon={removeCoupon}
              ctaLabel="Place Order"
            />
          </aside>
        </div>
      </section>
    </main>
  );
}

export default CheckoutReviewPage;
