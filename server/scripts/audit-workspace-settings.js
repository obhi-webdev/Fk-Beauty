import dotenv from "dotenv";
import mongoose from "mongoose";

import Admin from "../src/models/Admin.js";
import LandingPage from "../src/models/LandingPage.js";
import WorkspaceSettings from "../src/models/WorkspaceSettings.js";

import {
  connectDatabase,
} from "../src/config/database.js";

import {
  createAdminToken,
  COOKIE_NAME,
} from "../src/utils/auth.js";

import {
  workspaceSettingsSchema,
  defaultWorkspaceSettings,
} from "../src/validators/workspaceSettingsValidator.js";

import {
  getLandingPageDefaults,
} from "../src/services/workspaceSettings.js";

dotenv.config({ quiet: true });

const BASE =
  "http://localhost:5173/api/admin/settings";

let passed = 0;

function check(condition, label) {
  if (!condition) throw new Error(label);

  passed++;
  console.log("PASS:", label);
}

try {

  console.log("=== WORKSPACE SETTINGS AUDIT ===");

  await connectDatabase();

  check(
    process.env.NODE_ENV === "development",
    "Development environment verified"
  );

  const before = await WorkspaceSettings
    .findOne({ key: "global" })
    .lean();

  const pageCount =
    await LandingPage.countDocuments();

  check(
    workspaceSettingsSchema.safeParse(
      defaultWorkspaceSettings
    ).success,
    "Default configuration valid"
  );

  const indexes =
    await WorkspaceSettings.collection.indexes();

  check(
    indexes.some(index =>
      index.key?.key === 1 &&
      index.unique === true
    ),
    "Unique singleton index verified"
  );

  const unauthorized = await fetch(BASE);

  check(
    unauthorized.status === 401,
    "Unauthenticated settings read blocked"
  );

  const admin = await Admin.findOne({
    role: "superadmin",
    isActive: true,
  }).select("+tokenVersion");

  check(Boolean(admin), "Active admin available");

  const headers = {
    Cookie:
      `${COOKIE_NAME}=${createAdminToken(admin)}`,

    "Content-Type": "application/json",

    Origin: new URL(
      process.env.CLIENT_URL ||
      "http://localhost:5173"
    ).origin,
  };

  const response = await fetch(BASE, { headers });

  check(
    response.status === 200,
    "Authenticated settings HTTP 200"
  );

  const data = await response.json();

  check(
    data.success === true,
    "Settings response successful"
  );

  check(
    workspaceSettingsSchema.safeParse(
      data.configuration
    ).success,
    "Returned configuration valid"
  );

  check(
    response.headers.get("cache-control")
      ?.includes("no-store"),
    "Private settings caching disabled"
  );

  const config = data.configuration;

  async function update(payload, origin) {
    return fetch(BASE, {
      method: "PUT",

      headers: {
        ...headers,
        Origin: origin || headers.Origin,
      },

      body: JSON.stringify(payload),
    });
  }

  const unauthorizedWrite = await fetch(BASE, {
    method: "PUT",

    headers: {
      "Content-Type": "application/json",
      Origin: headers.Origin,
    },

    body: JSON.stringify(config),
  });

  check(
    unauthorizedWrite.status === 401,
    "Unauthenticated settings write blocked"
  );

  const untrusted = await update(
    config,
    "https://untrusted.example"
  );

  check(
    untrusted.status === 403,
    "Untrusted origin rejected"
  );

  const invalidCases = [

    [
      "Negative delivery charge rejected",
      value => {
        value.delivery.insideDhaka = -100;
      },
    ],

    [
      "Excessive delivery charge rejected",
      value => {
        value.delivery.outsideDhaka = 10001;
      },
    ],

    [
      "Invalid decimal precision rejected",
      value => {
        value.delivery.insideDhaka = 80.123;
      },
    ],

    [
      "Invalid color rejected",
      value => {
        value.design.primaryColor = "invalid";
      },
    ],

    [
      "Invalid template rejected",
      value => {
        value.design.template = "unknown";
      },
    ],

    [
      "Invalid quantity limit rejected",
      value => {
        value.orderForm.maxQuantity = 101;
      },
    ],

    [
      "Unsupported payment method rejected",
      value => {
        value.orderForm.paymentMethod = "card";
      },
    ],

    [
      "Unsafe logo URL rejected",
      value => {
        value.business.logoUrl = "javascript:alert(1)";
      },
    ],

    [
      "Invalid business email rejected",
      value => {
        value.business.email = "invalid-email";
      },
    ],

    [
      "Unknown privileged field rejected",
      value => {
        value.role = "superadmin";
      },
    ],

  ];

  for (const [label, mutate] of invalidCases) {

    const invalid = structuredClone(config);

    mutate(invalid);

    const result = await update(invalid);

    check(result.status === 400, label);
  }

  const defaults = await getLandingPageDefaults();

  check(
    JSON.stringify(defaults.delivery) ===
      JSON.stringify(config.delivery),
    "Default delivery mapping verified"
  );

  check(
    JSON.stringify(defaults.design) ===
      JSON.stringify(config.design),
    "Default design mapping verified"
  );

  check(
    JSON.stringify(defaults.orderForm) ===
      JSON.stringify(config.orderForm),
    "Default order form mapping verified"
  );

  check(
    defaults.contact.businessName ===
      config.business.name,
    "Default business contact mapping verified"
  );

  const after = await WorkspaceSettings
    .findOne({ key: "global" })
    .lean();

  check(
    JSON.stringify(before) === JSON.stringify(after),
    "Settings unchanged during security audit"
  );

  check(
    await LandingPage.countDocuments() === pageCount,
    "Landing page count unchanged"
  );

  console.log("\n=== DEFAULT DELIVERY ===");

  console.table(config.delivery);

  console.log("\n=== DEFAULT DESIGN ===");

  console.table(config.design);

  console.log("\n=== DATABASE SUMMARY ===");

  console.table({
    workspaceSettings:
      await WorkspaceSettings.countDocuments(),

    landingPages:
      await LandingPage.countDocuments(),
  });

  console.log(`\nTOTAL PASSED: ${passed}`);

  console.log(
    "=== WORKSPACE SETTINGS AUDIT PASSED ==="
  );

} catch (error) {
  console.error("FAIL:", error.message);
  process.exitCode = 1;

} finally {
  await mongoose.disconnect();
}
