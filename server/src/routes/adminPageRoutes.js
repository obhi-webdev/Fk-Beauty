import { Router } from "express";

import {
  requireAdmin,
  requireTrustedOrigin,
} from "../middleware/adminAuth.js";

import {
  listPages,
  createPage,
  getPage,
  updatePage,
  duplicatePage,
  publishPage,
  unpublishPage,
  archivePage,
  restorePage,
} from "../controllers/landingPageController.js";

const router = Router();

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.use(requireAdmin);

router.get("/", listPages);

router.post(
  "/",
  requireTrustedOrigin,
  createPage
);

router.get("/:id", getPage);

router.patch(
  "/:id",
  requireTrustedOrigin,
  updatePage
);

router.post(
  "/:id/duplicate",
  requireTrustedOrigin,
  duplicatePage
);

router.post(
  "/:id/publish",
  requireTrustedOrigin,
  publishPage
);

router.post(
  "/:id/unpublish",
  requireTrustedOrigin,
  unpublishPage
);

router.post(
  "/:id/archive",
  requireTrustedOrigin,
  archivePage
);

router.post(
  "/:id/restore",
  requireTrustedOrigin,
  restorePage
);

export default router;
