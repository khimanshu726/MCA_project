import { ARTWORK_TYPES, createLazyUploader } from "../config/uploadStorage.js";

// One file per printed side of every design in the order.
export const MAX_DESIGN_FILES = 24;

/**
 * Customer artwork sent at checkout (multipart):
 *  - "designFile": the one file the customer may attach themselves;
 *  - "designFiles": what they made in the design studio, described by the
 *    "designFilesMeta" field (see orderController).
 *
 * Accepts print-ready PDFs as well as images, and keeps the 10MB cap: unlike a
 * catalog thumbnail, these are the files the shop actually prints.
 *
 * The storage driver and the production durability guard live in
 * config/uploadStorage.js. This file used to make that choice itself and fall
 * back to local disk — meaning the artwork for a real, paid order was written
 * to a Render filesystem that is erased on the next redeploy, with nothing
 * anywhere reporting the loss.
 */
export const uploadOrderDesignFile = createLazyUploader({
  fields: [
    { name: "designFile", maxCount: 1 },
    { name: "designFiles", maxCount: MAX_DESIGN_FILES },
  ],
  folder: "orders",
  diskPrefix: "order",
  allowedTypes: ARTWORK_TYPES,
  typeLabel: "PDF, PNG, and JPG",
  maxBytes: 10 * 1024 * 1024,
  // A customer's artwork opens only from the admin (services/privateFiles.js).
  isPrivate: true,
});
