import dotenv from "dotenv";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

import Admin from "../src/models/Admin.js";
import LandingPage from "../src/models/LandingPage.js";
import Order from "../src/models/Order.js";
import TrackingConfig from "../src/models/TrackingConfig.js";
import ConversionEvent from "../src/models/ConversionEvent.js";

import {
  connectDatabase,
} from "../src/config/database.js";

import {
  encryptTrackingToken,
} from "../src/utils/trackingEncryption.js";

import {
  sha256,
} from "../src/utils/metaMatching.js";

dotenv.config({ quiet: true });

const BASE = "http://localhost:5173";

const slug =
  `capi-audit-${randomUUID().slice(0, 12)}`;

const pixelId = "123456789012345";

let pageId = null;
let passed = 0;

function check(condition, label) {
  if (!condition) {
    throw new Error(label);
  }

  passed++;
  console.log("PASS:", label);
}

async function placeOrder(payload) {
  const response = await fetch(
    `${BASE}/api/public/pages/${slug}/orders`,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify(payload),

      signal: AbortSignal.timeout(30000),
    }
  );

  const body = await response.json();

  return {
    status: response.status,
    body,
  };
}

try {
  console.log("=== FULL CAPI INTEGRATION AUDIT ===");

  await connectDatabase();

  check(
    process.env.CAPI_WORKER_ENABLED !== "true",
    "Live worker disabled"
  );

  const admin = await Admin.findOne({
    isActive: true,
    role: "superadmin",
  });

  check(Boolean(admin), "Active admin available");

  const page = await LandingPage.create({
    title: "Temporary CAPI Audit",
    slug,
    status: "published",

    product: {
      name: "Audit Product",
      sku: "AUDIT-SKU",
      headline: "Temporary Test Product",
      regularPrice: 1500,
      salePrice: 1000,

      media: [
        {
          type: "image",
          url: "https://example.com/audit.jpg",
          alt: "Audit image",
        },
      ],
    },

    delivery: {
      insideDhaka: 80,
      outsideDhaka: 130,
      freeDelivery: false,
    },

    orderForm: {
      enabled: true,
      allowQuantity: true,
      maxQuantity: 5,
      requireAddress: true,
    },

    tracking: {
      enabled: true,
      metaPixelId: pixelId,
    },

    createdBy: admin._id,
    publishedAt: new Date(),
  });

  pageId = page._id;

  check(
    Boolean(pageId),
    "Temporary landing page created"
  );

  await TrackingConfig.create({
    landingPage: pageId,
    pixelId,
    capiEnabled: true,

    encryptedAccessToken:
      encryptTrackingToken(
        "MOAS-DUMMY-AUDIT-TOKEN"
      ),

    testMode: true,
    testEventCode: "AUDIT123",

    events: {
      pageView: true,
      viewContent: true,
      initiateCheckout: true,
      purchase: true,
    },

    updatedBy: admin._id,
  });

  check(
    true,
    "Temporary tracking configuration created"
  );

  const publicResponse = await fetch(
    `${BASE}/api/public/pages/${slug}`
  );

  const publicBody =
    await publicResponse.json();

  check(
    publicResponse.status === 200,
    "Published landing page accessible"
  );

  check(
    publicBody.page?.tracking?.metaPixelId ===
    pixelId,
    "Correct public pixel configuration"
  );

  check(
    !JSON.stringify(publicBody)
      .includes("MOAS-DUMMY-AUDIT-TOKEN") &&
    !JSON.stringify(publicBody)
      .includes("encryptedAccessToken") &&
    !JSON.stringify(publicBody)
      .includes("AUDIT123"),
    "Private tracking credentials excluded"
  );

  const payload = {
    name: "Audit Customer",
    phone: "01700000000",
    address: "Temporary test address",
    note: "",
    quantity: 2,
    deliveryArea: "outsideDhaka",
    idempotencyKey: randomUUID(),

    tracking: {
      consent: true,
      fbp: "fb.1.1700000000000.123456789",
      fbc: "fb.1.1700000000000.AUDITCLICK",
    },
  };

  const first = await placeOrder(payload);

  check(
    first.status === 201,
    `Consent-enabled order created (HTTP ${first.status})`
  );

  check(
    first.body.order?.total === 2130,
    "Server-calculated total is BDT 2130"
  );

  const order = await Order.findOne({
    landingPage: pageId,
    orderNumber: first.body.order.orderNumber,
  }).lean();

  check(
    Boolean(order),
    "Order persisted in MongoDB"
  );

  const job = await ConversionEvent.findOne({
    landingPage: pageId,
    order: order._id,
  }).select("+userData").lean();

  check(
    Boolean(job),
    "Conversion event persisted atomically"
  );

  check(
    job.status === "pending",
    "Conversion event pending"
  );

  check(
    job.eventName === "Purchase",
    "Correct conversion event name"
  );

  check(
    job.eventId ===
      `purchase-${order.orderNumber}`,
    "Browser-server event ID matched"
  );

  check(
    job.pixelId === pixelId,
    "Correct conversion pixel"
  );

  check(
    job.customData.value === 2130 &&
    job.customData.currency === "BDT",
    "Correct conversion value and currency"
  );

  check(
    job.userData.ph[0] ===
      sha256("8801700000000"),
    "Customer phone securely hashed"
  );

  check(
    job.userData.fbp ===
      payload.tracking.fbp &&
    job.userData.fbc ===
      payload.tracking.fbc,
    "Browser and click IDs preserved"
  );

  check(
    job.testMode === true &&
    Boolean(job.configRevision),
    "Test mode and configuration revision saved"
  );

  const duplicate = await placeOrder(payload);

  check(
    duplicate.status === 200 &&
    duplicate.body.duplicate === true,
    "Duplicate order safely recognized"
  );

  check(
    duplicate.body.order.orderNumber ===
      order.orderNumber,
    "Duplicate returns original receipt"
  );

  check(
    await Order.countDocuments({
      landingPage: pageId,
    }) === 1,
    "Exactly one order persisted"
  );

  check(
    await ConversionEvent.countDocuments({
      landingPage: pageId,
    }) === 1,
    "Exactly one conversion event persisted"
  );

  const changed = await placeOrder({
    ...payload,
    quantity: 3,
  });

  check(
    changed.status === 409,
    "Modified duplicate order rejected"
  );

  const denied = await placeOrder({
    ...payload,
    idempotencyKey: randomUUID(),

    tracking: {
      consent: false,
    },
  });

  check(
    denied.status === 201,
    "Order allowed without marketing consent"
  );

  check(
    await Order.countDocuments({
      landingPage: pageId,
    }) === 2,
    "Both legitimate orders persisted"
  );

  check(
    await ConversionEvent.countDocuments({
      landingPage: pageId,
    }) === 1,
    "Consent-denied order not tracked"
  );

  console.log("");
  console.log(`TOTAL PASSED: ${passed}`);
  console.log(
    "=== ORDER-TO-CAPI AUDIT PASSED ==="
  );

} catch (error) {
  console.error("FAIL:", error.message);
  process.exitCode = 1;

} finally {
  try {
    if (pageId) {
      await ConversionEvent.deleteMany({
        landingPage: pageId,
      });

      await Order.deleteMany({
        landingPage: pageId,
      });

      await TrackingConfig.deleteMany({
        landingPage: pageId,
      });

      await LandingPage.deleteOne({
        _id: pageId,
      });

      console.log(
        "PASS: Temporary audit records removed"
      );
    }

  } catch {
    console.error(
      "FAIL: Audit cleanup requires attention",
      slug
    );

    process.exitCode = 1;

  } finally {
    await mongoose.disconnect();
  }
}
