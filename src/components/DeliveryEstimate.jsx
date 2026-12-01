import { useState } from "react";
import { MapPin } from "lucide-react";
import { PINCODE_PATTERN, estimateDelivery, formatEstimateDate } from "../utils/deliveryEstimate";

const STORAGE_KEY = "elite-delivery-pincode";

const readPincode = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || "";
  } catch {
    return "";
  }
};

const savePincode = (pincode) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, pincode);
  } catch {
    // Remembered for this page only.
  }
};

/**
 * "Check delivery": a pincode gives an estimated delivery window for this
 * product (its production time plus courier transit), and the free pickup
 * date at the shop. The pincode is remembered for the next product.
 */
function DeliveryEstimate({ product }) {
  const [pincode, setPincode] = useState(readPincode);
  const [checked, setChecked] = useState(() => (PINCODE_PATTERN.test(readPincode()) ? readPincode() : ""));
  const [error, setError] = useState("");
  const estimate = checked ? estimateDelivery(checked, product.leadTime) : null;

  const check = (event) => {
    event.preventDefault();
    const value = pincode.trim();
    if (!PINCODE_PATTERN.test(value)) {
      setError("Enter a 6-digit pincode.");
      setChecked("");
      return;
    }
    setError("");
    setChecked(value);
    savePincode(value);
  };

  return (
    <form className="delivery-estimate" onSubmit={check} noValidate>
      <label className="delivery-estimate-label" htmlFor={`pincode-${product.id}`}>
        <MapPin size={15} strokeWidth={1.8} aria-hidden="true" /> Check delivery
      </label>
      <div className="delivery-estimate-row">
        <input
          id={`pincode-${product.id}`}
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          placeholder="Your pincode"
          value={pincode}
          onChange={(event) => setPincode(event.target.value.replace(/\D/g, "").slice(0, 6))}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={`pincode-${product.id}-result`}
        />
        <button type="submit">Check</button>
      </div>
      <p id={`pincode-${product.id}-result`} className="delivery-estimate-result" aria-live="polite">
        {error ? (
          <span className="delivery-estimate-error">{error}</span>
        ) : estimate ? (
          <>
            Delivered to {checked} by{" "}
            <strong>
              {formatEstimateDate(estimate.from)} – {formatEstimateDate(estimate.to)}
            </strong>{" "}
            (estimate). Or pick it up free from our shop by {formatEstimateDate(estimate.readyBy)}.
          </>
        ) : null}
      </p>
    </form>
  );
}

export default DeliveryEstimate;
