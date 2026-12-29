import { randomUUID } from "node:crypto";

import ConversionEvent from "../models/ConversionEvent.js";
import TrackingConfig from "../models/TrackingConfig.js";
import LandingPage from "../models/LandingPage.js";

import {
  sendMetaConversion,
} from "./metaCapi.js";

const EVENT_CONFIG_KEYS = Object.freeze({
  PageView: "pageView",
  ViewContent: "viewContent",
  InitiateCheckout: "initiateCheckout",
  Purchase: "purchase",
});

export function normalizeConversionTarget(target) {

  if (
    !target ||
    !/^\d{5,30}$/.test(target.pixelId || "") ||
    !Object.hasOwn(
      EVENT_CONFIG_KEYS,
      target.eventName
    ) ||
    typeof target.eventId !== "string" ||
    target.eventId.length < 1 ||
    target.eventId.length > 150
  ) {
    throw new Error("Invalid conversion target");
  }

  return {
    pixelId: target.pixelId,
    eventName: target.eventName,
    eventId: target.eventId,
  };

}

const MAX_ATTEMPTS = 5;

const RETRY_DELAYS = [
  60000,
  300000,
  900000,
  3600000,
];

const MAX_EVENT_AGE = 24 * 60 * 60 * 1000;

let timer = null;
let activeTask = null;

export async function processNextConversion({
  deliver = sendMetaConversion,
  eventFilter = null,
} = {}) {

  const target = eventFilter === null
    ? {}
    : normalizeConversionTarget(eventFilter);
  const now = new Date();
  const lockId = randomUUID();

  // Expired or exhausted events must not be retried.
  await ConversionEvent.updateMany(
    {
      ...target,
      $and: [
        {
          $or: [
            { status: "pending" },
            {
              status: "processing",
              lockedUntil: { $lte: now },
            },
          ],
        },
        {
          $or: [
            { attempts: { $gte: MAX_ATTEMPTS } },
            {
              eventTime: {
                $lt: new Date(
                  Date.now() - MAX_EVENT_AGE
                ),
              },
            },
          ],
        },
      ],
    },
    {
      $set: {
        status: "failed",
        lastError: "Retry limit or event age exceeded",
        lockedUntil: null,
        lockId: "",
        userData: null,
      },
    }
  );

  const job = await ConversionEvent.findOneAndUpdate(
    {
      ...target,
      attempts: { $lt: MAX_ATTEMPTS },

      eventTime: {
        $gte: new Date(
          Date.now() - MAX_EVENT_AGE
        ),
      },

      $or: [
        {
          status: "pending",
          nextRetryAt: { $lte: now },
        },
        {
          status: "processing",
          lockedUntil: { $lte: now },
        },
      ],
    },
    {
      $set: {
        status: "processing",
        lockId,
        lockedUntil: new Date(
          Date.now() + 120000
        ),
      },

      $inc: { attempts: 1 },
    },
    {
      returnDocument: "after",
      sort: { nextRetryAt: 1 },
    }
  ).select("+userData").lean();

  if (!job) return false;

  async function finish(status, extra = {}) {
    await ConversionEvent.updateOne(
      {
        _id: job._id,
        lockId,
        status: "processing",
      },
      {
        $set: {
          status,
          lockId: "",
          lockedUntil: null,

          ...(status !== "pending"
            ? { userData: null }
            : {}),

          ...extra,
        },
      }
    );
  }

  try {
    const [page, config] = await Promise.all([
      LandingPage.findById(
        job.landingPage
      ).select("tracking status").lean(),

      TrackingConfig.findOne({
        landingPage: job.landingPage,
        pixelId: job.pixelId,
        capiEnabled: true,
      }).select("+encryptedAccessToken").lean(),
    ]);

    if (
      !job.consentAt ||
      !job.configRevision ||
      !config?.updatedAt ||
      new Date(job.configRevision).getTime() !==
        new Date(config.updatedAt).getTime() ||
      Boolean(job.testMode) !==
        Boolean(config.testMode) ||
      !job.userData ||
      !page?.tracking?.enabled ||
      page.status !== "published" ||
      page.tracking.metaPixelId !== job.pixelId ||
      !config?.encryptedAccessToken ||
      !Object.hasOwn(
        EVENT_CONFIG_KEYS,
        job.eventName
      ) ||
      config.events?.[
        EVENT_CONFIG_KEYS[job.eventName]
      ] === false
    ) {
      await finish("skipped", {
        lastError:
          "Tracking disabled or configuration changed",
      });

      return true;
    }

    const result = await deliver({
      config,

      event: {
        event_name: job.eventName,
        event_id: job.eventId,

        event_time: Math.floor(
          new Date(job.eventTime).getTime() / 1000
        ),

        action_source: "website",
        event_source_url: job.eventSourceUrl,
        user_data: job.userData,
        custom_data: job.customData,
      },
    });

    if (result.success) {
      await finish("sent", {
        sentAt: new Date(),
        lastError: "",
      });

    } else if (
      result.retryable &&
      job.attempts < MAX_ATTEMPTS
    ) {
      await finish("pending", {
        nextRetryAt: new Date(
          Date.now() +
          RETRY_DELAYS[job.attempts - 1]
        ),

        lastError: "Temporary Meta API failure",
      });

    } else {
      await finish(
        result.skipped ? "skipped" : "failed",
        {
          lastError: result.skipped
            ? "CAPI disabled"
            : "Meta delivery rejected",
        }
      );
    }

  } catch {
    await finish("failed", {
      lastError: "Conversion processing error",
    });
  }

  return true;
}

export function startConversionWorker() {
  if (timer) return;

  if (
    process.env.CAPI_WORKER_ENABLED !== "true"
  ) {
    console.log("CAPI worker disabled");
    return;
  }

  if (
    !/^v\d+\.\d+$/.test(
      process.env.META_GRAPH_API_VERSION || ""
    )
  ) {
    console.log(
      "CAPI worker disabled: Graph version missing"
    );

    return;
  }

  timer = setInterval(() => {
    if (activeTask) return;

    activeTask = processNextConversion()
      .catch(() => {
        console.error("CAPI worker database error");
      })
      .finally(() => {
        activeTask = null;
      });

  }, 5000);

  timer.unref();

  console.log("PASS: CAPI background worker started");
}

export async function stopConversionWorker() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }

  if (activeTask) {
    await activeTask;
  }
}
