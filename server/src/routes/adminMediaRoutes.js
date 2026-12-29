import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
  requireAdmin,
  requireTrustedOrigin,
} from "../middleware/adminAuth.js";

import {
  uploadSingleMedia,
  validateMedia,
} from "../middleware/mediaUpload.js";

import {
  listMedia,
  uploadMedia,
} from "../controllers/mediaController.js";

const router = Router();

const uploadLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Upload limit reached. Try again shortly.",
  },
});

let activeUploads = 0;

function limitConcurrentUploads(req, res, next) {
  if (activeUploads >= 2) {
    return res.status(429).json({
      success: false,
      message: "Another upload is in progress",
    });
  }

  activeUploads++;

  let released = false;

  function release() {
    if (released) return;
    released = true;
    activeUploads--;
  }

  res.once("finish", release);
  res.once("close", release);

  next();
}

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.use(requireAdmin);

router.get("/", listMedia);

router.post(
  "/upload",
  requireTrustedOrigin,
  uploadLimiter,
  limitConcurrentUploads,
  uploadSingleMedia,
  validateMedia,
  uploadMedia
);

export default router;
