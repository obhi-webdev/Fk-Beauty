import dotenv from "dotenv";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";

import Admin from "../src/models/Admin.js";
import LandingPage from "../src/models/LandingPage.js";
import WorkspaceSettings from "../src/models/WorkspaceSettings.js";

import {
  connectDatabase,
} from "../src/config/database.js";

import {
  COOKIE_NAME,
  createAdminToken,
} from "../src/utils/auth.js";

import {
  workspaceSettingsSchema,
  defaultWorkspaceSettings,
} from "../src/validators/workspaceSettingsValidator.js";

dotenv.config({ quiet: true });

const BASE = "http://localhost:5173/api/admin";

const auditId = randomUUID().slice(0, 12);

const slugA = `settings-audit-a-${auditId}`;
const slugB = `settings-audit-b-${auditId}`;

let passed = 0;
let cleanupRequired = false;
let originalPages = [];

function check(condition, label) {
  if (!condition) {
    throw new Error(label);
  }

  passed++;
  console.log("PASS:", label);
}

function equal(actual, expected, label) {
  assert.deepEqual(actual, expected, label);
  check(true, label);
}

async function request(path, options = {}) {
  const response = await fetch(
    `${BASE}${path}`,
    {
      ...options,
      signal: AbortSignal.timeout(15000),
    }
  );

  const data = await response.json();

  return {
    status: response.status,
    data,
  };
}

