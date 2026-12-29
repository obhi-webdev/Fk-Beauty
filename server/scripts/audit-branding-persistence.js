import dotenv from "dotenv";
import mongoose from "mongoose";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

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

dotenv.config({ quiet: true });

const BASE = "http://localhost:5173/api/admin";
const auditId = randomUUID().slice(0, 12);
const slug = `branding-audit-${auditId}`;
const auditName = `Branding Audit ${auditId}`;

const logoA = "https://example.com/audit-logo-a.png";
const logoB = "https://example.com/audit-logo-b.png";

let passed = 0;
let cleanup = false;
let originalPages = [];

function check(condition, label) {
  assert.ok(condition, label);
  passed++;
  console.log("PASS:", label);
}

function equal(actual, expected, label) {
  assert.deepEqual(actual, expected, label);
  check(true, label);
}

try {

  console.log("=== BRANDING PERSISTENCE AUDIT ===");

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
    await WorkspaceSettings.countDocuments() === 0,
    "No existing settings will be overwritten"
  );

  originalPages = await LandingPage
    .find({})
    .sort({ _id: 1 })
    .lean();

  const admin = await Admin.findOne({
    role: "superadmin",
    isActive: true,
  }).select("+tokenVersion");

  check(Boolean(admin), "Active administrator available");

  const headers = {
    Cookie:
      `${COOKIE_NAME}=${createAdminToken(admin)}`,

    "Content-Type": "application/json",

    Origin: new URL(
      process.env.CLIENT_URL ||
      "http://localhost:5173"
    ).origin,
  };

  async function request(path, method = "GET", body) {

    const response = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body === undefined
        ? undefined
        : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });

    return {
      status: response.status,
      data: await response.json(),
    };
  }

  const initial = await request("/settings");

  check(
    initial.status === 200,
    "Workspace settings loaded"
  );

  const config = structuredClone(
    initial.data.configuration
  );

  config.business.name = auditName;
  config.business.logoUrl = logoA;

  cleanup = true;

  console.log("\n=== GLOBAL LOGO SAVE ===");

  const saved = await request(
    "/settings",
    "PUT",
    config
  );

  check(
    saved.status === 200,
    "Global logo saved"
  );

  const stored = await WorkspaceSettings
    .findOne({ key: "global" })
    .lean();

  equal(
    stored.configuration.business.logoUrl,
    logoA,
    "Global logo persisted in MongoDB"
  );

  const loaded = await request("/settings");

  equal(
    loaded.data.configuration.business.logoUrl,
    logoA,
    "Saved logo returned by API"
  );

  console.log("\n=== LANDING PAGE LOGO INHERITANCE ===");

  const created = await request(
    "/pages",
    "POST",
    {
      title: auditName,
      slug,
    }
  );

  check(
    created.status === 201,
    "Temporary landing page created"
  );

  const page = await LandingPage
    .findOne({ slug })
    .lean();

  check(Boolean(page), "Landing page persisted");

  equal(
    page.contact.logoUrl,
    logoA,
    "Global logo inherited by new page"
  );

  equal(
    page.contact.businessName,
    auditName,
    "Business name inherited"
  );

  equal(
    page.status,
    "draft",
    "Temporary page remains unpublished"
  );

  const path = `/pages/${page._id}`;

  console.log("\n=== INDIVIDUAL LOGO OVERRIDE ===");

  const changed = await request(
    path,
    "PATCH",
    {
      contact: {
        logoUrl: logoB,
      },
    }
  );

  check(
    changed.status === 200,
    "Individual logo updated"
  );

  const updatedPage = await LandingPage
    .findById(page._id)
    .lean();

  equal(
    updatedPage.contact.logoUrl,
    logoB,
    "Individual logo persisted"
  );

  equal(
    updatedPage.contact.businessName,
    auditName,
    "Other contact fields preserved"
  );

  const unchanged = await request("/settings");

  equal(
    unchanged.data.configuration.business.logoUrl,
    logoA,
    "Global logo unaffected by page override"
  );

  console.log("\n=== INVALID LOGO PROTECTION ===");

  const invalid = await request(
    path,
    "PATCH",
    {
      contact: {
        logoUrl: "javascript:alert(1)",
      },
    }
  );

  check(
    invalid.status === 400,
    "Unsafe logo rejected by API"
  );

  equal(
    (await LandingPage.findById(page._id).lean())
      .contact.logoUrl,
    logoB,
    "Invalid update did not modify saved logo"
  );

  console.log("\n=== INDIVIDUAL LOGO REMOVAL ===");

  const removed = await request(
    path,
    "PATCH",
    {
      contact: {
        logoUrl: "",
      },
    }
  );

  check(
    removed.status === 200,
    "Individual logo removal successful"
  );

  equal(
    (await LandingPage.findById(page._id).lean())
      .contact.logoUrl,
    "",
    "Individual logo reference removed"
  );

  console.log("\n=== GLOBAL LOGO REMOVAL ===");

  config.business.logoUrl = "";

  const removedGlobal = await request(
    "/settings",
    "PUT",
    config
  );

  check(
    removedGlobal.status === 200,
    "Global logo removal successful"
  );

  equal(
    (await request("/settings"))
      .data.configuration.business.logoUrl,
    "",
    "Global logo removal persisted"
  );

  const existingPages = await LandingPage.find({
    _id: {
      $in: originalPages.map(page => page._id),
    },
  }).sort({ _id: 1 }).lean();

  equal(
    existingPages,
    originalPages,
    "All original landing pages unchanged"
  );

} catch (error) {

  console.error("FAIL:", error.message);
  process.exitCode = 1;

} finally {

  try {

    if (cleanup) {

      console.log("\n=== AUDIT DATA CLEANUP ===");

      await LandingPage.deleteOne({
        slug,
        title: auditName,
        status: "draft",
      });

      await WorkspaceSettings.deleteOne({
        key: "global",
        "configuration.business.name": auditName,
      });

      check(
        await LandingPage.countDocuments({ slug }) === 0,
        "Temporary landing page removed"
      );

      check(
        await WorkspaceSettings.countDocuments() === 0,
        "Temporary workspace settings removed"
      );

      equal(
        await LandingPage.find({})
          .sort({ _id: 1 })
          .lean(),
        originalPages,
        "Original database state restored"
      );
    }

  } catch (error) {

    console.error("CLEANUP FAILED:", error.message);
    console.error("Audit slug:", slug);
    console.error("Audit name:", auditName);

    process.exitCode = 1;

  } finally {

    await mongoose.disconnect();

  }
}

console.log(`\nTOTAL PASSED: ${passed}`);

if (!process.exitCode) {
  console.log("=== BRANDING PERSISTENCE AUDIT PASSED ===");
}
