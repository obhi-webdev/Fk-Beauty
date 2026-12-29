import { Router } from "express";

import {
  requireAdmin,
  requireTrustedOrigin,
} from "../middleware/adminAuth.js";

import {
  getSettings,
  updateSettings,
} from "../controllers/workspaceSettingsController.js";

const router = Router();

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.use(requireAdmin);

router.get("/", getSettings);

router.put(
  "/",
  requireTrustedOrigin,
  updateSettings
);

export default router;
