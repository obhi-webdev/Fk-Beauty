import dotenv from "dotenv";
import mongoose from "mongoose";

import Admin from "../src/models/Admin.js";
import LandingPage from "../src/models/LandingPage.js";
import Order from "../src/models/Order.js";
import Media from "../src/models/Media.js";

import {
  connectDatabase,
} from "../src/config/database.js";

import {
  createAdminToken,
  COOKIE_NAME,
} from "../src/utils/auth.js";

dotenv.config({ quiet: true });

const BASE =
  "http://localhost:5173/api/admin/overview";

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
    "Unauthenticated overview blocked"
  );

  const admin = await Admin.findOne({
    role: "superadmin",
    isActive: true,
  }).select("+tokenVersion");

  check(Boolean(admin), "Active admin available");

  const response = await fetch(BASE, {
    headers: {
      Cookie:
        `${COOKIE_NAME}=${createAdminToken(admin)}`,
    },
  });

  check(
    response.status === 200,
    "Authenticated overview HTTP 200"
  );

  const data = await response.json();

  check(
    data.success === true,
    "Overview response successful"
  );

  check(
    data.pages.total ===
      await LandingPage.countDocuments(),
    "Landing page count reconciled"
  );

  for (const status of [
    "draft",
    "published",
    "archived",
  ]) {
    check(
      data.pages[status] ===
        await LandingPage.countDocuments({ status }),
      `${status} page count reconciled`
    );
  }

  check(
    data.orders.totalOrders ===
      await Order.countDocuments(),
    "Total order count reconciled"
  );

  check(
    data.orders.pendingOrders ===
      await Order.countDocuments({
        status: "pending",
      }),
    "Pending order count reconciled"
  );

  check(
    data.orders.deliveredOrders ===
      await Order.countDocuments({
        status: "delivered",
      }),
    "Delivered order count reconciled"
  );

  check(
    data.mediaCount ===
      await Media.countDocuments(),
    "Media count reconciled"
  );

  const gross = await Order.aggregate([
    {
      $group: {
        _id: null,
        total: { $sum: "$total" },
      },
    },
  ]);

  const paid = await Order.aggregate([
    { $match: { paymentStatus: "paid" } },
    {
      $group: {
        _id: null,
        total: { $sum: "$total" },
      },
    },
  ]);

  const round = value =>
    Math.round((value || 0) * 100) / 100;

  check(
    data.orders.grossOrderValue ===
      round(gross[0]?.total),
    "Gross order value reconciled"
  );

  check(
    data.orders.paidOrderValue ===
      round(paid[0]?.total),
    "Paid order value reconciled"
  );

  const recent = await Order.find({})
    .select("_id")
    .sort({ createdAt: -1, _id: -1 })
    .limit(5)
    .lean();

  check(
    JSON.stringify(
      data.recentOrders.map(row => String(row._id))
    ) === JSON.stringify(
      recent.map(row => String(row._id))
    ),
    "Latest five orders verified"
  );

  check(
    data.recentOrders.every(
      row => !Object.hasOwn(row, "customer")
        && !Object.hasOwn(row, "requestHash")
        && !Object.hasOwn(row, "idempotencyKey")
    ),
    "Private customer fields excluded"
  );

  check(
    response.headers.get("cache-control")
      ?.includes("no-store"),
    "Private response caching disabled"
  );

  console.log("\n=== LIVE PAGE METRICS ===");
  console.table(data.pages);

  console.log("\n=== LIVE ORDER METRICS ===");
  console.table(data.orders);

  console.log("Media files:", data.mediaCount);

  console.log(`\nTOTAL PASSED: ${passed}`);

  console.log(
    "=== LIVE OVERVIEW API AUDIT PASSED ==="
  );

} catch (error) {
  console.error("FAIL:", error.message);
  process.exitCode = 1;

} finally {
  await mongoose.disconnect();
}
