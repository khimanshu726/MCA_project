import crypto from "node:crypto";
import multer from "multer";
import path from "node:path";
import { mkdirSync } from "node:fs";
import { unlink } from "node:fs/promises";
import cloudinary from "./cloudinary.js";

/**
 * One owner for "where do uploaded files go".
 *
 * This logic was copy-pasted between orderUpload.js and designAssetUpload.js,
 * and both quietly fell back to local disk when Cloudinary wasn't configured.
 * That's fine on a laptop and destructive on Render, whose filesystem is
 * ephemeral: every redeploy wipes it. Customer artwork attached to a real,
 * paid order was being written somewhere guaranteed to be erased, with nothing
 * anywhere reporting it.
 *
 * So the driver choice lives here, it is reported by /api/health, and in
 * production a non-durable upload is refused rather than accepted and lost.
 * A 503 an admin can see beats a file that silently evaporates next deploy.
 */

export const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET,
  );

/** Local folder for files the public /uploads route must not serve. */
export const PRIVATE_DISK_DIR = "private-uploads";

export const getUploadDriver = () => (isCloudinaryConfigured() ? "cloudinary" : "disk");

/**
 * Durable = the file will still be there after a redeploy.
 *
 * Local disk qualifies in development (your machine keeps its files) and never
 * does in production, where the container's disk is thrown away.
 */
export const isUploadStorageDurable = () =>
  isCloudinaryConfigured() || process.env.NODE_ENV !== "production";

export const getUploadStorageStatus = () => ({
  driver: getUploadDriver(),
  durable: isUploadStorageDurable(),
  // Named so the operator knows which three vars to set, without exposing them.
  cloudinaryConfigured: isCloudinaryConfigured(),
});

/**
 * Blocks an upload that cannot be stored durably, instead of taking the file
 * and losing it. Only bites in production without Cloudinary — exactly the
 * configuration where the write would be pointless.
 */
const STORAGE_NOT_CONFIGURED = {
  code: "STORAGE_NOT_CONFIGURED",
  message:
    "File storage is not configured on this server, so uploads cannot be saved. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.",
};

export const requireDurableStorage = (_req, res, next) => {
  if (!isUploadStorageDurable()) {
    return res.status(503).json(STORAGE_NOT_CONFIGURED);
  }
  return next();
};

/** Every file multer took from this request, whichever way the route accepts them. */
export const uploadedFilesOf = (req) => [
  ...(req.file ? [req.file] : []),
  ...(Array.isArray(req.files) ? req.files : Object.values(req.files || {}).flat()),
];

/**
 * The same guard for routes where the file is optional — checkout being the
 * one that matters. Attaching artwork is optional there, so refusing the whole
 * route would block every order, including cash-on-delivery ones carrying no
 * file at all. This only objects when a file was actually sent.
 *
 * Runs after multer (it needs the parsed files), so the doomed file has already been
 * written; it's removed here rather than left behind as litter.
 */
export const rejectFileWhenStorageNotDurable = async (req, res, next) => {
  const files = uploadedFilesOf(req);
  if (files.length === 0 || isUploadStorageDurable()) {
    return next();
  }

  await Promise.all(
    files
      .filter((file) => file.path)
      .map((file) =>
        unlink(file.path).catch(() => {
          // Best-effort: the response below is what matters, and on a disk Render
          // is about to erase anyway, a leftover file is the lesser problem.
        }),
      ),
  );

  return res.status(503).json(STORAGE_NOT_CONFIGURED);
};

const buildFileFilter = (allowedTypes, label) => (_req, file, callback) => {
  if (allowedTypes.includes(file.mimetype)) {
    callback(null, true);
    return;
  }
  // Tagged 400: sending the wrong file type is the caller's mistake, and the
  // global error handler renders anything untagged as a 500.
  const error = new Error(`Only ${label} files are allowed.`);
  error.statusCode = 400;
  callback(error);
};

const cloudinaryFormatFor = (mimetype) =>
  ({
    "application/pdf": "pdf",
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/webp": "webp",
  })[mimetype] || "png";

/**
 * A multer storage engine that streams each upload straight to Cloudinary.
 *
 * This replaces the `multer-storage-cloudinary` package, which only supports
 * the Cloudinary SDK v1 — and SDK v1 has a known argument-injection
 * vulnerability (GHSA-g4mf-96x5-5m2c, fixed in v2.7.0). The engine is small and
 * fills in the same fields that package did, which is all the rest of the
 * server reads: `path` is the public URL (see createUploadedFileUrl) and
 * `filename` is the Cloudinary public id.
 */
