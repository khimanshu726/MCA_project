/**
 * Single source of truth for Elite Impressions' real business details (NAP —
 * name, address, phone — plus hours and socials). Used by the site footer and
 * the homepage LocalBusiness structured data so the two never drift apart, which
 * is what local search relies on.
 *
 * Everything here is real and matches the shop's Google Business Profile
 * ("Bihar press", verified): the same address and hours on both is what local
 * search rewards. Change them in both places together.
 */
export const BUSINESS = {
  // Online store brand (what users see everywhere on the site)…
  name: "Elite Impressions",
  // …and the registered business / Google Business Profile name. Declaring both
  // in the LocalBusiness schema (legalName + alternateName) links the Business
  // Profile "Bihar Press" to this site as the SAME entity for local search.
  legalName: "Bihar Press",
  // As registered for GST (Form GST REG-25). A GST tax invoice must show the
  // supplier's legal name; the trade name is shown alongside it.
  gstLegalName: "Har Kishore Mishra",
  gstTradeName: "Bihar Press",
  // The GSTIN (state code 10 = Bihar), shown in the footer and on invoices.
  // Must match SELLER_GSTIN on the server.
  gstin: "10ADTPM9552H1Z8",
  url: "https://eliteimpressions.co.in",
  // The inbox the shop actually reads. The previous address used a domain
  // (elite-empressions.com) that does not exist, so customer mail never arrived.
  email: "eliteimpressions8@gmail.com",
  phone: "+919288675153",
  phoneDisplay: "+91 92886 75153",
  // WhatsApp number in international form without "+" (wa.me format). Most
  // print orders in India start on WhatsApp, so it's offered on every page.
  whatsapp: "919288675153",
  address: {
    street: "Maheshkhunt - Madhepura - Purnia Rd, Madhubani",
    locality: "Purnia",
    region: "Bihar",
    postalCode: "854301",
    country: "IN",
  },
  addressDisplay: "Bihar Press, Maheshkhunt - Madhepura - Purnia Rd, Madhubani, Purnia, Bihar 854301",
  // Where the shop is, in a few words (pickup notes, page intros).
  addressShort: "Madhubani, Purnia",
  areaServed: "Purnia, Bihar",
  openingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  opens: "09:00",
  closes: "19:00",
  hoursDisplay: "Mon–Sat, 9 AM – 7 PM",
  instagram: "https://instagram.com/_elite_impressions_",
  // Google Business Profile ("Bihar Press", Purnia). The maps link binds the
  // site's LocalBusiness entity to the profile (schema sameAs); the review link
  // powers the "Review us on Google" call to action.
  googleMapsUrl: "https://maps.google.com/?cid=6410261252108927573",
  googleReviewUrl: "https://g.page/r/CVVCZ1Gl0vVYEBM/review",
};

/** A WhatsApp chat with the shop, with the message typed in for the customer. */
export const whatsappUrl = (message = "") =>
  `https://wa.me/${BUSINESS.whatsapp}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
