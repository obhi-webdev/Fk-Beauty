import {
  createHash,
  timingSafeEqual,
} from "node:crypto";

import {
  processConversionBatch,
} from "../services/conversionBatch.js";

function digest(value) {

  return createHash("sha256")
    .update(value)
    .digest();

}

export function isAuthorizedCronRequest(
  authorization,
  secret
) {

  if (
    typeof secret !== "string" ||
    secret.length < 64 ||
    typeof authorization !== "string"
  ) {

    return false;

  }

  return timingSafeEqual(

    digest(authorization),

    digest(`Bearer ${secret}`)

  );

}

export async function runConversionCron(
  req,
  res
) {

  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  if (
    !isAuthorizedCronRequest(

      req.get("authorization"),

      process.env.CRON_SECRET

    )
  ) {

    return res.status(401).json({

      success: false,

      message: "Unauthorized",

    });

  }

  if (
    process.env.CAPI_SCHEDULER_ENABLED !== "true"
  ) {

    return res.status(503).json({

      success: false,

      message: "CAPI scheduler disabled",

    });

  }

  if (
    !/^v\d+\.\d+$/.test(
      process.env.META_GRAPH_API_VERSION || ""
    )
  ) {

    return res.status(503).json({

      success: false,

      message: "Meta Graph API version unavailable",

    });

  }

  try {

    const result = await processConversionBatch({

      maxJobs: 3,

      maxRuntimeMs: 30000,

    });

    console.log(
      "CAPI batch completed:",
      JSON.stringify(result)
    );

    return res.json({

      success: true,

      ...result,

    });

  } catch (error) {

    console.error(
      "CAPI scheduled processing failed:",
      error.name
    );

    return res.status(503).json({

      success: false,

      message: "Conversion processing unavailable",

    });

  }

}
