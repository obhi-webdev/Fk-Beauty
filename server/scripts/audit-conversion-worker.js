import dotenv from "dotenv";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

import Admin from "../src/models/Admin.js";
import LandingPage from "../src/models/LandingPage.js";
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

import {
  processNextConversion,
} from "../src/services/conversionWorker.js";

dotenv.config({ quiet: true });

const slug =
  `worker-audit-${randomUUID().slice(0, 12)}`;

const pixelId = "123456789012345";

let pageId;
let config;
let passed = 0;

function check(condition, label) {
  if (!condition) throw new Error(label);

  passed++;
  console.log("PASS:", label);
}

async function createJob(overrides = {}) {
  return ConversionEvent.create({
    landingPage: pageId,
    pixelId,

    eventName: "Purchase",
    eventId: `worker-test-${randomUUID()}`,

    eventTime: new Date(),
    consentAt: new Date(),

    configRevision: config.updatedAt,
    testMode: true,

    status: "pending",
    attempts: 0,
    nextRetryAt: new Date(),

    value: 1500,
    currency: "BDT",

    eventSourceUrl:
      `https://example.com/${slug}`,

    userData: {
      ph: [sha256("8801700000000")],
    },

    customData: {
      value: 1500,
      currency: "BDT",
    },

    ...overrides,
  });
}

async function readJob(job) {
  return ConversionEvent.findById(job._id)
    .select("+userData")
    .lean();
}

async function successDelivery() {
  return {
    success: true,
    eventsReceived: 1,
  };
}

