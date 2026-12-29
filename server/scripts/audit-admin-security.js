import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import assert from "node:assert/strict";

import {
  randomUUID,
  randomBytes,
} from "node:crypto";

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

const email =
  `security-audit-${randomUUID()}@example.com`;

const oldPassword =
  randomBytes(24).toString("hex");

const newPassword =
  randomBytes(24).toString("hex");

let temporaryId = null;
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
  body,
  trusted = true
) {

  const headers = {
    "Content-Type": "application/json",
    Origin: trusted
      ? new URL(
          process.env.CLIENT_URL ||
          "http://localhost:5173"
        ).origin
      : "https://untrusted.example.com",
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

function extractToken(response) {

  const cookie =
    response.headers.get("set-cookie") || "";

  const match = cookie.match(
    new RegExp(`${COOKIE_NAME}=([^;]+)`)
  );

  return match
    ? decodeURIComponent(match[1])
    : null;

}

async function snapshotAdmins() {

  return Admin.find({})
    .select("+passwordHash +tokenVersion")
    .sort({ _id: 1 })
    .lean();

}

try {

  console.log(
    "=== ADMIN SECURITY INTEGRATION AUDIT ==="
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

  originalAdmins = await snapshotAdmins();

  check(
    originalAdmins.length === 1,
    "Single administrator architecture verified"
  );

  const temporary = await Admin.create({
    name: "Temporary Security Audit",
    email,
    passwordHash:
      await bcrypt.hash(oldPassword, 12),
    role: "superadmin",
    isActive: true,
    tokenVersion: 0,
  });

  temporaryId = temporary._id;

  const token = createAdminToken(temporary);

  check(
    Boolean(temporaryId),
    "Temporary test account created"
  );

  const payload = {
    currentPassword: oldPassword,
    newPassword,
  };

  console.log("\n=== ENDPOINT PROTECTION ===");

  check(
    (await request(
      "/password",
      "PATCH",
      null,
      payload
    )).status === 401,
    "Unauthenticated password change blocked"
  );

  check(
    (await request(
      "/password",
      "PATCH",
      token,
      payload,
      false
    )).status === 403,
    "Untrusted password request blocked"
  );

  check(
    (await request(
      "/password",
      "PATCH",
      token,
      {
        ...payload,
        newPassword: "short",
      }
    )).status === 400,
    "Short password rejected"
  );

  check(
    (await request(
      "/password",
      "PATCH",
      token,
      {
        ...payload,
        currentPassword: "incorrect-password",
      }
    )).status === 403,
    "Incorrect current password rejected"
  );

  check(
    (await request(
      "/password",
      "PATCH",
      token,
      {
        ...payload,
        newPassword: oldPassword,
      }
    )).status === 400,
    "Existing password reuse rejected"
  );

  check(
    (await request(
      "/password",
      "PATCH",
      token,
      {
        ...payload,
        newPassword: "a".repeat(73),
      }
    )).status === 400,
    "Oversized bcrypt password rejected"
  );

  console.log("\n=== PASSWORD CHANGE ===");

  const changed = await request(
    "/password",
    "PATCH",
    token,
    payload
  );

  check(
    changed.status === 200,
    `Password change successful (HTTP ${changed.status})`
  );

  const updated = await Admin.findById(
    temporaryId
  ).select("+passwordHash +tokenVersion");

  check(
    updated.passwordHash !==
      temporary.passwordHash,
    "Password hash changed"
  );

  check(
    await bcrypt.compare(
      newPassword,
      updated.passwordHash
    ),
    "New password hash verified"
  );

  check(
    !(await bcrypt.compare(
      oldPassword,
      updated.passwordHash
    )),
    "Old password hash invalidated"
  );

  check(
    bcrypt.getRounds(updated.passwordHash) === 12,
    "bcrypt hashing cost verified"
  );

  check(
    updated.tokenVersion === 1,
    "Session version incremented"
  );

  check(
    updated.email === email &&
    updated.role === "superadmin",
    "Account identity and privileges preserved"
  );

  check(
    !JSON.stringify(changed.data)
      .includes(updated.passwordHash),
    "Password hash not exposed"
  );

  const replacementToken =
    extractToken(changed);

  check(
    Boolean(replacementToken),
    "Replacement authentication cookie issued"
  );

  check(
    /HttpOnly/i.test(
      changed.headers.get("set-cookie") || ""
    ),
    "HttpOnly cookie protection verified"
  );

  check(
    (await request(
      "/me",
      "GET",
      token
    )).status === 401,
    "Previous session revoked"
  );

  check(
    (await request(
      "/me",
      "GET",
      replacementToken
    )).status === 200,
    "Replacement session authenticated"
  );

  console.log("\n=== LOGIN VERIFICATION ===");

  check(
    (await request(
      "/login",
      "POST",
      null,
      {
        email,
        password: oldPassword,
      }
    )).status === 401,
    "Old password login rejected"
  );

  const newLogin = await request(
    "/login",
    "POST",
    null,
    {
      email,
      password: newPassword,
    }
  );

  check(
    newLogin.status === 200,
    "New password login successful"
  );

  const loginToken = extractToken(newLogin);

  check(
    Boolean(loginToken),
    "New login token issued"
  );

  console.log("\n=== SESSION REVOCATION ===");

  check(
    (await request(
      "/revoke-sessions",
      "POST",
      null,
      {
        currentPassword: newPassword,
      }
    )).status === 401,
    "Unauthenticated session revocation blocked"
  );

  const revoked = await request(
    "/revoke-sessions",
    "POST",
    loginToken,
    {
      currentPassword: newPassword,
    }
  );

  check(
    revoked.status === 200,
    "All sessions revoked successfully"
  );

  check(
    (await request(
      "/me",
      "GET",
      loginToken
    )).status === 401,
    "Latest login session revoked"
  );

  check(
    (await request(
      "/me",
      "GET",
      replacementToken
    )).status === 401,
    "Password replacement session revoked"
  );

  const finalAccount = await Admin.findById(
    temporaryId
  ).select("+tokenVersion");

  check(
    finalAccount.tokenVersion === 2,
    "Final session version verified"
  );

  const existing = await Admin.find({
    _id: {
      $in: originalAdmins.map(admin => admin._id),
    },
  })
    .select("+passwordHash +tokenVersion")
    .sort({ _id: 1 })
    .lean();

  check(
    JSON.stringify(existing) ===
      JSON.stringify(originalAdmins),
    "Original administrator unchanged"
  );

} catch (error) {

  console.error("FAIL:", error.message);

  process.exitCode = 1;

} finally {

  try {

    if (temporaryId) {

      console.log("\n=== AUDIT CLEANUP ===");

      await Admin.deleteOne({
        _id: temporaryId,
        email,
      });

      check(
        await Admin.countDocuments({
          _id: temporaryId,
        }) === 0,
        "Temporary security account removed"
      );

      check(
        JSON.stringify(
          await snapshotAdmins()
        ) === JSON.stringify(originalAdmins),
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
      temporaryId?.toString()
    );

    process.exitCode = 1;

  } finally {

    await mongoose.disconnect();

  }

}

console.log(`\nTOTAL PASSED: ${passed}`);

if (!process.exitCode) {

  console.log(
    "=== ADMIN SECURITY AUDIT PASSED ==="
  );

}
