import { BUSINESS } from "./business.js";

/**
 * The words on the wedding card printing page, for people searching "wedding
 * card printing in Purnia" or "shadi card Purnia". Shared by the page
 * (src/pages/WeddingCardsPage.jsx) and the HTML the server sends first
 * (server/services/seoMeta.js), so Google and customers read the same text.
 *
 * Every fact here is one the shop already states: the minimum and making time
 * on the product pages, the proof and payment rules in the homepage FAQ, the
 * delivery times on the Shipping page. Change them together.
 */
export const WEDDING_CARDS_PATH = "/wedding-card-printing-purnia";

export const WEDDING_CATEGORIES = ["Invitations", "Wedding Cards"];

export const weddingCardsPage = {
  path: WEDDING_CARDS_PATH,
  title: "Wedding Card Printing in Purnia",
  description:
    "Wedding card printing in Purnia, Bihar. Choose a Hindu or Muslim shadi card design, get a free proof on WhatsApp, and collect from our shop or get delivery.",
  heading: "Wedding card printing in Purnia",
  headingHi: "पूर्णिया में शादी कार्ड की छपाई",
  intro: `${BUSINESS.legalName} prints wedding cards at its press in ${BUSINESS.addressShort}. Choose a design here, send us your names, date and venue, and see a free proof on WhatsApp before we print.`,
  steps: [
    {
      title: "Choose a design",
      text: "Pick from the Hindu and Muslim wedding card designs on this page, in envelope or bag style.",
    },
    {
      title: "Send your details",
      text: "Add the names, date, venue and wording on the card's page, or send them to us on WhatsApp.",
    },
    {
      title: "Approve the proof",
      text: "We send a free proof on WhatsApp. We print only after you say it is right.",
    },
    {
      title: "Collect or get delivery",
      text: "Pick up free from our shop in Madhubani, Purnia, or have the cards delivered anywhere in India.",
    },
  ],
  questions: [
    {
      q: "How many wedding cards do I have to order?",
      a: "The minimum is 100 cards for each design. The price per card for your quantity is shown on the card's page.",
    },
    {
      q: "How long does wedding card printing take?",
      a: "Each card's page shows its making time, about 6 days for our current designs. Delivery then takes about 1 day in Purnia, 2 to 4 days in the rest of Bihar and 4 to 7 days in the rest of India. If your date is close, ask us before you order.",
    },
    {
      q: "Can I see the card before it is printed?",
      a: "Yes. We send a free proof on WhatsApp with your names, date and venue, and print only after you approve it.",
    },
    {
      q: "How can I pay?",
      a: "Pay online by UPI, card or netbanking, or choose cash on delivery at checkout.",
    },
    {
      q: "Where is your shop in Purnia?",
      a: `${BUSINESS.addressDisplay}. We are open ${BUSINESS.hoursDisplay}. Call ${BUSINESS.phoneDisplay}.`,
    },
  ],
};
