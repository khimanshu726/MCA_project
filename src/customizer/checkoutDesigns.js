import { dataUrlToFile } from "./engine/exportDesign.js";
import { validateCheckoutFile } from "../utils/orderValidation.js";

/**
 * The print files of the designs a customer is about to buy, kept in this
 * browser between the studio and checkout, which sends them with the order.
 *
 * There used to be room for one design, and only its front side was sent. Now
 * every design has its own record with every printed side.
 *
 * Records live in IndexedDB because print files are megabytes each, far past
 * what sessionStorage holds. Where a browser has no IndexedDB or refuses it, a
 * copy in memory keeps the same tab working.
 *
 * `scope` is "cart" for designs that belong to a cart line and "buynow" for a
 * Buy Now purchase, which must not mix with the cart.
 */

const DB_NAME = "ee-checkout-designs";
const STORE = "designs";
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_AGE_MS = { cart: 30 * DAY_MS, buynow: DAY_MS };

// How many print files one order may carry (server/middleware/orderUpload.js).
export const MAX_DESIGN_FILES = 24;

const memory = new Map();
let databasePromise = null;

const openDatabase = () => {
  databasePromise ??= new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return databasePromise;
};

/** Runs requests against the store; null when IndexedDB can't be used. */
const withStore = async (mode, run) => {
  const database = await openDatabase();
  if (!database) return null;
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE, mode);
    const request = run(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve({ value: request?.result });
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
};

const readAll = async () => {
  const stored = await withStore("readonly", (store) => store.getAll()).catch(() => null);
  const byId = new Map((stored?.value || []).map((record) => [record.id, record]));
  memory.forEach((record, id) => byId.set(id, record));
  return [...byId.values()];
};

const write = async (record) => {
  const stored = await withStore("readwrite", (store) => store.put(record)).catch(() => null);
  if (stored) memory.delete(record.id);
  else memory.set(record.id, record);
};

const erase = async (ids) => {
  if (ids.length === 0) return;
  ids.forEach((id) => memory.delete(id));
  await withStore("readwrite", (store) => {
    ids.forEach((id) => store.delete(id));
  }).catch(() => null);
};

const isExpired = (record) => Date.now() - record.createdAt > (MAX_AGE_MS[record.scope] ?? 0);

/**
 * Keeps a finished design for checkout. The same design saved again (same
 * `key`) replaces its earlier version.
 *
 * @returns {Promise<string>} what is wrong with a file, or "" when it was kept.
 */
export async function saveCheckoutDesign({
  scope,
  key,
  productId,
  productName,
  quantity,
  optionsSummary = "",
  printFiles,
}) {
  const baseName = (productName || productId || "design").replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase();
  const files = printFiles.map(({ sideId, label, dataUrl }) => {
    const extension = dataUrl.startsWith("data:image/png") ? "png" : "jpg";
    return { side: label || sideId, file: dataUrlToFile(dataUrl, `${baseName}-print-${sideId}.${extension}`) };
  });

  const problem = files.map(({ file }) => validateCheckoutFile(file)).find(Boolean);
  if (problem) return problem;

  await erase((await readAll()).filter(isExpired).map((record) => record.id));
  await write({
    id: `${scope}:${productId}:${key}`,
    scope,
    key,
    productId,
    productName,
    quantity,
    optionsSummary,
    files,
    inCart: true,
    createdAt: Date.now(),
  });
  return "";
}

/** The designs waiting to be ordered, oldest first. */
export async function listCheckoutDesigns({ scope, productId, key }) {
  return (await readAll())
    .filter(
      (record) =>
        record.scope === scope &&
        record.inCart &&
        !isExpired(record) &&
        (productId === undefined || record.productId === productId) &&
        (key === undefined || record.key === key),
    )
    .sort((a, b) => a.createdAt - b.createdAt);
}

export const removeCheckoutDesigns = (ids) => erase(ids);

/**
 * Follows a cart line being removed, and put back with Undo: the designs of a
 * removed line are not sent with the next order of that product.
 */
export async function setDesignsInCart(productId, inCart) {
  const records = (await readAll()).filter((record) => record.scope === "cart" && record.productId === productId);
  await Promise.all(records.map((record) => write({ ...record, inCart })));
}

/** Everything, for sign-out on a shared computer. */
export async function clearCheckoutDesigns() {
  await erase((await readAll()).map((record) => record.id));
}

/**
 * The designs as the order sends them: one entry per printed side, labelled so
 * the shop can tell them apart.
 */
export function designFilesForOrder(designs, cartItems) {
  return designs.flatMap((design) => {
    const siblings = designs.filter((other) => other.productId === design.productId);
    const line = cartItems.find((item) => item.id === design.productId);
    // How many of each only means something while the numbers add up to what is
    // being bought: the quantity may have been changed in the cart since.
    const total = siblings.reduce((sum, other) => sum + other.quantity, 0);
    const share = siblings.length > 1 && line?.quantity === total ? `${design.quantity} of this design` : "";

    return design.files.map(({ side, file }) => ({
      file,
      productId: design.productId,
      side,
      designNumber: siblings.indexOf(design) + 1,
      note: [share, design.optionsSummary].filter(Boolean).join(" · "),
    }));
  });
}
