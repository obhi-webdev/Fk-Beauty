import mongoose from "mongoose";
import { z } from "zod";

import LandingPage from "../models/LandingPage.js";
import TrackingConfig from "../models/TrackingConfig.js";

import {
  encryptTrackingToken,
} from "../utils/trackingEncryption.js";

const settingsSchema = z.object({
  pixelId: z.string().regex(/^\d{5,30}$/),

  capiEnabled: z.boolean(),

  accessToken: z.string()
    .trim()
    .min(10)
    .max(4096)
    .optional(),

  removeToken: z.boolean().optional(),

  trackingMode: z.enum([
    "consent_first",
    "direct_authorized",
  ]).default("consent_first"),

  testMode: z.boolean().default(false),

  testEventCode: z.string()
    .trim()
    .max(100)
    .default(""),

  events: z.object({
    pageView: z.boolean(),
    viewContent: z.boolean(),
    initiateCheckout: z.boolean(),
    purchase: z.boolean(),
  }).strict(),
}).strict();

function safeConfig(config) {
  return {
    pixelId: config.pixelId,
    capiEnabled: config.capiEnabled,
    hasAccessToken: Boolean(
      config.encryptedAccessToken
    ),
    trackingMode:
      config.trackingMode === "direct_authorized"
        ? "direct_authorized"
        : "consent_first",

    testMode: config.testMode,
    testEventCode: config.testEventCode,
    events: config.events,
  };
}

function fail(res, status, message) {
  return res.status(status).json({
    success: false,
    message,
  });
}

export async function getTrackingConfig(req, res, next) {
  try {
    const id = req.params.id;

    if (!mongoose.isValidObjectId(id)) {
      return fail(res, 400, "Invalid landing page ID");
    }

    const page = await LandingPage.findById(id)
      .select("tracking")
      .lean();

    if (!page) {
      return fail(res, 404, "Landing page not found");
    }

    const config = await TrackingConfig.findOne({
      landingPage: id,
    }).select("+encryptedAccessToken");

    return res.json({
      success: true,

      config: config
        ? safeConfig(config)
        : {
            pixelId: page.tracking?.metaPixelId || "",
            capiEnabled: false,
            hasAccessToken: false,
            trackingMode: "consent_first",
            testMode: false,
            testEventCode: "",
            events: {
              pageView: true,
              viewContent: true,
              initiateCheckout: true,
              purchase: true,
            },
          },
    });

  } catch (error) {
    next(error);
  }
}

export async function saveTrackingConfig(req, res, next) {
  try {
    const id = req.params.id;

    if (!mongoose.isValidObjectId(id)) {
      return fail(res, 400, "Invalid landing page ID");
    }

    const parsed = settingsSchema.safeParse(req.body);

    if (!parsed.success) {
      return fail(res, 400, "Invalid tracking settings");
    }

    const data = parsed.data;

    const page = await LandingPage.findById(id)
      .select("tracking status")
      .lean();

    if (!page) {
      return fail(res, 404, "Landing page not found");
    }

    if (page.status === "archived") {
      return fail(res, 409, "Landing page is archived");
    }

    if (page.tracking?.metaPixelId !== data.pixelId) {
      return fail(
        res,
        409,
        "Save the matching Meta Pixel ID in the page editor first"
      );
    }

    const existing = await TrackingConfig.findOne({
      landingPage: id,
    }).select("+encryptedAccessToken");

    let encryptedToken =
      existing?.encryptedAccessToken || "";

    if (
      existing &&
      existing.pixelId !== data.pixelId
    ) {
      encryptedToken = "";
    }

    if (data.removeToken && data.accessToken) {
      return fail(
        res,
        400,
        "Choose token replacement or removal"
      );
    }

    if (data.removeToken) {
      encryptedToken = "";
    }

    if (data.accessToken) {
      encryptedToken = encryptTrackingToken(
        data.accessToken
      );
    }

    if (data.capiEnabled && !encryptedToken) {
      return fail(res, 400, "Access token is required");
    }

    if (data.testMode && !data.testEventCode) {
      return fail(res, 400, "Test event code is required");
    }

    const config = await TrackingConfig.findOneAndUpdate(
      { landingPage: id },

      {
        $set: {
          pixelId: data.pixelId,
          capiEnabled: data.capiEnabled,
          encryptedAccessToken: encryptedToken,
          trackingMode: data.trackingMode,
          testMode: data.testMode,
          testEventCode: data.testMode
            ? data.testEventCode
            : "",
          events: data.events,
          updatedBy: req.admin._id,
        },
      },

      {
        upsert: true,
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    ).select("+encryptedAccessToken");

    return res.json({
      success: true,
      message: "Tracking settings saved",
      config: safeConfig(config),
    });

  } catch (error) {
    next(error);
  }
}
