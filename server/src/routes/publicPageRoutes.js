import { MongoRateLimitStore } from "../services/mongoRateLimitStore.js";
import { createOrder } from "../controllers/orderController.js";
import {
  createVisitorConversion,
} from "../controllers/visitorConversionController.js";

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

const visitorEventLimiter = rateLimit({

  ...(process.env.VERCEL === "1"
    ? {
        store: new MongoRateLimitStore("public-events"),
        passOnStoreError: false,
      }
    : {}),

  windowMs: 60000,

  limit: 60,

  standardHeaders: "draft-7",

  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many tracking requests",
  },

});

router.post(
  "/:slug/events",
  visitorEventLimiter,
  createVisitorConversion
);

export default router;
