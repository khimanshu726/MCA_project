import { Router } from "express";
import { postCustomerPhoto, viewCustomerPhoto } from "../controllers/customerPhotoController.js";
import { uploadCustomerPhoto } from "../middleware/customerPhotoUpload.js";
import { requireDurableStorage } from "../config/uploadStorage.js";
import { optionalAuthenticateCustomer } from "../middleware/authenticateCustomer.js";
import { createLimiter } from "../middleware/rateLimits.js";

const router = Router();

// Uploads are open to guests (checkout is), so they get their own, tighter
// limit than the general API one.
const photoUploadLimiter = createLimiter({
  windowMs: 15 * 60_000,
  max: 20,
  message: "Too many photo uploads. Please wait a few minutes and try again.",
});

// Guarded before multer: the file is the whole point of this route, so there
// is nothing to do if it can't be kept.
router.post(
  "/",
  photoUploadLimiter,
  requireDurableStorage,
  optionalAuthenticateCustomer,
  uploadCustomerPhoto,
  postCustomerPhoto,
);

// Opens a photo from a signed, expiring link (made for the admin by
// GET /api/admin/customer-photos/:id/link).
router.get("/:id/view", viewCustomerPhoto);

export default router;
