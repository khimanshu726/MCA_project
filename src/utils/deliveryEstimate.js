/**
 * When an order reaches a pincode: the product's production time plus the
 * courier's transit time to that area. Transit times are the shop's own
 * figures, measured from Purnia:
 *   Purnia city (8543xx)            1 day
 *   rest of Bihar (80xxxx–85xxxx)   2–4 days
 *   rest of India                   4–7 days
 * Always shown as an estimate. The shop works Monday–Saturday, so production
 * days skip Sundays; courier transit counts every day.
 */
export const PINCODE_PATTERN = /^[1-9]\d{5}$/;

export const transitForPincode = (pincode) => {
  if (!PINCODE_PATTERN.test(pincode)) return null;
  if (pincode.startsWith("8543")) return { area: "Purnia", min: 1, max: 1 };
  const prefix = Number(pincode.slice(0, 2));
  if (prefix >= 80 && prefix <= 85) return { area: "Bihar", min: 2, max: 4 };
  return { area: "India", min: 4, max: 7 };
};

/** Production days from a lead time like "Ready in 3-5 days" or "4-5": [min, max]. */
export const productionDays = (leadTime) => {
  const numbers = String(leadTime ?? "").match(/\d+/g)?.map(Number) ?? [];
  if (numbers.length === 0) return [3, 5];
  return [numbers[0], numbers[numbers.length - 1]];
};

const addWorkingDays = (date, days) => {
  const next = new Date(date);
  let added = 0;
  while (added < days) {
    next.setDate(next.getDate() + 1);
    if (next.getDay() !== 0) added += 1;
  }
  return next;
};

const addDays = (date, days) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

/** { area, readyBy, from, to } for a pincode, or null when the pincode isn't valid. */
export const estimateDelivery = (pincode, leadTime, today = new Date()) => {
  const transit = transitForPincode(pincode);
  if (!transit) return null;
  const [makeMin, makeMax] = productionDays(leadTime);
  const readyEarliest = addWorkingDays(today, makeMin);
  const readyBy = addWorkingDays(today, makeMax);
  return {
    area: transit.area,
    readyBy,
    from: addDays(readyEarliest, transit.min),
    to: addDays(readyBy, transit.max),
  };
};

export const formatEstimateDate = (date) =>
  date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
