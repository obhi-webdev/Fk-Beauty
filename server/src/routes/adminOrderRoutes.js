import { Router } from "express";

import {
  requireAdmin,
  requireTrustedOrigin,
} from "../middleware/adminAuth.js";

import {
  listOrders,
  getOrder,
  updateOrder,
  exportOrders,
} from "../controllers/adminOrderController.js";

const router = Router();

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.use(requireAdmin);

router.get("/", listOrders);
router.get("/export", exportOrders);
router.get("/:id", getOrder);

router.patch(
  "/:id",
  requireTrustedOrigin,
  updateOrder
);

export default router;
