import { useSyncExternalStore } from "react";

/**
 * Choices a customer makes on a product page that the shop needs to print it
 * (a T-shirt's size and colour), remembered per product in this browser:
 * productId → { "Size": "L", "Shirt Colour": "Black" }. Like the card details,
 * they travel with the order line as text (see formatProductOptions).
 * Storage can be missing or refuse writes: every access is guarded.
 */
const STORAGE_KEY = "elite-product-options";
const listeners = new Set();

const read = () => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

let store = typeof window === "undefined" ? {} : read();

export const getProductOptions = (productId) => store[productId] || null;

export const setProductOption = (productId, label, value) => {
  if (!productId || !label) return;
  store = { ...store, [productId]: { ...(store[productId] || {}), [String(label).slice(0, 40)]: String(value).slice(0, 60) } };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Remembered for this visit only.
  }
  listeners.forEach((listener) => listener());
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useProductOptions = (productId) =>
  useSyncExternalStore(
    subscribe,
    () => store[productId] || null,
    () => null,
  );

/** "Size: L · Shirt Colour: Black", or "" when nothing was chosen. */
export const formatProductOptions = (options) =>
  options
    ? Object.entries(options)
        .filter(([, value]) => value)
        .map(([label, value]) => `${label}: ${value}`)
        .join(" · ")
    : "";
