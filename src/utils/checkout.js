import { getPersonalPhoto } from "./personalPhotos";
import { formatCardDetails, getCardDetails } from "./cardDetails";
import { formatProductOptions, getProductOptions } from "./productOptions";

/**
 * Builds a FormData payload for the order-create endpoints from the current
 * checkout state. Pulled out of CartPage to shrink its complexity budget.
 */
export function buildOrderFormData({
  effectiveAddress,
  email,
  paymentMethod,
  shipping,
  deliveryMethod = "delivery",
  customInstructions,
  cartItems,
  designFile,
  designFiles = [],
  couponCode,
}) {
  const streetAddress = [effectiveAddress.addressLine1, effectiveAddress.addressLine2]
    .filter(Boolean)
    .join(", ");

  const formData = new FormData();
  formData.append("customerName", effectiveAddress.fullName);
  formData.append("phone", effectiveAddress.phoneNumber);
  formData.append("email", email || effectiveAddress.email || "");
  formData.append("streetAddress", streetAddress);
  formData.append("landmark", effectiveAddress.landmark || "");
  formData.append("city", effectiveAddress.city);
  formData.append("state", effectiveAddress.state);
  formData.append("pincode", effectiveAddress.pincode);
  formData.append("paymentMethod", paymentMethod);
  formData.append("shippingCharge", String(shipping));
  formData.append("customInstructions", customInstructions);
  formData.append("deliveryMethod", deliveryMethod === "pickup" ? "pickup" : "delivery");
  // name/unitPrice are sent only as an optional display hint — the server
  // (server/controllers/orderController.js#createOrder) resolves the real
  // price and stock from the live Product record and ignores both fields.
  formData.append(
    "lineItems",
    JSON.stringify(
      cartItems.map((item) => ({
        productId: item.id,
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.price,
        // Options chosen in the studio, plus the wording for a wedding card.
        customizationText: [
          item.customizationText,
          formatProductOptions(getProductOptions(item.id)),
          formatCardDetails(getCardDetails(item.id)),
        ]
          .filter(Boolean)
          .join(" · "),
        // The customer's uploaded photo for a personalised product.
        photoId: getPersonalPhoto(item.id)?.id || "",
      })),
    ),
  );

  if (designFile) {
    formData.append("designFile", designFile);
  }

  // Studio designs: one file per printed side, described by a list in the same
  // order (see buildDesignFiles in server/controllers/orderController.js).
  if (designFiles.length > 0) {
    formData.append("designFilesMeta", JSON.stringify(designFiles.map(({ file: _file, ...label }) => label)));
    designFiles.forEach(({ file }) => formData.append("designFiles", file));
  }

  // A hint only — the server independently re-validates this code against
  // the resolved subtotal (server/controllers/orderController.js#createOrder)
  // and rejects if it's no longer valid.
  if (couponCode) {
    formData.append("couponCode", couponCode);
  }

  return formData;
}

/**
 * Loads the Razorpay JS SDK on-demand.
 */
export function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }

    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}
