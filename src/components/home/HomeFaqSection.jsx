import { Link } from "react-router-dom";
import { BUSINESS, whatsappUrl } from "../../config/business";

/**
 * Homepage FAQ — answers grounded in the site's real capabilities and the
 * shop's written policies (the Shipping and Refunds pages). Keep answers in
 * step with those pages; don't add promises they don't make.
 *
 * Emits FAQPage structured data. (Google now shows FAQ rich results mainly for
 * authoritative sites, so treat the schema as valid metadata rather than a
 * guaranteed rich result.)
 */
const SUPPORT_EMAIL = BUSINESS.email;

const FAQS = [
  {
    q: "What can I get printed or personalized?",
    a: (
      <>
        A full range of print: business &amp; visiting cards, banners, wedding and event invitations, packaging
        and labels, t-shirts and merchandise, photo gifts, and{" "}
        <Link to="/institutions">institutional supplies</Link>. Browse everything in the{" "}
        <Link to="/products">product catalog</Link>.
      </>
    ),
    text:
      "A full range of print: business & visiting cards, banners, wedding and event invitations, packaging and labels, t-shirts and merchandise, photo gifts, and institutional supplies.",
  },
  {
    q: "Can I upload my own design or photo?",
    a: (
      <>
        Yes. Use the online <Link to="/customize">Design Studio</Link> to start from a template, upload your own
        artwork or photo, add text and graphics, and see a live preview before you order.
      </>
    ),
    text:
      "Yes. Use the online Design Studio to start from a template, upload your own artwork or photo, add text and graphics, and see a live preview before you order.",
  },
  {
    q: "How does customization work?",
    a: (
      <>
        Pick a product, open the <Link to="/customize">Design Studio</Link>, then add your text, images, or an
        uploaded file. You&rsquo;ll see a live preview as you go — when it looks right, add it to your cart and
        check out.
      </>
    ),
    text:
      "Pick a product, open the Design Studio, then add your text, images, or an uploaded file. You see a live preview as you go — when it looks right, add it to your cart and check out.",
  },
  {
    q: "How long does an order take?",
    a: (
      <>
        Turnaround depends on the product — each product page shows its own lead time (many items are ready in
        about 3&ndash;7 days). Check the product page for the exact estimate.
      </>
    ),
    text:
      "Turnaround depends on the product — each product page shows its own lead time (many items are ready in about 3–7 days). Check the product page for the exact estimate.",
  },
  {
    q: "Can I order in bulk or for my school or college?",
    a: (
      <>
        Yes. We offer bulk pricing plus dedicated{" "}
        <Link to="/institutions">institutional supplies</Link> — question papers, attendance and general
        registers, service books, and answer booklets. You can buy standard items online or request a bulk quote.
      </>
    ),
    text:
      "Yes. We offer bulk pricing plus dedicated institutional supplies — question papers, attendance and general registers, service books, and answer booklets. You can buy standard items online or request a bulk quote.",
  },
  {
    q: "Do you ship or deliver?",
    a: (
      <>
        Yes — we deliver across India, usually in about a day in Purnia, 2&ndash;4 days in the rest of Bihar and
        4&ndash;7 days elsewhere, after your order is made. Or pick it up free from our shop in {BUSINESS.addressShort}. Charges
        and details are on the <Link to="/shipping">shipping page</Link>.
      </>
    ),
    text: `Yes — we deliver across India, usually in about a day in Purnia, 2–4 days in the rest of Bihar and 4–7 days elsewhere, after your order is made. Or pick it up free from our shop in ${BUSINESS.addressShort}.`,
  },
  {
    q: "Will I see a proof before you print?",
    a: (
      <>
        Yes. For wedding and event cards we send a free proof on WhatsApp with your names, date and venue, and print only
        after you approve it. For everything else our designer checks every file before printing and contacts you if
        anything needs fixing.
      </>
    ),
    text: "Yes. For wedding and event cards we send a free proof on WhatsApp with your names, date and venue, and print only after you approve it. For everything else our designer checks every file before printing and contacts you if anything needs fixing.",
  },
  {
    q: "What file formats can I send?",
    a: (
      <>
        PDF, JPG or PNG, up to 10 MB, at checkout or in the Design Studio. A PDF or a large, sharp image prints best. No
        file? <a href={whatsappUrl("Hi Elite Impressions, can you design my print for me?")}>WhatsApp us</a> and
        we&rsquo;ll design it for you.
      </>
    ),
    text: "PDF, JPG or PNG, up to 10 MB, at checkout or in the Design Studio. A PDF or a large, sharp image prints best. No file? WhatsApp us and we'll design it for you.",
  },
  {
    q: "What if something is printed wrong or arrives damaged?",
    a: (
      <>
        Tell us within 7 days with photos and we&rsquo;ll reprint it free, or refund it if a reprint isn&rsquo;t
        possible. Mistakes in a design you sent or a proof you approved aren&rsquo;t covered, so check proofs carefully.
        See <Link to="/refunds">refunds and cancellations</Link>.
      </>
    ),
    text: "Tell us within 7 days with photos and we'll reprint it free, or refund it if a reprint isn't possible. Mistakes in a design you sent or a proof you approved aren't covered, so check proofs carefully.",
  },
  {
    q: "Can I pay cash on delivery?",
    a: (
      <>
        Yes. Choose cash on delivery at checkout, or pay online by UPI, card or netbanking through Razorpay.
      </>
    ),
    text: "Yes. Choose cash on delivery at checkout, or pay online by UPI, card or netbanking through Razorpay.",
  },
  {
    q: "Do I get an invoice?",
    a: (
      <>
        Yes. Every order has an invoice you can download from its page in{" "}
        <Link to="/account/orders">your orders</Link>, with our GSTIN ({BUSINESS.gstin}). Need your school or
        business name and GSTIN on it? Tell us on WhatsApp before we print.
      </>
    ),
    text: `Yes. Every order has an invoice you can download from its page in your orders, with our GSTIN (${BUSINESS.gstin}). Need your school or business name and GSTIN on it? Tell us on WhatsApp before we print.`,
  },
  {
    q: "Where are you located?",
    a: (
      <>
        {BUSINESS.addressDisplay}. We&rsquo;re open {BUSINESS.hoursDisplay}. Call{" "}
        <a href={`tel:${BUSINESS.phone}`}>{BUSINESS.phoneDisplay}</a> or email{" "}
        <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>.
      </>
    ),
    text: `${BUSINESS.addressDisplay}. We're open ${BUSINESS.hoursDisplay}. Call ${BUSINESS.phoneDisplay} or email ${BUSINESS.email}.`,
  },
  {
    q: "How do I place an order?",
    a: (
      <>
        Browse the <Link to="/products">catalog</Link>, customize your product if you like, add it to your cart,
        and check out securely online.
      </>
    ),
    text:
      "Browse the catalog, customize your product if you like, add it to your cart, and check out securely online.",
  },
  {
    q: "How can I get in touch?",
    a: (
      <>
        WhatsApp or call <a href={`tel:${BUSINESS.phone}`}>{BUSINESS.phoneDisplay}</a>, or email{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>, and we&rsquo;ll help with quotes, artwork checks,
        or bulk orders. All the ways to reach us are on the <Link to="/contact">contact page</Link>.
      </>
    ),
    text: `WhatsApp or call ${BUSINESS.phoneDisplay}, or email ${SUPPORT_EMAIL}, and we'll help with quotes, artwork checks, or bulk orders.`,
  },
];

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.map((item) => ({
    "@type": "Question",
    name: item.q,
    acceptedAnswer: { "@type": "Answer", text: item.text },
  })),
};

/** The questions themselves, shared by the home page and /faq. */
export function FaqList() {
  return (
    <div className="faq-list">
      {FAQS.map((item) => (
        <details key={item.q} className="faq-item">
          <summary>{item.q}</summary>
          <div className="faq-answer section-copy">{item.a}</div>
        </details>
      ))}
    </div>
  );
}

function HomeFaqSection() {
  return (
    <section className="section-panel" aria-labelledby="home-faq-heading">
      <div className="section-heading">
        <p className="eyebrow">FAQ</p>
        <h2 id="home-faq-heading">Frequently asked questions.</h2>
      </div>
      <FaqList />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
    </section>
  );
}

export default HomeFaqSection;
