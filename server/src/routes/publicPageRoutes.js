import { MongoRateLimitStore } from "../services/mongoRateLimitStore.js";
import { createOrder } from "../controllers/orderController.js";
import { rateLimit } from "express-rate-limit";
import { Router } from "express";

import {
  getPublicPage,
} from "../controllers/landingPageController.js";

const router = Router();

router.get("/:slug", getPublicPage);


const orderLimiter = rateLimit({
  ...(process.env.VERCEL === "1"
    ? {
        store: new MongoRateLimitStore("public-orders"),
        passOnStoreError: false,
      }
    : {}),
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many order attempts. Try again later.",
  },
});

router.post(
  "/:slug/orders",
  orderLimiter,
  createOrder
);

export default router;
