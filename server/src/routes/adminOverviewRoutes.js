import { Router } from "express";

import {
  requireAdmin,
} from "../middleware/adminAuth.js";

import {
  getOverview,
} from "../controllers/overviewController.js";

const router = Router();

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.use(requireAdmin);

router.get("/", getOverview);

export default router;
