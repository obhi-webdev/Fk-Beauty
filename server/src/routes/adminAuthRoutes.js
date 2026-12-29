import { MongoRateLimitStore } from "../services/mongoRateLimitStore.js";
import {
  changeAdminPassword,
  revokeAdminSessions,
} from "../controllers/adminSecurityController.js";

import { updateAdminProfile } from "../controllers/adminProfileController.js";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import {
  loginAdmin,
  getCurrentAdmin,
  logoutAdmin,
} from "../controllers/adminAuthController.js";

import {
  requireAdmin,
  requireTrustedOrigin,
} from "../middleware/adminAuth.js";

const router = Router();

const loginLimiter = rateLimit({
  ...(process.env.VERCEL === "1"
    ? {
        store: new MongoRateLimitStore("admin-login"),
        passOnStoreError: false,
      }
    : {}),
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: process.env.VERCEL !== "1",
  message: {
    success: false,
    message: "Too many login attempts. Try again later.",
  },
});

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.post(
  "/login",
  requireTrustedOrigin,
  loginLimiter,
  loginAdmin
);

router.get(
  "/me",
  requireAdmin,
  getCurrentAdmin
);

router.post(
  "/logout",
  requireTrustedOrigin,
  requireAdmin,
  logoutAdmin
);

const profileLimiter = rateLimit({
  ...(process.env.VERCEL === "1"
    ? {
        store: new MongoRateLimitStore("admin-profile"),
        passOnStoreError: false,
      }
    : {}),
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: process.env.VERCEL !== "1",
  message: {
    success: false,
    message: "Too many profile update attempts. Try again later.",
  },
});

router.patch(
  "/profile",
  requireTrustedOrigin,
  requireAdmin,
  profileLimiter,
  updateAdminProfile
);

const securityLimiter = rateLimit({
  ...(process.env.VERCEL === "1"
    ? {
        store: new MongoRateLimitStore("admin-security"),
        passOnStoreError: false,
      }
    : {}),

  windowMs: 15 * 60 * 1000,

  limit: 5,

  standardHeaders: "draft-7",

  legacyHeaders: false,

  skipSuccessfulRequests: process.env.VERCEL !== "1",

  message: {
    success: false,
    message:
      "Too many security attempts. Try again later.",
  },

});

router.patch(
  "/password",
  requireTrustedOrigin,
  requireAdmin,
  securityLimiter,
  changeAdminPassword
);

router.post(
  "/revoke-sessions",
  requireTrustedOrigin,
  requireAdmin,
  securityLimiter,
  revokeAdminSessions
);

export default router;
