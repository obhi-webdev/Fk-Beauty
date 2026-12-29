
import {
  authorizeDirectUpload,
} from "../controllers/directUploadController.js";

import {
  registerDirectUpload,
} from "../controllers/mediaRegistrationController.js";
import { MongoRateLimitStore } from "../services/mongoRateLimitStore.js";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";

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
  ...(process.env.VERCEL === "1"
    ? {
        store: new MongoRateLimitStore("media-upload"),
        passOnStoreError: false,
      }
    : {}),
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
  requireLegacyUploadSupport,
  requireTrustedOrigin,
  uploadLimiter,
  limitConcurrentUploads,
  uploadSingleMedia,
  validateMedia,
  uploadMedia
);


const directAuthorizationLimiter = rateLimit({

  windowMs: 60 * 1000,

  limit: 10,

  ...(process.env.VERCEL === "1"
    ? {
        store: new MongoRateLimitStore(
          "direct-media-authorization"
        ),
        passOnStoreError: false,
      }
    : {}),

  standardHeaders: "draft-7",

  legacyHeaders: false,

  message: {
    success: false,
    message: "Upload authorization limit exceeded",
  },

});

const directRegistrationLimiter = rateLimit({

  windowMs: 60 * 1000,

  limit: 30,

  ...(process.env.VERCEL === "1"
    ? {
        store: new MongoRateLimitStore(
          "direct-media-registration"
        ),
        passOnStoreError: false,
      }
    : {}),

  standardHeaders: "draft-7",

  legacyHeaders: false,

  message: {
    success: false,
    message: "Media registration limit exceeded",
  },

});

router.post(
  "/authorize",
  requireTrustedOrigin,
  requireAdmin,
  directAuthorizationLimiter,
  authorizeDirectUpload
);

router.post(
  "/register",
  requireTrustedOrigin,
  requireAdmin,
  directRegistrationLimiter,
  registerDirectUpload
);


function requireLegacyUploadSupport(req, res, next) {

  if (process.env.VERCEL === "1") {

    return res.status(410).json({
      success: false,
      message: "Use secure direct media upload",
    });

  }

  next();

}

export default router;
