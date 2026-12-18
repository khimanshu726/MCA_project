import { deleteOrder, getOrder, getOrders, refundOrderPayment, updateOrder } from "./orderController.js";
import { listUsers } from "../services/userStore.js";
import {
  createProductRecord,
  deleteProductRecord,
  listProducts,
  updateProductRecord,
} from "../services/productStore.js";
import { mapUserForClient } from "../utils/authHelpers.js";
import { createUploadedFileUrl } from "../utils/orderHelpers.js";
import { HsnCode } from "../models/HsnCode.js";
import { Collection } from "../models/Collection.js";

const hasProductValidationErrors = (errors) => Object.values(errors).some(Boolean);

const normalizeImages = (images) => {
  if (Array.isArray(images)) {
    return images.map((image) => String(image).trim()).filter(Boolean);
  }

  if (typeof images === "string") {
    return images
      .split(",")
      .map((image) => image.trim())
      .filter(Boolean);
  }

  return [];
};

// Options are admin-defined spec attributes ({ label, values: [] }). Normalize
// defensively: trim labels, drop rows with a blank label, and coerce values to a
// de-duplicated, trimmed, non-empty string array. A row whose label is set but
// whose values are all blank is kept (an admin may fill the values in later).
const normalizeOptions = (options) => {
  if (!Array.isArray(options)) {
    return [];
  }

  return options
    .map((option) => {
      const label = String(option?.label ?? "").trim();
      const rawValues = Array.isArray(option?.values) ? option.values : [];
      const values = [...new Set(rawValues.map((value) => String(value).trim()).filter(Boolean))];
      return { label, values };
    })
    .filter((option) => option.label);
};

// `partial` (update) validates only the fields present in the payload, so an
// edit that touches stock alone isn't rejected for "missing name". A full
// create validates everything. Either way, a field that IS present must be
// valid — an update can't blank out a required field.
const validateProductPayload = (payload = {}, { partial = false } = {}) => {
  const errors = {};
  const has = (key) => payload[key] !== undefined;
  const required = (key) => !partial || has(key);

  if (required("name") && !payload.name?.trim()) {
    errors.name = "Product name is required.";
  }

  if (required("description") && !payload.description?.trim()) {
    errors.description = "Product description is required.";
  }

  if (required("category") && !payload.category?.trim()) {
    errors.category = "Product category is required.";
  }

  if (required("images") && normalizeImages(payload.images).length === 0) {
    errors.images = "At least one product image URL is required.";
  }

  if (required("price") && (!Number.isFinite(Number(payload.price)) || Number(payload.price) <= 0)) {
    errors.price = "Price must be greater than zero.";
  }

  // When both are present we can compare directly; when only one changes, the
  // model's pre('validate') hook enforces price ≤ mrp against the stored value.
  if (has("mrp") && has("price") && Number(payload.mrp) < Number(payload.price)) {
    errors.mrp = "MRP cannot be less than price.";
  }

  if (has("stock")) {
    const stock = Number(payload.stock);
    if (!Number.isInteger(stock) || stock < 0) {
      errors.stock = "Stock must be a whole number of zero or more.";
    }
  }

  if (has("stockWas") && !Number.isInteger(Number(payload.stockWas))) {
    errors.stock = "Reload the product and enter the stock again.";
  }

  if (has("minimumOrderQty")) {
    const moq = Number(payload.minimumOrderQty);
    if (!Number.isInteger(moq) || moq < 1) {
      errors.minimumOrderQty = "Minimum order quantity must be at least 1.";
    }
  }

  if (has("quantityStep")) {
    const step = Number(payload.quantityStep);
    if (!Number.isInteger(step) || step < 1) {
      errors.quantityStep = "Quantity steps must be a whole number of at least 1.";
    }
  }

  if (has("status") && !["active", "draft", "archived"].includes(payload.status)) {
    errors.status = "Status must be active, draft, or archived.";
  }

  if (has("options") && !Array.isArray(payload.options)) {
    errors.options = "Options must be a list of { label, values }.";
  }

  // Shape only here; the rules that depend on the product's own price and
  // minimum order run in the model's pre('validate') hook on every save.
  if (has("priceTiers") && !Array.isArray(payload.priceTiers)) {
    errors.priceTiers = "Bulk pricing must be a list of quantity and price rows.";
  }

  return errors;
};

// A product's HSN code must be a row in the HSN table (or empty).
const validateHsnReference = async (payload, errors) => {
  if (typeof payload.hsnCode === "string" && payload.hsnCode.trim() !== "") {
    const exists = await HsnCode.exists({ code: payload.hsnCode.trim() });
    if (!exists) {
      errors.hsnCode = "Pick an HSN code from the HSN & GST rates list.";
    }
  }
  return errors;
};