try {

  console.log("=== SETTINGS INHERITANCE AUDIT ===");

  await connectDatabase();

  check(
    process.env.NODE_ENV === "development",
    "Development environment verified"
  );

  check(
    mongoose.connection.name === "moas_landing_studio",
    "Expected database verified"
  );

  check(
    process.env.CAPI_WORKER_ENABLED !== "true",
    "Live CAPI worker disabled"
  );

  check(
    await WorkspaceSettings.countDocuments() === 0,
    "No existing workspace configuration to overwrite"
  );

  originalPages = await LandingPage
    .find({})
    .sort({ _id: 1 })
    .lean();

  const admin = await Admin.findOne({
    role: "superadmin",
    isActive: true,
  }).select("+tokenVersion");

  check(
    Boolean(admin),
    "Active administrator available"
  );

  const headers = {
    Cookie:
      `${COOKIE_NAME}=${createAdminToken(admin)}`,

    "Content-Type": "application/json",

    Origin: new URL(
      process.env.CLIENT_URL ||
      "http://localhost:5173"
    ).origin,
  };

  async function save(configuration) {
    return request("/settings", {
      method: "PUT",
      headers,
      body: JSON.stringify(configuration),
    });
  }

  async function create(title, slug) {
    return request("/pages", {
      method: "POST",
      headers,
      body: JSON.stringify({ title, slug }),
    });
  }

  const initial = await request(
    "/settings",
    { headers }
  );

  check(
    initial.status === 200,
    "Initial settings available"
  );

  equal(
    initial.data.configuration,
    defaultWorkspaceSettings,
    "Default configuration returned"
  );

  const configA = structuredClone(
    initial.data.configuration
  );

  configA.business.name = "Settings Audit A";
  configA.business.phone = "01700000000";
  configA.business.whatsapp = "01700000000";

  configA.delivery.insideDhaka = 90;
  configA.delivery.outsideDhaka = 150;

  configA.design.primaryColor = "#2563EB";
  configA.design.template = "minimal";
  configA.design.fontFamily = "Inter";

  configA.orderForm.maxQuantity = 5;

  check(
    workspaceSettingsSchema.safeParse(configA).success,
    "Test configuration A valid"
  );

  cleanupRequired = true;

  console.log("\n=== FIRST SETTINGS SAVE ===");

  const savedA = await save(configA);

  check(
    savedA.status === 200,
    "Settings save HTTP 200"
  );

  check(
    savedA.data.success === true,
    "Settings save successful"
  );

  check(
    await WorkspaceSettings.countDocuments() === 1,
    "Exactly one settings record created"
  );

  const storedA = await WorkspaceSettings
    .findOne({ key: "global" })
    .lean();

  equal(
    storedA.configuration,
    configA,
    "Configuration persisted in MongoDB"
  );

  check(
    String(storedA.updatedBy) === String(admin._id),
    "Administrator attribution recorded"
  );

  const readA = await request(
    "/settings",
    { headers }
  );

  equal(
    readA.data.configuration,
    configA,
    "Saved settings returned by API"
  );

  console.log("\n=== FIRST LANDING PAGE ===");

  const createdA = await create(
    "Temporary Settings Audit A",
    slugA
  );

  check(
    createdA.status === 201,
    "First landing page created"
  );

  const pageA = await LandingPage
    .findOne({ slug: slugA })
    .lean();

  check(
    Boolean(pageA),
    "First landing page persisted"
  );

  equal(
    pageA.delivery,
    configA.delivery,
    "First page inherited delivery settings"
  );

  equal(
    pageA.design,
    configA.design,
    "First page inherited design settings"
  );

  equal(
    pageA.orderForm,
    configA.orderForm,
    "First page inherited order form settings"
  );

  check(
    pageA.contact.businessName ===
      configA.business.name,
    "Business name inherited"
  );

  check(
    pageA.contact.phone === configA.business.phone,
    "Business phone inherited"
  );

  check(
    pageA.contact.whatsapp ===
      configA.business.whatsapp,
    "WhatsApp number inherited"
  );

  check(
    pageA.status === "draft",
    "New landing page remains draft"
  );

  check(
    pageA.tracking.enabled === false &&
    pageA.tracking.metaPixelId === "",
    "Tracking disabled on new page"
  );

  console.log("\n=== SECOND SETTINGS SAVE ===");

  const configB = structuredClone(configA);

  configB.business.name = "Settings Audit B";

  configB.delivery.insideDhaka = 100;
  configB.delivery.outsideDhaka = 160;

  configB.design.primaryColor = "#059669";
  configB.design.template = "classic";
  configB.design.fontFamily = "Hind Siliguri";

  configB.orderForm.maxQuantity = 8;

  const savedB = await save(configB);

  check(
    savedB.status === 200,
    "Second settings save successful"
  );

  check(
    await WorkspaceSettings.countDocuments() === 1,
    "Singleton preserved after second save"
  );

  const storedB = await WorkspaceSettings
    .findOne({ key: "global" })
    .lean();

  check(
    String(storedA._id) === String(storedB._id),
    "Existing settings record updated"
  );

  equal(
    storedB.configuration,
    configB,
    "Updated configuration persisted"
  );

  console.log("\n=== SECOND LANDING PAGE ===");

  const createdB = await create(
    "Temporary Settings Audit B",
    slugB
  );

  check(
    createdB.status === 201,
    "Second landing page created"
  );

  const pageB = await LandingPage
    .findOne({ slug: slugB })
    .lean();

  check(
    Boolean(pageB),
    "Second landing page persisted"
  );

  equal(
    pageB.delivery,
    configB.delivery,
    "Second page inherited updated delivery"
  );

  equal(
    pageB.design,
    configB.design,
    "Second page inherited updated design"
  );

  equal(
    pageB.orderForm,
    configB.orderForm,
    "Second page inherited updated order form"
  );

  check(
    pageB.contact.businessName ===
      configB.business.name,
    "Updated business name inherited"
  );

  console.log("\n=== EXISTING PAGE PROTECTION ===");

  const pageAAfter = await LandingPage
    .findById(pageA._id)
    .lean();

  equal(
    pageAAfter,
    pageA,
    "First page unchanged after settings update"
  );

  const originalPagesAfter = await LandingPage
    .find({
      _id: {
        $in: originalPages.map(page => page._id),
      },
    })
    .sort({ _id: 1 })
    .lean();

  equal(
    originalPagesAfter,
    originalPages,
    "All original landing pages unchanged"
  );

  console.log("\n=== INHERITANCE COMPARISON ===");

  console.table([
    {
      page: "Test A",
      insideDhaka: pageA.delivery.insideDhaka,
      outsideDhaka: pageA.delivery.outsideDhaka,
      template: pageA.design.template,
      maxQuantity: pageA.orderForm.maxQuantity,
    },
    {
      page: "Test B",
      insideDhaka: pageB.delivery.insideDhaka,
      outsideDhaka: pageB.delivery.outsideDhaka,
      template: pageB.design.template,
      maxQuantity: pageB.orderForm.maxQuantity,
    },
  ]);

} catch (error) {

  console.error("FAIL:", error.message);
  process.exitCode = 1;

} finally {

  try {

    if (cleanupRequired) {

      console.log("\n=== TEMPORARY DATA CLEANUP ===");

      await LandingPage.deleteMany({
        slug: { $in: [slugA, slugB] },
        status: "draft",
      });

      await WorkspaceSettings.deleteOne({
        key: "global",
        "configuration.business.name": {
          $in: [
            "Settings Audit A",
            "Settings Audit B",
          ],
        },
      });

      check(
        await LandingPage.countDocuments({
          slug: { $in: [slugA, slugB] },
        }) === 0,
        "Temporary landing pages removed"
      );

      check(
        await WorkspaceSettings.countDocuments() === 0,
        "Temporary workspace settings removed"
      );

      const remaining = await LandingPage
        .find({})
        .sort({ _id: 1 })
        .lean();

      equal(
        remaining,
        originalPages,
        "Original database state restored"
      );
    }

  } catch (error) {

    console.error("CLEANUP FAILED:", error.message);
    console.error("Audit slugs:", slugA, slugB);

    process.exitCode = 1;

  } finally {

    await mongoose.disconnect();

  }
}

console.log(`\nTOTAL PASSED: ${passed}`);

if (!process.exitCode) {
  console.log(
    "=== SETTINGS INHERITANCE AUDIT PASSED ==="
  );
}