export const createCloudinaryStorage = (getParams) => ({
  _handleFile(req, file, callback) {
    let settled = false;
    const done = (error, info) => {
      if (settled) return;
      settled = true;
      callback(error, info);
    };

    Promise.resolve()
      .then(() => getParams(req, file))
      .then((params) => {
        const upload = cloudinary.uploader.upload_stream(params, (error, result) => {
          if (error) {
            done(error);
            return;
          }
          done(null, {
            path: result.secure_url,
            filename: result.public_id,
            size: result.bytes,
            format: result.format,
            deliveryType: result.type,
          });
        });
        file.stream.on("error", done);
        file.stream.pipe(upload);
      })
      .catch(done);
  },

  // Called by multer when a later step of the same request fails (e.g. a second
  // file is rejected), so an orphaned upload doesn't stay in Cloudinary.
  _removeFile(_req, file, callback) {
    if (!file.filename) {
      callback(null);
      return;
    }
    cloudinary.uploader
      // Cloudinary only finds a private file when told it is private.
      .destroy(file.filename, ...(file.deliveryType === "private" ? [{ type: "private" }] : []))
      .then(() => callback(null))
      .catch(callback);
  },
});

// Files of one request arrive within the same millisecond and can share a name
// (the front of two designs), so the time alone would overwrite one of them.
const uniquePrefix = () => `${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;

/**
 * Builds a multer instance for one upload purpose.
 *
 * `isPrivate` keeps the Cloudinary original off the public CDN (only a signed,
 * expiring download link opens it), and local development files out of the
 * folder the /uploads static route serves.
 */
export const createUploader = ({
  folder,
  diskPrefix,
  allowedTypes,
  typeLabel,
  maxBytes = 10 * 1024 * 1024,
  isPrivate = false,
}) => {
  const deliveryType = isPrivate ? "private" : "upload";
  const diskDir = isPrivate ? PRIVATE_DISK_DIR : "uploads";
  const fileFilter = buildFileFilter(allowedTypes, typeLabel);

  if (isCloudinaryConfigured()) {
    const storage = createCloudinaryStorage((_req, file) => {
      const baseName = file.originalname.replace(/\.[^/.]+$/, "").replace(/[^a-zA-Z0-9]/g, "_");
      return {
        folder: `elite-empressions/${folder}`,
        format: cloudinaryFormatFor(file.mimetype),
        public_id: `${uniquePrefix()}_${baseName}`,
        ...(deliveryType !== "upload" ? { type: deliveryType } : {}),
      };
    });

    return multer({ storage, limits: { fileSize: maxBytes }, fileFilter });
  }

  const diskStorage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      const dir = path.resolve(process.cwd(), diskDir);
      mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (_req, file, cb) =>
      cb(null, `${diskPrefix}-${uniquePrefix()}-${file.originalname.replace(/[^a-zA-Z0-9.]/g, "_")}`),
  });

  return multer({ storage: diskStorage, limits: { fileSize: maxBytes }, fileFilter });
};

/**
 * An upload middleware that builds its multer instance on first request rather
 * than at import.
 *
 * The old middlewares resolved the driver at module load, which meant the
 * choice was frozen by whatever `dotenv` had managed to read by the time the
 * import graph ran — and made it untestable, since a test can't set env vars
 * before the module it imports has already branched on them. Rebuilding when
 * the driver changes also means adding Cloudinary keys takes effect on the next
 * boot without touching code.
 *
 * Pass `field` for one file, `field` + `multiple` for a list, or `fields`
 * (multer's [{ name, maxCount }]) when a form has several file inputs.
 */
export const createLazyUploader = ({ field, fields, multiple = false, maxFiles = 8, ...config }) => {
  let handler = null;
  let builtForDriver = null;

  return (req, res, next) => {
    const driver = getUploadDriver();

    if (!handler || builtForDriver !== driver) {
      const uploader = createUploader(config);
      if (fields) handler = uploader.fields(fields);
      else handler = multiple ? uploader.array(field, maxFiles) : uploader.single(field);
      builtForDriver = driver;
    }

    return handler(req, res, next);
  };
};

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
export const ARTWORK_TYPES = ["application/pdf", "image/png", "image/jpeg", "image/jpg"];