// A product's collection must exist (or be empty = standalone).
const validateCollectionReference = async (payload, errors) => {
  if (typeof payload.collectionId === "string" && payload.collectionId.trim() !== "") {
    const exists = await Collection.exists({ id: payload.collectionId.trim() });
    if (!exists) {
      errors.collectionId = "Pick a collection from the list.";
    }
  }
  return errors;
};

// Mongoose ValidationErrors (e.g. the price ≤ mrp rule, which only fires on
// save) should read to the admin as a 400 with per-field messages, not a 500.
const mapMongooseValidationError = (error) => {
  if (error?.name !== "ValidationError" || !error.errors) {
    return null;
  }

  const errors = {};
  for (const [field, detail] of Object.entries(error.errors)) {
    errors[field] = detail.message;
  }
  return errors;
};

export const getAdminOrders = getOrders;
export const getAdminOrder = getOrder;
export const updateAdminOrder = updateOrder;
export const deleteAdminOrder = deleteOrder;
export const refundAdminOrder = refundOrderPayment;

export const getAdminUsers = async (_req, res, next) => {
  try {
    const users = await listUsers();

    return res.json({
      users: users.map((user) => mapUserForClient(user)),
    });
  } catch (error) {
    return next(error);
  }
};

export const getAdminProducts = async (req, res, next) => {
  try {
    const result = await listProducts({
      category: req.query.category,
      q: req.query.q,
      status: req.query.status,
      collection: typeof req.query.collection === "string" ? req.query.collection : undefined,
      page: req.query.page,
      limit: req.query.limit,
      // The admin list stays newest first; the shop shows Featured first.
      sort: "newest",
      includeInactive: true,
    });

    return res.json(result);
  } catch (error) {
    return next(error);
  }
};

export const createAdminProduct = async (req, res, next) => {
  const payload = req.body || {};
  const errors = await validateCollectionReference(
    payload,
    await validateHsnReference(payload, validateProductPayload(payload)),
  );

  if (hasProductValidationErrors(errors)) {
    return res.status(400).json({
      message: "Please correct the product fields.",
      errors,
    });
  }

  try {
    const product = await createProductRecord({
      ...payload,
      images: normalizeImages(payload.images),
      options: normalizeOptions(payload.options),
      source: "admin",
    });

    return res.status(201).json({
      message: "Product created successfully.",
      product,
    });
  } catch (error) {
    const validationErrors = mapMongooseValidationError(error);
    if (validationErrors) {
      return res.status(400).json({ message: "Please correct the product fields.", errors: validationErrors });
    }
    return next(error);
  }
};

export const updateAdminProduct = async (req, res, next) => {
  const payload = req.body || {};
  const errors = await validateCollectionReference(
    payload,
    await validateHsnReference(payload, validateProductPayload(payload, { partial: true })),
  );

  if (hasProductValidationErrors(errors)) {
    return res.status(400).json({
      message: "Please correct the product fields.",
      errors,
    });
  }

  const updates = { ...payload };
  if (payload.images !== undefined) {
    updates.images = normalizeImages(payload.images);
  }
  if (payload.options !== undefined) {
    updates.options = normalizeOptions(payload.options);
  }

  try {
    // updateProductRecord whitelists the writable fields, so id/slug/source
    // can't be changed even if the payload carries them.
    const product = await updateProductRecord(req.params.id, updates);

    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    return res.json({
      message: "Product updated successfully.",
      product,
    });
  } catch (error) {
    const validationErrors = mapMongooseValidationError(error);
    if (validationErrors) {
      return res.status(400).json({ message: "Please correct the product fields.", errors: validationErrors });
    }
    return next(error);
  }
};

/**
 * Product photo uploads. Returns the stored URLs; the admin then saves them
 * onto the product like any other field, so an upload that is never saved
 * costs an orphaned file and nothing else.
 *
 * Deliberately does not write to the product itself: photos are picked,
 * reordered, and removed before saving, and a half-uploaded gallery shouldn't
 * mutate a live catalog row.
 */
export const postAdminProductImages = (req, res) => {
  if (!req.files?.length) {
    return res.status(400).json({ message: "At least one image file is required." });
  }

  return res.status(201).json({
    images: req.files.map((file) => createUploadedFileUrl(req, file)),
  });
};

export const deleteAdminProduct = async (req, res, next) => {
  try {
    const wasDeleted = await deleteProductRecord(req.params.id);

    if (!wasDeleted) {
      return res.status(404).json({ message: "Product not found." });
    }

    return res.json({ message: "Product deleted successfully." });
  } catch (error) {
    return next(error);
  }
};
