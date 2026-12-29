import dotenv from "dotenv";
import mongoose from "mongoose";
import assert from "node:assert/strict";

import Admin from "../src/models/Admin.js";

import {
  connectDatabase,
} from "../src/config/database.js";

import {
  COOKIE_NAME,
  createAdminToken,
} from "../src/utils/auth.js";

dotenv.config({ quiet: true });

let passed = 0;

function check(condition, label) {

  assert.ok(condition, label);

  passed++;
  console.log("PASS:", label);

}

try {

  console.log("=== ADMIN PROFILE SECURITY AUDIT ===");

  await connectDatabase();

  check(
    process.env.NODE_ENV === "development",
    "Development environment verified"
  );

  check(
    mongoose.connection.name === "moas_landing_studio",
    "Expected database verified"
  );

  const admin = await Admin.findOne({
    role: "superadmin",
    isActive: true,
  }).select("+passwordHash +tokenVersion").lean();

  check(
    Boolean(admin),
    "Active administrator available"
  );

  const original = JSON.stringify(admin);

  const origin = new URL(
    process.env.CLIENT_URL ||
    "http://localhost:5173"
  ).origin;

  const token = createAdminToken(admin);

  const url =
    "http://localhost:5173/api/admin/auth/profile";

  const validBody = {
    name: admin.name,
    email: admin.email,
    currentPassword: "audit-invalid-password-2026",
  };

  async function request(
    body,
    authenticated = true,
    requestOrigin = origin
  ) {

    const headers = {
      "Content-Type": "application/json",
      Origin: requestOrigin,
    };

    if (authenticated) {

      headers.Cookie =
        `${COOKIE_NAME}=${token}`;

    }

    const response = await fetch(url, {
      method: "PATCH",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });

    return {
      status: response.status,
      data: await response.json(),
      headers: response.headers,
    };

  }

  const unauthorized = await request(
    validBody,
    false
  );

  check(
    unauthorized.status === 401,
    "Unauthenticated profile update blocked"
  );

  const untrusted = await request(
    validBody,
    true,
    "https://untrusted.example.com"
  );

  check(
    untrusted.status === 403,
    "Untrusted request origin blocked"
  );

  const invalidName = await request({
    ...validBody,
    name: "",
  });

  check(
    invalidName.status === 400,
    "Empty administrator name rejected"
  );

  const invalidEmail = await request({
    ...validBody,
    email: "invalid-email",
  });

  check(
    invalidEmail.status === 400,
    "Invalid email rejected"
  );

  const privileged = await request({
    ...validBody,
    role: "superadmin",
    tokenVersion: 999,
  });

  check(
    privileged.status === 400,
    "Privileged field modification blocked"
  );

  const missingPassword = await request({
    name: admin.name,
    email: admin.email,
  });

  check(
    missingPassword.status === 400,
    "Current password required"
  );

  const wrongPassword = await request(validBody);

  check(
    wrongPassword.status === 403,
    "Incorrect current password rejected"
  );

  check(
    wrongPassword.headers.get("cache-control")
      ?.includes("no-store"),
    "Private profile response caching disabled"
  );

  check(
    !JSON.stringify(wrongPassword.data)
      .includes(admin.passwordHash),
    "Password hash not exposed"
  );

  const after = await Admin.findById(admin._id)
    .select("+passwordHash +tokenVersion")
    .lean();

  check(
    JSON.stringify(after) === original,
    "Original administrator account unchanged"
  );

  console.log(`\nTOTAL PASSED: ${passed}`);

  console.log(
    "=== ADMIN PROFILE SECURITY AUDIT PASSED ==="
  );

} catch (error) {

  console.error("FAIL:", error.message);

  process.exitCode = 1;

} finally {

  await mongoose.disconnect();

}
