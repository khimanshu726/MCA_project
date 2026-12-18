import crypto from "node:crypto";
import path from "node:path";
import { unlink } from "node:fs/promises";
import cloudinary from "../config/cloudinary.js";
import { appConfig } from "../config.js";
import { PRIVATE_DISK_DIR } from "../config/uploadStorage.js";
import { createUploadedFileUrl } from "../utils/orderHelpers.js";

/**
 * Customers' artwork and quote samples. The database keeps a reference
 * ("private:cloudinary:<id>.<format>" or "private:disk:<name>"), not a web
 * address: only a link signed here opens the file, until it expires. Files
 * from before this stay at the public address stored with their order.
 */
const PREFIX = "private:";

// An admin session lasts 8 hours, so links on an open order page keep working.
export const ADMIN_LINK_TTL_SECONDS = 8 * 60 * 60;
// For a link in an email, which may be opened weeks later.
export const EMAIL_LINK_TTL_SECONDS = 90 * 24 * 60 * 60;

export const isPrivateRef = (value) => typeof value === "string" && value.startsWith(PREFIX);

const privateRefFor = (file) => {
  if (file?.deliveryType === "private") return `${PREFIX}cloudinary:${file.filename}.${file.format || "jpg"}`;
  if (file?.destination && path.basename(file.destination) === PRIVATE_DISK_DIR) return `${PREFIX}disk:${file.filename}`;
  return "";
};

/** What the database keeps for a file multer just saved, or "" for no file. */
export const storedFileRef = (req, file) => privateRefFor(file) || createUploadedFileUrl(req, file);

const parseRef = (ref) => {
  const [, storage, name] = /^private:(cloudinary|disk):(.+)$/.exec(ref) || [];
  if (!name) return null;
  if (storage === "disk") {
    const dir = path.resolve(process.cwd(), PRIVATE_DISK_DIR);
    const filePath = path.resolve(dir, name);
    return filePath.startsWith(dir + path.sep) ? { storage, filePath } : null;
  }
  const dot = name.lastIndexOf(".");
  return { storage, publicId: name.slice(0, dot), format: name.slice(dot + 1) };
};

const signatureFor = (ref, expires) =>
  crypto.createHmac("sha256", appConfig.jwtSecret).update(`private-file:${ref}:${expires}`).digest("base64url");

/** A link that opens the file without a login until it expires. Anything that isn't a private reference is returned as it is. */
export const signedFileUrl = (ref, { ttlSeconds = ADMIN_LINK_TTL_SECONDS, now = Date.now() } = {}) => {
  if (!isPrivateRef(ref)) return ref;
  const expires = Math.floor(now / 1000) + ttlSeconds;
  return `/api/files/${Buffer.from(ref).toString("base64url")}?expires=${expires}&sig=${signatureFor(ref, expires)}`;
};

const isValidLink = (ref, expires, sig) => {
  if (!Number.isInteger(expires) || typeof sig !== "string" || expires * 1000 < Date.now()) return false;
  const expected = Buffer.from(signatureFor(ref, expires));
  const given = Buffer.from(sig);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
};

/** GET /api/files/:ref — opens a file from a signed link. */
export const openPrivateFile = (req, res) => {
  const ref = Buffer.from(req.params.ref, "base64url").toString();
  if (!isValidLink(ref, Number(req.query.expires), req.query.sig)) {
    return res.status(403).json({ message: "This file link has expired. Open it again from the order." });
  }

  const file = parseRef(ref);
  if (!file) return res.status(404).json({ message: "File not found." });

  res.set({
    "Cache-Control": "private, max-age=300",
    "X-Robots-Tag": "noindex, nofollow",
    "Cross-Origin-Resource-Policy": "cross-origin",
  });

  if (file.storage === "cloudinary") {
    return res.redirect(
      302,
      cloudinary.utils.private_download_url(file.publicId, file.format, {
        resource_type: "image",
        type: "private",
        expires_at: Math.floor(Date.now() / 1000) + 15 * 60,
      }),
    );
  }
  return res.sendFile(file.filePath, (error) => {
    if (error && !res.headersSent) res.status(404).json({ message: "File not found." });
  });
};

// "https://res.cloudinary.com/<cloud>/image/upload/v123/folder/name.png" → "folder/name"
const publicIdFromUrl = (url) =>
  url.includes("/upload/") ? url.split("/upload/")[1].split("/").slice(1).join("/").replace(/\.[^/.]+$/, "") : "";

/** Deletes a stored file, given what the database keeps for it. Never throws: the order matters more. */
export const deleteStoredFile = async (value) => {
  if (!value) return;
  try {
    if (!isPrivateRef(value)) {
      const publicId = publicIdFromUrl(value);
      if (publicId) await cloudinary.uploader.destroy(publicId);
      return;
    }
    const file = parseRef(value);
    if (file?.storage === "cloudinary") await cloudinary.uploader.destroy(file.publicId, { type: "private" });
    else if (file) await unlink(file.filePath);
  } catch (error) {
    console.error("Couldn't delete a stored file:", error.message);
  }
};

/** An order as the admin sees it: every file as a link that opens. */
export const withFileLinks = (order) => {
  if (!order) return order;
  const plain = typeof order.toObject === "function" ? order.toObject() : order;
  return {
    ...plain,
    uploadedFileURL: signedFileUrl(plain.uploadedFileURL),
    designFiles: (plain.designFiles || []).map((file) => ({ ...file, url: signedFileUrl(file.url) })),
  };
};