try {
  console.log("=== CAPI WORKER AUDIT ===");

  await connectDatabase();

  check(
    process.env.NODE_ENV === "development",
    "Development environment verified"
  );

  check(
    process.env.CAPI_WORKER_ENABLED !== "true",
    "Live worker disabled"
  );

  check(
    await ConversionEvent.countDocuments() === 0,
    "Empty conversion queue verified"
  );

  const admin = await Admin.findOne({
    role: "superadmin",
    isActive: true,
  });

  check(Boolean(admin), "Active admin available");

  const page = await LandingPage.create({
    title: "Temporary Worker Audit",
    slug,
    status: "published",

    product: {
      name: "Worker Audit Product",
      headline: "Temporary Audit Product",
      salePrice: 1500,

      media: [
        {
          type: "image",
          url: "https://example.com/audit.jpg",
        },
      ],
    },

    tracking: {
      enabled: true,
      metaPixelId: pixelId,
    },

    createdBy: admin._id,
    publishedAt: new Date(),
  });

  pageId = page._id;

  config = await TrackingConfig.create({
    landingPage: pageId,
    pixelId,
    capiEnabled: true,

    encryptedAccessToken:
      encryptTrackingToken(
        "MOAS-WORKER-DUMMY-TOKEN"
      ),

    testMode: true,
    testEventCode: "WORKERAUDIT",

    events: {
      pageView: true,
      viewContent: true,
      initiateCheckout: true,
      purchase: true,
    },

    updatedBy: admin._id,
  });

  check(true, "Temporary test configuration created");

  // TEST 01: Successful delivery.

  console.log("\n=== SUCCESSFUL DELIVERY ===");

  const successful = await createJob();

  let received;

  await processNextConversion({
    deliver: async ({ event, config }) => {
      received = { event, config };

      return {
        success: true,
        eventsReceived: 1,
      };
    },
  });

  let job = await readJob(successful);

  check(job.status === "sent", "Event marked sent");

  check(job.attempts === 1, "Attempt recorded");

  check(Boolean(job.sentAt), "Sent timestamp saved");

  check(
    received.event.event_id === successful.eventId,
    "Original event ID preserved"
  );

  check(
    received.event.custom_data.value === 1500,
    "Correct purchase value delivered"
  );

  check(
    received.config.testMode === true,
    "Test mode preserved during delivery"
  );

  check(
    job.userData === null,
    "Matching data cleared after delivery"
  );

  check(
    !job.lockId && !job.lockedUntil,
    "Processing lock released"
  );

  // TEST 02: Temporary failure and retry.

  console.log("\n=== AUTOMATIC RETRY ===");

  const retry = await createJob();

  await processNextConversion({
    deliver: async () => ({
      success: false,
      retryable: true,
    }),
  });

  job = await readJob(retry);

  check(
    job.status === "pending",
    "Temporary failure returned to queue"
  );

  check(
    job.attempts === 1,
    "Failed attempt recorded"
  );

  check(
    new Date(job.nextRetryAt).getTime() > Date.now(),
    "Future retry scheduled"
  );

  check(
    Boolean(job.userData),
    "Matching data retained for retry"
  );

  const premature = await processNextConversion({
    deliver: async () => {
      throw new Error("Retry executed too early");
    },
  });

  check(
    premature === false,
    "Premature retry prevented"
  );

  await ConversionEvent.updateOne(
    { _id: retry._id },
    {
      $set: {
        nextRetryAt: new Date(Date.now() - 1000),
      },
    }
  );

  await processNextConversion({
    deliver: successDelivery,
  });

  job = await readJob(retry);

  check(
    job.status === "sent",
    "Retry delivery successful"
  );

  check(
    job.attempts === 2,
    "Retry attempt counted correctly"
  );

  // TEST 03: Permanent failure.

  console.log("\n=== PERMANENT FAILURE ===");

  const permanent = await createJob();

  await processNextConversion({
    deliver: async () => ({
      success: false,
      retryable: false,
    }),
  });

  job = await readJob(permanent);

  check(
    job.status === "failed",
    "Permanent failure marked failed"
  );

  check(
    job.userData === null,
    "Failed event matching data cleared"
  );

  // TEST 04: Expired processing lock.

  console.log("\n=== LOCK RECOVERY ===");

  const expired = await createJob({
    status: "processing",
    attempts: 1,
    lockId: "expired-audit-lock",

    lockedUntil:
      new Date(Date.now() - 1000),
  });

  await processNextConversion({
    deliver: successDelivery,
  });

  job = await readJob(expired);

  check(
    job.status === "sent",
    "Expired processing lock recovered"
  );

  check(
    job.attempts === 2,
    "Recovered attempt recorded"
  );

  // TEST 05: Active processing lock.

  const active = await createJob({
    status: "processing",
    attempts: 1,
    lockId: "active-audit-lock",

    lockedUntil:
      new Date(Date.now() + 120000),
  });

  const activeResult = await processNextConversion({
    deliver: async () => {
      throw new Error("Active lock bypassed");
    },
  });

  check(
    activeResult === false,
    "Active worker lock respected"
  );

  await ConversionEvent.deleteOne({
    _id: active._id,
  });

  // TEST 06: Concurrent worker protection.

  console.log("\n=== CONCURRENT WORKERS ===");

  const concurrent = await createJob();

  let deliveries = 0;

  const deliver = async () => {
    deliveries++;

    await new Promise(resolve =>
      setTimeout(resolve, 150)
    );

    return {
      success: true,
      eventsReceived: 1,
    };
  };

  await Promise.all([
    processNextConversion({ deliver }),
    processNextConversion({ deliver }),
  ]);

  job = await readJob(concurrent);

  check(
    deliveries === 1,
    "Concurrent workers delivered exactly once"
  );

  check(
    job.status === "sent",
    "Concurrent processing completed"
  );

  // TEST 07: Configuration revision protection.

  console.log("\n=== CONFIGURATION PROTECTION ===");

  const stale = await createJob({
    configRevision: new Date(
      new Date(config.updatedAt).getTime() - 60000
    ),
  });

  let unexpectedCalls = 0;

  await processNextConversion({
    deliver: async () => {
      unexpectedCalls++;
      return { success: true };
    },
  });

  job = await readJob(stale);

  check(
    job.status === "skipped",
    "Outdated configuration event skipped"
  );

  check(
    unexpectedCalls === 0,
    "Outdated event never delivered"
  );

  // TEST 08: Test mode isolation.

  const wrongMode = await createJob({
    testMode: false,
  });

  await processNextConversion({
    deliver: async () => {
      unexpectedCalls++;
      return { success: true };
    },
  });

  job = await readJob(wrongMode);

  check(
    job.status === "skipped",
    "Test mode mismatch blocked"
  );

  check(
    unexpectedCalls === 0,
    "Test mode mismatch never delivered"
  );

  // TEST 09: Maximum retry attempts.

  console.log("\n=== RETRY LIMIT ===");

  const exhausted = await createJob({
    attempts: 4,
  });

  await processNextConversion({
    deliver: async () => ({
      success: false,
      retryable: true,
    }),
  });

  job = await readJob(exhausted);

  check(
    job.attempts === 5,
    "Maximum five attempts enforced"
  );

  check(
    job.status === "failed",
    "Exhausted event permanently failed"
  );

  // TEST 10: Expired event.

  const old = await createJob({
    eventTime:
      new Date(Date.now() - 25 * 3600000),
  });

  await processNextConversion({
    deliver: async () => {
      unexpectedCalls++;
      return { success: true };
    },
  });

  job = await readJob(old);

  check(
    job.status === "failed",
    "Expired conversion event rejected"
  );

  check(
    job.userData === null,
    "Expired event matching data cleared"
  );

  check(
    unexpectedCalls === 0,
    "Expired event never delivered"
  );

  // TEST 11: Missing consent.

  console.log("\n=== CONSENT PROTECTION ===");

  const noConsent = await createJob({
    consentAt: null,
  });

  await processNextConversion({
    deliver: async () => {
      unexpectedCalls++;
      return { success: true };
    },
  });

  job = await readJob(noConsent);

  check(
    job.status === "skipped",
    "Missing consent event skipped"
  );

  check(
    unexpectedCalls === 0,
    "No delivery without recorded consent"
  );

  console.log("");
  console.log(`TOTAL PASSED: ${passed}`);
  console.log("=== CAPI WORKER AUDIT PASSED ===");

} catch (error) {
  console.error("FAIL:", error.message);
  process.exitCode = 1;

} finally {
  try {
    if (pageId) {
      await ConversionEvent.deleteMany({
        landingPage: pageId,
      });

      await TrackingConfig.deleteMany({
        landingPage: pageId,
      });

      await LandingPage.deleteOne({
        _id: pageId,
      });

      console.log(
        "PASS: Temporary worker audit data removed"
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
