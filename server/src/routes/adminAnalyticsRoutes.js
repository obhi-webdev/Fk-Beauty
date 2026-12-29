import { Router } from "express";

import {
  requireAdmin,
} from "../middleware/adminAuth.js";

import {
  getAnalytics,
} from "../controllers/analyticsController.js";

const router = Router();

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.use(requireAdmin);

router.get("/", getAnalytics);

export default router;
