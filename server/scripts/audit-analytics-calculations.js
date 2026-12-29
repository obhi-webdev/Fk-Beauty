import dotenv from "dotenv";
import mongoose from "mongoose";
import { randomUUID, createHash } from "node:crypto";

import Admin from "../src/models/Admin.js";
import LandingPage from "../src/models/LandingPage.js";
import Order from "../src/models/Order.js";
import ConversionEvent from "../src/models/ConversionEvent.js";

import {
  connectDatabase,
} from "../src/config/database.js";

import {
  createAdminToken,
  COOKIE_NAME,
} from "../src/utils/auth.js";

dotenv.config({ quiet: true });

const BASE =
  "http://localhost:5173/api/admin/analytics";

const runId = randomUUID();
const slug = `analytics-audit-${runId.slice(0, 12)}`;

let pageId;
let passed = 0;

function check(condition, label) {
  if (!condition) throw new Error(label);

  passed++;
  console.log("PASS:", label);
}

try {
  console.log("=== REAL ANALYTICS CALCULATION AUDIT ===");

  await connectDatabase();

  check(
    process.env.NODE_ENV === "development",
    "Development environment verified"
  );

  check(
    process.env.CAPI_WORKER_ENABLED !== "true",
    "Live CAPI worker disabled"
  );

  const admin = await Admin.findOne({
    role: "superadmin",
    isActive: true,
  }).select("+tokenVersion");

  check(Boolean(admin), "Active admin available");

  const headers = {
    Cookie: `${COOKIE_NAME}=${createAdminToken(admin)}`,
  };

  const page = await LandingPage.create({
    title: "Temporary Analytics Audit",
    slug,
    status: "draft",

    product: {
      name: "Analytics Test Product",
      salePrice: 1500,
    },

    tracking: {
      enabled: false,
    },

    createdBy: admin._id,
  });

  pageId = page._id;

  check(true, "Isolated temporary page created");

  const fixtures = [
    {
      subtotal: 1500,
      charge: 80,
      status: "delivered",
      payment: "paid",
      source: "Facebook",
    },
    {
      subtotal: 2000,
      charge: 130,
      status: "delivered",
      payment: "paid",
      source: "facebook",
    },
    {
      subtotal: 1000,
      charge: 80,
      status: "pending",
      payment: "unpaid",
      source: "Google",
    },
    {
      subtotal: 1500,
      charge: 130,
      status: "returned",
      payment: "unpaid",
      source: "TikTok",
    },
    {
      subtotal: 2000,
      charge: 80,
      status: "cancelled",
      payment: "unpaid",
      source: "",
    },
  ];

  for (const [index, row] of fixtures.entries()) {
    await Order.create({
      orderNumber:
        `AUDIT-${runId.slice(0, 8)}-${index + 1}`,

      landingPage: pageId,
      pageTitle: page.title,
      pageSlug: slug,

      customer: {
        name: "Temporary Audit Customer",
        phone: "01700000000",
        address: "Synthetic test address",
        note: "",
      },

      product: {
        name: "Analytics Test Product",
        sku: "AUDIT",
        unitPrice: row.subtotal,
        quantity: 1,
      },

      delivery: {
        area: row.charge === 80
          ? "insideDhaka"
          : "outsideDhaka",

        charge: row.charge,
      },

      subtotal: row.subtotal,
      total: row.subtotal + row.charge,
      currency: "BDT",

      paymentMethod: "cod",
      paymentStatus: row.payment,
      status: row.status,

      idempotencyKey: randomUUID(),

      requestHash: createHash("sha256")
        .update(`${runId}-${index}`)
        .digest("hex"),

      source: {
        utmSource: row.source,
      },
    });
  }

  check(
    await Order.countDocuments({
      landingPage: pageId,
    }) === 5,
    "Five temporary orders created"
  );

  const eventFixtures = [
    { status: "sent", testMode: false },
    { status: "sent", testMode: false },
    { status: "failed", testMode: false },
    { status: "pending", testMode: false },
    { status: "skipped", testMode: false },
    { status: "sent", testMode: true },
  ];

  for (const row of eventFixtures) {
    await ConversionEvent.create({
      landingPage: pageId,
      pixelId: "123456789012345",

      eventName: "Purchase",
      eventId: `analytics-${randomUUID()}`,
      eventTime: new Date(),

      status: row.status,
      testMode: row.testMode,

      value: 1500,
      currency: "BDT",
      userData: null,
    });
  }

  check(
    await ConversionEvent.countDocuments({
      landingPage: pageId,
    }) === 6,
    "Six synthetic conversion records created"
  );

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const query = new URLSearchParams({
    landingPage: String(pageId),
    from: today,
    to: today,
  });

  const response = await fetch(
    `${BASE}?${query}`,
    { headers }
  );

  check(
    response.status === 200,
    "Analytics API HTTP 200"
  );

  const data = await response.json();
  const s = data.summary;

  const expected = {
    totalOrders: 5,
    grossOrderValue: 8500,
    collectedRevenue: 3710,
    productRevenue: 8000,
    deliveryCharges: 500,
    unitsSold: 5,
    averageOrderValue: 1700,
    delivered: 2,
    pending: 1,
    returned: 1,
    cancelled: 1,
    confirmed: 0,
    processing: 0,
    shipped: 0,
    deliverySuccessRate: 66.67,
  };

  console.log("\n=== ORDER CALCULATIONS ===");

  for (const [key, value] of Object.entries(expected)) {
    check(
      s[key] === value,
      `${key}: ${s[key]} (expected ${value})`
    );
  }

  console.log("\n=== DAILY TREND ===");

  check(
    data.daily.length === 1,
    "Single-day date range verified"
  );

  check(
    data.daily[0].orders === 5,
    "Daily order count reconciled"
  );

  check(
    data.daily[0].orderValue === 8500,
    "Daily gross value reconciled"
  );

  check(
    data.daily[0].collectedRevenue === 3710,
    "Daily paid value reconciled"
  );

  console.log("\n=== LANDING PAGE PERFORMANCE ===");

  check(
    data.topPages.length === 1,
    "Landing page filter isolated test records"
  );

  check(
    data.topPages[0].orderValue === 8500,
    "Landing page gross value verified"
  );

  check(
    data.topPages[0].delivered === 2,
    "Landing page delivered count verified"
  );

  console.log("\n=== UTM ATTRIBUTION ===");

  const facebook = data.sources.find(
    row => row._id === "facebook"
  );

  check(
    facebook?.orders === 2,
    "UTM source case normalization"
  );

  check(
    facebook?.orderValue === 3710,
    "Facebook order value verified"
  );

  check(
    data.sources.some(
      row => row._id === "Unattributed"
        && row.orders === 1
    ),
    "Unattributed orders classified correctly"
  );

  check(
    data.sources.reduce(
      (sum, row) => sum + row.orders,
      0
    ) === 5,
    "UTM source order totals reconciled"
  );

  console.log("\n=== CAPI CALCULATIONS ===");

  const capiExpected = {
    total: 5,
    sent: 2,
    failed: 1,
    pending: 1,
    skipped: 1,
    processing: 0,
    successRate: 66.67,
  };

  for (
    const [key, value]
    of Object.entries(capiExpected)
  ) {
    check(
      data.capi[key] === value,
      `CAPI ${key}: ${data.capi[key]}`
    );
  }

  check(
    data.capi.sent === 2,
    "Test-mode conversion excluded"
  );

  console.log("\n=== VERIFIED ANALYTICS ===");
  console.table(data.summary);
  console.table(data.capi);

  console.log(`\nTOTAL PASSED: ${passed}`);

  console.log(
    "=== REAL ANALYTICS CALCULATION AUDIT PASSED ==="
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

      await LandingPage.deleteOne({
        _id: pageId,
      });

      console.log(
        "PASS: All temporary analytics records removed"
      );
    }

  } catch {
    console.error(
      "FAIL: Temporary data cleanup requires attention",
      slug
    );

    process.exitCode = 1;

  } finally {
    await mongoose.disconnect();
  }
}
