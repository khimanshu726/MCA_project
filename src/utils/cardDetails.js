import { useSyncExternalStore } from "react";

/**
 * The wording a customer gave for a wedding or event card, remembered in this
 * browser per product: productId → { names, date, venue, language, addOns,
 * notes }. Like the personal photo, it lives outside the cart so the guest
 * cart, the signed-in cart and Buy Now all carry it the same way; the order
 * line sends it as text (see formatCardDetails) for the proof and the print.
 * Storage can be missing or refuse writes: every access is guarded and the
 * in-memory copy keeps working for this visit.
 */
const STORAGE_KEY = "elite-card-details";
const listeners = new Set();

export const CARD_LANGUAGES = ["Hindi", "English", "Hindi + English"];
export const CARD_ADD_ONS = ["Guest names printed on envelopes", "Sweet-box stickers"];

const readStored = () => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

let store = typeof window === "undefined" ? {} : readStored();

const persist = () => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Remembered for this visit only.
  }
  listeners.forEach((listener) => listener());
};

const clean = (value, max) => (typeof value === "string" ? value.slice(0, max) : "");

export const getCardDetails = (productId) => store[productId] || null;

export const setCardDetails = (productId, details) => {
  if (!productId) return;
  const next = {
    names: clean(details.names, 120),
    date: clean(details.date, 40),
    venue: clean(details.venue, 200),
    language: CARD_LANGUAGES.includes(details.language) ? details.language : "",
    addOns: Array.isArray(details.addOns) ? details.addOns.filter((entry) => CARD_ADD_ONS.includes(entry)) : [],
    notes: clean(details.notes, 300),
  };
  store = { ...store, [productId]: next };
  persist();
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The details for this product, or null; re-renders when they change. */
export const useCardDetails = (productId) =>
  useSyncExternalStore(
    subscribe,
    () => store[productId] || null,
    () => null,
  );

const formatDate = (value) => {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : value;
};

/** One line for the order, the email and the admin: "Names: … · Date: …". Empty if nothing was given. */
export const formatCardDetails = (details) => {
  if (!details) return "";
  return [
    details.names && `Names: ${details.names}`,
    details.date && `Date: ${formatDate(details.date)}`,
    details.venue && `Venue: ${details.venue}`,
    details.language && `Language: ${details.language}`,
    details.addOns?.length && `Add-ons: ${details.addOns.join(", ")}`,
    details.notes && `Note: ${details.notes}`,
  ]
    .filter(Boolean)
    .join(" · ");
};
