import { Router } from "express";

import {
  requireAdmin,
  requireTrustedOrigin,
} from "../middleware/adminAuth.js";

import {
  getTrackingConfig,
  saveTrackingConfig,
} from "../controllers/trackingController.js";

const router = Router();

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.use(requireAdmin);

router.get("/:id", getTrackingConfig);

router.put(
  "/:id",
  requireTrustedOrigin,
  saveTrackingConfig
);

export default router;
