import {
  processNextConversion,
} from "./conversionWorker.js";

export async function processConversionBatch({

  processOne = processNextConversion,

  maxJobs = 3,

  maxRuntimeMs = 30000,

} = {}) {

  if (
    !Number.isInteger(maxJobs) ||
    maxJobs < 1 ||
    maxJobs > 10
  ) {
    throw new Error("Invalid batch size");
  }

  if (
    !Number.isFinite(maxRuntimeMs) ||
    maxRuntimeMs < 1 ||
    maxRuntimeMs > 40000
  ) {
    throw new Error("Invalid runtime budget");
  }

  const startedAt = Date.now();

  let processed = 0;

  let queueEmpty = false;

  while (
    processed < maxJobs &&
    Date.now() - startedAt < maxRuntimeMs
  ) {

    const result = await processOne();

    if (!result) {

      queueEmpty = true;

      break;

    }

    processed++;

  }

  return {

    processed,

    queueEmpty,

    durationMs: Date.now() - startedAt,

    batchLimitReached: processed >= maxJobs,

  };

}
