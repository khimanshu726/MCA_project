import { Link } from "react-router-dom";
import InfoPage from "./InfoPage";
import { SHIPPING_UPDATED } from "./ShippingPage";
import { BUSINESS } from "../../config/business";

// Matches the Terms page and how orders work in the app: cancellation from
// the account while Placed or Confirmed; a return request from the order page
// once Delivered. Update all three together if that changes.
function RefundPage() {
  return (
    <InfoPage
      eyebrow="Refunds"
      title="Refunds and cancellations"
      intro="When you can cancel, what we reprint or refund, and how long a refund takes."
      description="Elite Impressions cancellation and refund policy for custom print orders: cancelling before printing, reprints for damaged or misprinted items, and refund times."
      path="/refunds"
      updated={SHIPPING_UPDATED}
    >
      <h2>Cancelling an order</h2>
      <ul>
        <li>
          You can cancel from <Link to="/account/orders">your orders</Link> while the order shows as Placed or Confirmed,
          before printing begins. Prepaid orders cancelled then are refunded in full.
        </li>
        <li>
          Once printing has started, the order can&rsquo;t be cancelled: it is made only for you with your names, logo
          or photos.
        </li>
      </ul>

      <h2>Damaged, defective or misprinted items</h2>
      <p>
        If an item arrives damaged, has a print fault, or doesn&rsquo;t match the design or proof you approved, request a
        return from the order&rsquo;s page or message us within 7 days of delivery, with photos. We check every request
        and reprint the affected items at no cost, or refund them if a reprint isn&rsquo;t possible.
      </p>

      <h2>What we can&rsquo;t refund</h2>
      <ul>
        <li>A change of mind after printing has started, because personalised items are made to order.</li>
        <li>
          Mistakes in text, names, dates or numbers that were in the design you sent or the proof you approved. Please
          check your proof carefully.
        </li>
        <li>Small colour differences between your screen and paper, which are normal in printing.</li>
      </ul>

      <h2>How refunds are paid</h2>
      <ul>
        <li>
          Online payments (UPI, card, netbanking) are refunded to the same account or card through Razorpay. Banks usually
          take 5&ndash;7 working days to show it.
        </li>
        <li>Cash on delivery orders are refunded to your UPI ID or bank account, which we&rsquo;ll ask you for.</li>
        <li>We start an approved refund within 2 working days.</li>
      </ul>

      <h2>Contact</h2>
      <p>
        WhatsApp or call {BUSINESS.phoneDisplay} · <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a> ·{" "}
        {BUSINESS.addressDisplay}
      </p>
    </InfoPage>
  );
}

export default RefundPage;
