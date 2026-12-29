import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";

import Admin from "../src/models/Admin.js";

import {
  connectDatabase,
} from "../src/config/database.js";

import {
  COOKIE_NAME,
  createAdminToken,
} from "../src/utils/auth.js";

dotenv.config({ quiet: true });

const BASE =
  "http://localhost:5173/api/admin/auth";

const auditId = randomUUID();

const initialEmail =
  `audit-${auditId}@example.com`;

const updatedEmail =
  `updated-${auditId}@example.com`;

const password =
  randomBytes(24).toString("hex");

let temporaryAdminId = null;
let originalAdmins = [];
let passed = 0;

function check(condition, label) {

  assert.ok(condition, label);

  passed++;
  console.log("PASS:", label);

}

async function request(
  path,
  method = "GET",
  token,
  body
) {

  const headers = {
    "Content-Type": "application/json",
    Origin: new URL(
      process.env.CLIENT_URL ||
      "http://localhost:5173"
    ).origin,
  };

  if (token) {

    headers.Cookie =
      `${COOKIE_NAME}=${token}`;

  }

  const response = await fetch(
    `${BASE}${path}`,
    {
      method,
      headers,
      body: body === undefined
        ? undefined
        : JSON.stringify(body),

      signal: AbortSignal.timeout(15000),
    }
  );

  return {
    status: response.status,
    data: await response.json(),
    headers: response.headers,
  };

}

