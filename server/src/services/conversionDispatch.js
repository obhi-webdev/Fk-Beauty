import { waitUntil } from "@vercel/functions";

import {
  processNextConversion,
  normalizeConversionTarget,
} from "./conversionWorker.js";

export function scheduleConversionDelivery(
  target,
  {
    env = process.env,
    register = waitUntil,
    processOne = processNextConversion,
  } = {}
) {

  if (
    env.VERCEL !== "1" ||
    env.CAPI_IMMEDIATE_DELIVERY_ENABLED !== "true" ||
    !/^v\d+\.\d+$/.test(
      env.META_GRAPH_API_VERSION || ""
    )
  ) {
    return false;
  }

  let eventFilter;

  try {

    eventFilter = normalizeConversionTarget(target);

  } catch {

    return false;

  }

  let registered = false;

  const task = Promise.resolve()

    .then(() => {

      if (!registered) return false;

      return processOne({
        eventFilter,
      });

    })

    .catch(() => {

      console.error("CAPI immediate delivery failed");

      return false;

    });

  try {

    register(task);

    registered = true;

    return true;

  } catch {

    console.error("CAPI background registration failed");

    return false;

  }

}
