import {
  scheduleConversionDelivery,
} from "../services/conversionDispatch.js";

import { z } from "zod";

import LandingPage from "../models/LandingPage.js";

import {
  slugSchema,
} from "../validators/landingPageValidator.js";

import {
  enqueueVisitorConversion,
} from "../services/visitorConversionQueue.js";

import {
  getConversionRequestContext,
} from "../utils/conversionRequest.js";

export const visitorConversionSchema = z.object({

  eventName: z.enum([
    "PageView",
    "ViewContent",
    "InitiateCheckout",
  ]),

  eventId: z.string()
    .min(8)
    .max(150)
    .regex(/^[a-zA-Z0-9_.:-]+$/),

  consent: z.literal(true),

  quantity: z.number()
    .int()
    .min(1)
    .max(1000)
    .default(1),

  fbp: z.string().max(500).default(""),

  fbc: z.string().max(500).default(""),

}).strict();

export async function createVisitorConversion(
  req,
  res,
  next
) {

  res.set("Cache-Control", "no-store");

  try {

    const origin = new URL(
      process.env.CLIENT_URL ||
      "http://localhost:5173"
    ).origin;

    if (req.get("origin") !== origin) {

      return res.status(403).json({
        success: false,
        message: "Untrusted origin",
      });

    }

    const slug = slugSchema.safeParse(
      req.params.slug
    );

    const parsed = visitorConversionSchema.safeParse(
      req.body
    );

    if (!slug.success || !parsed.success) {

      return res.status(400).json({
        success: false,
        message: "Invalid conversion event",
      });

    }

    if (
      process.env.CAPI_VISITOR_EVENTS_ENABLED !== "true"
    ) {

      return res.status(202).json({
        success: true,
        queued: false,
      });

    }

    const page = await LandingPage.findOne({

      slug: slug.data,

      status: "published",

    }).lean();

    if (!page) {

      return res.status(404).json({
        success: false,
        message: "Landing page not found",
      });

    }

    const result = await enqueueVisitorConversion({

      page,

      tracking: parsed.data,

      requestContext:
        getConversionRequestContext(req),

      origin,

    });

    if (result.queued) {

      scheduleConversionDelivery({

        pixelId: page.tracking.metaPixelId,

        eventName: parsed.data.eventName,

        eventId: result.eventId,

      });

    }

    return res.status(202).json({

      success: true,

      queued: result.queued,

    });

  } catch (error) {

    next(error);

  }

}