try {

  console.log(
    "=== PROFILE PERSISTENCE AUDIT ==="
  );

  check(
    process.env.NODE_ENV === "development",
    "Development environment verified"
  );

  await connectDatabase();

  check(
    mongoose.connection.name ===
      "moas_landing_studio",
    "Expected database verified"
  );

  originalAdmins = await Admin.find({})
    .select("+passwordHash +tokenVersion")
    .sort({ _id: 1 })
    .lean();

  check(
    originalAdmins.length === 1,
    "Single administrator architecture verified"
  );

  const temporaryAdmin = await Admin.create({

    name: "Temporary Profile Audit",

    email: initialEmail,

    passwordHash:
      await bcrypt.hash(password, 12),

    role: "superadmin",

    isActive: true,

    tokenVersion: 0,

  });

  temporaryAdminId = temporaryAdmin._id;

  check(
    Boolean(temporaryAdminId),
    "Isolated test account created"
  );

  const originalToken =
    createAdminToken(temporaryAdmin);

  const initialSession = await request(
    "/me",
    "GET",
    originalToken
  );

  check(
    initialSession.status === 200,
    "Temporary administrator authenticated"
  );

  console.log("\n=== NAME UPDATE TEST ===");

  const nameUpdate = await request(
    "/profile",
    "PATCH",
    originalToken,
    {
      name: "Updated Profile Audit",
      email: initialEmail,
      currentPassword: password,
    }
  );

  check(
    nameUpdate.status === 200,
    `Name update successful (HTTP ${nameUpdate.status})`
  );

  check(
    nameUpdate.data.admin.name ===
      "Updated Profile Audit",
    "Updated name returned by API"
  );

  const afterName = await Admin.findById(
    temporaryAdminId
  ).select("+tokenVersion +passwordHash");

  check(
    afterName.name === "Updated Profile Audit",
    "Updated name persisted in MongoDB"
  );

  check(
    afterName.tokenVersion === 0,
    "Name update preserves session version"
  );

  check(
    (await request(
      "/me",
      "GET",
      originalToken
    )).status === 200,
    "Existing session remains valid after name update"
  );

  console.log("\n=== EMAIL UPDATE TEST ===");

  const emailUpdate = await request(
    "/profile",
    "PATCH",
    originalToken,
    {
      name: afterName.name,
      email: updatedEmail.toUpperCase(),
      currentPassword: password,
    }
  );

  check(
    emailUpdate.status === 200,
    `Email update successful (HTTP ${emailUpdate.status})`
  );

  check(
    emailUpdate.data.admin.email === updatedEmail,
    "Email normalized to lowercase"
  );

  const afterEmail = await Admin.findById(
    temporaryAdminId
  ).select("+tokenVersion +passwordHash");

  check(
    afterEmail.email === updatedEmail,
    "Updated email persisted in MongoDB"
  );

  check(
    afterEmail.tokenVersion === 1,
    "Session version incremented"
  );

  check(
    afterEmail.passwordHash ===
      afterName.passwordHash,
    "Password hash unchanged"
  );

  check(
    afterEmail.role === "superadmin",
    "Administrator privileges unchanged"
  );

  console.log("\n=== SESSION ROTATION TEST ===");

  const cookie =
    emailUpdate.headers.get("set-cookie") || "";

  check(
    cookie.includes(`${COOKIE_NAME}=`),
    "Replacement authentication cookie issued"
  );

  check(
    /HttpOnly/i.test(cookie),
    "Authentication cookie is HttpOnly"
  );

  check(
    /SameSite=Strict/i.test(cookie),
    "Strict SameSite cookie protection"
  );

  const match = cookie.match(
    new RegExp(`${COOKIE_NAME}=([^;]+)`)
  );

  check(
    Boolean(match),
    "Replacement session token available"
  );

  const replacementToken =
    decodeURIComponent(match[1]);

  check(
    replacementToken !== originalToken,
    "Replacement token differs from old token"
  );

  check(
    (await request(
      "/me",
      "GET",
      originalToken
    )).status === 401,
    "Old session revoked after email change"
  );

  const replacementSession = await request(
    "/me",
    "GET",
    replacementToken
  );

  check(
    replacementSession.status === 200,
    "Replacement session authenticated"
  );

  check(
    replacementSession.data.admin.email ===
      updatedEmail,
    "Replacement session returns updated email"
  );

  check(
    !JSON.stringify(emailUpdate.data)
      .includes(afterEmail.passwordHash),
    "Password hash not exposed"
  );

  check(
    !Object.hasOwn(
      emailUpdate.data.admin,
      "tokenVersion"
    ),
    "Internal session version not exposed"
  );

  console.log("\n=== ORIGINAL ACCOUNT PROTECTION ===");

  const unchangedAdmins = await Admin.find({
    _id: {
      $in: originalAdmins.map(admin => admin._id),
    },
  })
    .select("+passwordHash +tokenVersion")
    .sort({ _id: 1 })
    .lean();

  check(
    JSON.stringify(unchangedAdmins) ===
      JSON.stringify(originalAdmins),
    "Original administrator account unchanged"
  );

} catch (error) {

  console.error("FAIL:", error.message);
  process.exitCode = 1;

} finally {

  try {

    if (temporaryAdminId) {

      console.log("\n=== AUDIT CLEANUP ===");

      await Admin.deleteOne({
        _id: temporaryAdminId,
        email: {
          $in: [initialEmail, updatedEmail],
        },
      });

      check(
        await Admin.countDocuments({
          _id: temporaryAdminId,
        }) === 0,
        "Temporary administrator removed"
      );

      check(
        await Admin.countDocuments() ===
          originalAdmins.length,
        "Original administrator count restored"
      );

      const restored = await Admin.find({})
        .select("+passwordHash +tokenVersion")
        .sort({ _id: 1 })
        .lean();

      check(
        JSON.stringify(restored) ===
          JSON.stringify(originalAdmins),
        "Original administrator database restored"
      );

    }

  } catch (error) {

    console.error(
      "CLEANUP FAILED:",
      error.message
    );

    console.error(
      "Temporary account ID:",
      temporaryAdminId?.toString()
    );

    process.exitCode = 1;

  } finally {

    await mongoose.disconnect();

  }

}

console.log(`\nTOTAL PASSED: ${passed}`);

if (!process.exitCode) {

  console.log(
    "=== PROFILE PERSISTENCE AUDIT PASSED ==="
  );

}
