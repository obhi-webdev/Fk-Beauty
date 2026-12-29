import {
  scheduleConversionDelivery,
} from "../services/conversionDispatch.js";

import mongoose from "mongoose";
import { enqueuePurchase } from "../services/conversionQueue.js";
import {
  getConversionRequestContext,
} from "../utils/conversionRequest.js";

import {
  randomBytes,
  createHash,
} from "node:crypto";

import Order from "../models/Order.js";
import LandingPage from "../models/LandingPage.js";

import {
  createOrderSchema,
} from "../validators/orderValidator.js";

import {
  slugSchema,
} from "../validators/landingPageValidator.js";

function fail(res, status, message) {
  return res.status(status).json({
    success: false,
    message,
  });
}

function orderNumber() {
  const date = new Date()
    .toISOString()
    .slice(0, 10)
    .replaceAll("-", "");

  const suffix = randomBytes(6)
    .toString("hex")
    .toUpperCase();

  return `MOAS-${date}-${suffix}`;
}

function publicReceipt(order) {
  return {
    orderNumber: order.orderNumber,
    productName: order.product.name,
    quantity: order.product.quantity,
    subtotal: order.subtotal,
    deliveryCharge: order.delivery.charge,
    total: order.total,
    currency: order.currency,
    paymentMethod: order.paymentMethod,
  };
}

function hashRequest(data) {
  return createHash("sha256")
    .update(JSON.stringify(data))
    .digest("hex");
}

function existingResponse(res, order, requestHash) {
  if (order.requestHash !== requestHash) {
    return fail(
      res,
      409,
      "Order submission key already used"
    );
  }

  return res.status(200).json({
    success: true,
    message: "Order already received",
    duplicate: true,
    order: publicReceipt(order),
  });
}

export async function createOrder(req, res, next) {
  let pageId;
  let requestHash;
  let data;

  try {
    res.set("Cache-Control", "no-store");

    const slug = slugSchema.safeParse(req.params.slug);

    if (!slug.success) {
      return fail(res, 404, "Landing page not found");
    }

    const parsed = createOrderSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid order information",
        errors: parsed.error.issues.map(issue => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    data = parsed.data;

    requestHash = hashRequest({
      name: data.name,
      phone: data.phone,
      address: data.address,
      note: data.note,
      quantity: data.quantity,
      deliveryArea: data.deliveryArea,
    });

    const page = await LandingPage.findOne({
      slug: slug.data,
    }).lean();

    if (!page) {
      return fail(res, 404, "Landing page not found");
    }

    pageId = page._id;

    const existing = await Order.findOne({
      landingPage: pageId,
      idempotencyKey: data.idempotencyKey,
    }).select("+requestHash");

    if (existing) {
      return existingResponse(
        res,
        existing,
        requestHash
      );
    }

    if (page.status !== "published") {
      return fail(res, 404, "Landing page not found");
    }

    if (!page.orderForm.enabled) {
      return fail(res, 409, "Ordering is disabled");
    }

    if (
      !page.product.name ||
      !Number.isFinite(page.product.salePrice) ||
      page.product.salePrice <= 0
    ) {
      return fail(res, 409, "Product is unavailable");
    }

    if (
      page.orderForm.requireAddress &&
      data.address.length < 5
    ) {
      return fail(
        res,
        400,
        "Please enter a complete delivery address"
      );
    }

    if (
      !page.orderForm.allowQuantity &&
      data.quantity !== 1
    ) {
      return fail(res, 400, "Only one item is allowed");
    }

    if (data.quantity > page.orderForm.maxQuantity) {
      return fail(
        res,
        400,
        `Maximum quantity is ${page.orderForm.maxQuantity}`
      );
    }

    // Use integer paisa for monetary calculations.

    const unitPricePaisa = Math.round(
      page.product.salePrice * 100
    );

    const deliveryPaisa = page.delivery.freeDelivery
      ? 0
      : Math.round(
          page.delivery[data.deliveryArea] * 100
        );

    const subtotalPaisa =
      unitPricePaisa * data.quantity;

    const totalPaisa =
      subtotalPaisa + deliveryPaisa;

    const orderPayload = {
      orderNumber: orderNumber(),

      landingPage: pageId,
      pageTitle: page.title,
      pageSlug: page.slug,

      customer: {
        name: data.name,
        phone: data.phone,
        address: data.address,
        note: data.note,
      },

      product: {
        name: page.product.name,
        sku: page.product.sku,
        unitPrice: unitPricePaisa / 100,
        quantity: data.quantity,
      },

      delivery: {
        area: data.deliveryArea,
        charge: deliveryPaisa / 100,
      },

      subtotal: subtotalPaisa / 100,
      total: totalPaisa / 100,

      currency: "BDT",
      paymentMethod: "cod",
      paymentStatus: "unpaid",
      status: "pending",

      idempotencyKey: data.idempotencyKey,
      requestHash,

      source: data.source || {},
    };

    let order;
    let purchaseEvent = null;

    const shouldTrack =
      data.tracking?.consent === true &&
      page.tracking?.enabled === true;

    if (shouldTrack) {
      const session = await mongoose.startSession();

      try {
        await session.withTransaction(async () => {
          const [created] = await Order.create(
            [orderPayload],
            { session }
          );

          const queued = await enqueuePurchase({
            page,
            order: created,
            tracking: data.tracking,

            requestContext:
              getConversionRequestContext(req),

            session,
          });

          purchaseEvent = queued.queued
            ? {
                pixelId: page.tracking.metaPixelId,
                eventName: "Purchase",
                eventId: queued.eventId,
              }
            : null;

          order = created;
        });

      } finally {
        await session.endSession();
      }

    } else {
      order = await Order.create(orderPayload);
    }

    if (purchaseEvent) {
      scheduleConversionDelivery(purchaseEvent);
    }

    return res.status(201).json({
      success: true,
      message: "Order placed successfully",
      duplicate: false,
      order: publicReceipt(order),
    });

  } catch (error) {
    if (
      error.code === 11000 &&
      pageId &&
      data &&
      requestHash
    ) {
      try {
        const existing = await Order.findOne({
          landingPage: pageId,
          idempotencyKey: data.idempotencyKey,
        }).select("+requestHash");

        if (existing) {
          return existingResponse(
            res,
            existing,
            requestHash
          );
        }
      } catch (lookupError) {
        return next(lookupError);
      }
    }

    return next(error);
  }
}
