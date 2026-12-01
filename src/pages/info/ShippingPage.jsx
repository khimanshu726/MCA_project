import { Link } from "react-router-dom";
import InfoPage from "./InfoPage";
import { BUSINESS } from "../../config/business";
import { PRICING_DEFAULTS } from "../../utils/pricing";

export const SHIPPING_UPDATED = "1 December 2026";

const rupees = (value) => `₹${Number(value).toLocaleString("en-IN")}`;

// Transit times match src/utils/deliveryEstimate.js (the product page's
// pincode check); the charges come from the same pricing defaults as checkout.
function ShippingPage() {
  return (
    <InfoPage
      eyebrow="Shipping"
      title="Shipping and pickup"
      intro={`How ${BUSINESS.name} gets your order to you: delivery across India, or free pickup from our shop in Purnia.`}
      description="Delivery charges, delivery times across Purnia, Bihar and India, and free pickup from Elite Impressions at Manjhili Chowk, Purnia."
      path="/shipping"
      updated={SHIPPING_UPDATED}
    >
      <h2>Free pickup from our shop</h2>
      <p>
        Choose &ldquo;Pick up from our shop&rdquo; at checkout and collect your order from {BUSINESS.addressDisplay},{" "}
        {BUSINESS.hoursDisplay}. There is no delivery charge, and we message you on WhatsApp when it&rsquo;s ready.
      </p>

      <h2>Delivery charges</h2>
      <ul>
        <li>
          Delivery is {rupees(PRICING_DEFAULTS.shippingFee)} per order, and free on orders of{" "}
          {rupees(PRICING_DEFAULTS.freeShippingThreshold)} or more.
        </li>
        <li>The exact charge for your order is shown at checkout before you pay.</li>
      </ul>

      <h2>How long delivery takes</h2>
      <p>
        First we make your order: each product page shows how long that takes. Then the courier takes it to you, usually
        in:
      </p>
      <ul>
        <li>Purnia city: about 1 day</li>
        <li>Rest of Bihar: 2&ndash;4 days</li>
        <li>Rest of India: 4&ndash;7 days</li>
      </ul>
      <p>
        Enter your pincode on any product page to see an estimated delivery date. These are estimates; festivals, weather
        and remote areas can add a few days. Need it by a date? <Link to="/contact#rush">Ask us before you order</Link>.
      </p>

      <h2>Tracking your order</h2>
      <p>
        When your order is dispatched we email you the courier&rsquo;s name and tracking number, and it also appears on
        the order&rsquo;s page in <Link to="/account/orders">your orders</Link>.
      </p>

      <h2>Damaged in transit</h2>
      <p>
        If a parcel arrives damaged, take photos before opening it fully and tell us within 48 hours. See{" "}
        <Link to="/refunds">refunds and cancellations</Link> for what happens next.
      </p>

      <h2>Contact</h2>
      <p>
        WhatsApp or call {BUSINESS.phoneDisplay} · <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>
      </p>
    </InfoPage>
  );
}

export default ShippingPage;
