/**
 * Single source of truth for Elite Impressions' real business details (NAP —
 * name, address, phone — plus hours and socials). Used by the site footer and
 * the homepage LocalBusiness structured data so the two never drift apart, which
 * is what local search relies on.
 *
 * Everything here is real, provided by the business. Opening days are assumed
 * Monday–Saturday (hours were given as 10 AM–6 PM); adjust `openingDays` if the
 * shop keeps different days.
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
    street: "Bihar Press, Manjhili Chowk",
    locality: "Purnia",
    region: "Bihar",
    postalCode: "854301",
    country: "IN",
  },
  addressDisplay: "Bihar Press, Manjhili Chowk, Purnia, Bihar 854301",
  areaServed: "Purnia, Bihar",
  openingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  opens: "10:00",
  closes: "18:00",
  hoursDisplay: "Mon–Sat, 10 AM – 6 PM",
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
