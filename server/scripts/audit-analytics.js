import dotenv from "dotenv";
import mongoose from "mongoose";

import Admin from "../src/models/Admin.js";
import Order from "../src/models/Order.js";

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

let passed = 0;

function check(condition, label) {
  if (!condition) throw new Error(label);

  passed++;
  console.log("PASS:", label);
}

try {
  await connectDatabase();

  const unauthorized = await fetch(BASE);

  check(
    unauthorized.status === 401,
    "Unauthenticated analytics blocked"
  );

  const admin = await Admin.findOne({
    role: "superadmin",
    isActive: true,
  }).select("+tokenVersion");

  check(Boolean(admin), "Active admin available");

  const token = createAdminToken(admin);

  const headers = {
    Cookie: `${COOKIE_NAME}=${token}`,
  };

  const response = await fetch(BASE, { headers });

  check(
    response.status === 200,
    `Authenticated analytics HTTP ${response.status}`
  );

  const data = await response.json();

  check(
    data.success === true,
    "Analytics response successful"
  );

  check(
    data.range.timezone === "Asia/Dhaka",
    "Bangladesh timezone verified"
  );

  check(
    data.daily.length === 30,
    "Default 30-day chart available"
  );

  const start = new Date(
    `${data.range.from}T00:00:00+06:00`
  );

  const end = new Date(
    new Date(
      `${data.range.to}T00:00:00+06:00`
    ).getTime() + 86400000
  );

  const count = await Order.countDocuments({
    createdAt: {
      $gte: start,
      $lt: end,
    },
  });

  check(
    data.summary.totalOrders === count,
    "Analytics order count matches database"
  );

  check(
    data.daily.reduce(
      (sum, day) => sum + day.orders,
      0
    ) === count,
    "Daily order totals reconciled"
  );

  check(
    Number.isFinite(
      data.summary.grossOrderValue
    ),
    "Valid gross order value"
  );

  check(
    Number.isFinite(
      data.summary.collectedRevenue
    ),
    "Valid collected revenue"
  );

  check(
    Number.isFinite(
      data.summary.averageOrderValue
    ),
    "Valid average order value"
  );

  check(
    !Object.hasOwn(data, "userData") &&
    !JSON.stringify(data).includes(
      '"encryptedAccessToken"'
    ) &&
    !JSON.stringify(data).includes(
      '"customer"'
    ),
    "Private customer and tracking fields excluded"
  );

  const invalidQueries = [
    ["?from=invalid", "Invalid date rejected"],
    ["?from=2026-02-30", "Impossible date rejected"],
    [
      "?from=2026-12-29&to=2026-12-01",
      "Reversed date range rejected",
    ],
    [
      "?from=2020-01-01&to=2026-12-29",
      "Excessive date range rejected",
    ],
    [
      "?landingPage=invalid",
      "Invalid landing page rejected",
    ],
  ];

  for (const [query, label] of invalidQueries) {
    const result = await fetch(
      BASE + query,
      { headers }
    );

    check(result.status === 400, label);
  }

  const filtered = await fetch(
    BASE + "?landingPage=000000000000000000000000",
    { headers }
  );

  const filteredData = await filtered.json();

  check(
    filtered.status === 200 &&
    filteredData.summary.totalOrders === 0,
    "Landing page filter verified"
  );

  console.log("\n=== ANALYTICS SUMMARY ===");

  console.table(data.summary);

  console.log("\n=== CAPI SUMMARY ===");

  console.table(data.capi);

  console.log(`\nTOTAL PASSED: ${passed}`);

  console.log(
    "=== ANALYTICS API AUDIT PASSED ==="
  );

} catch (error) {
  console.error("FAIL:", error.message);
  process.exitCode = 1;

} finally {
  await mongoose.disconnect();
}
