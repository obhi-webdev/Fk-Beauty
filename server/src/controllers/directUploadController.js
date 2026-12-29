import { randomUUID } from "node:crypto";
import { z } from "zod";

import UploadSession from "../models/UploadSession.js";

import {
  getImageKitFolder,
} from "../config/imagekit.js";

import {
  MEDIA_LIMITS,
  UPLOAD_TOKEN_SECONDS,
  createUploadAuthorization,
} from "../services/imagekitUploadAuth.js";

const authorizationSchema = z.object({

  originalName: z.string()
    .trim()
    .min(1)
    .max(255),

  mimeType: z.enum([
    "image/jpeg",
    "image/png",
    "image/webp",
    "video/mp4",
  ]),

  size: z.number()
    .int()
    .positive()
    .max(50 * 1024 * 1024),

}).strict();

export async function authorizeDirectUpload(req, res, next) {

  try {

    const parsed =
      authorizationSchema.safeParse(req.body);

    if (!parsed.success) {

      return res.status(400).json({
        success: false,
        message: "Invalid media file information",
      });

    }

    const {
      originalName,
      mimeType,
      size,
    } = parsed.data;

    const policy = MEDIA_LIMITS[mimeType];

    if (size > policy.maxSize) {

      return res.status(400).json({
        success: false,
        message: "Media file exceeds allowed size",
      });

    }

    const sessionId = randomUUID();

    const fileName =
      `${sessionId}.${policy.extension}`;

    const folder =
      `${getImageKitFolder().replace(/\/+$/, "")}/direct`;

    const authorization =
      createUploadAuthorization({
        fileName,
        folder,
        mimeType,
        size,
      });

    const expiresAt = new Date(
      Date.now() + UPLOAD_TOKEN_SECONDS * 1000
    );

    await UploadSession.create({

      sessionId,

      admin: req.admin._id,

      tokenVersion: req.admin.tokenVersion,

      originalName,

      fileName,

      folder,

      filePath: `${folder}/${fileName}`,

      mimeType,

      size,

      expiresAt,

      purgeAt: new Date(
        Date.now() + 24 * 60 * 60 * 1000
      ),

    });

    res.setHeader("Cache-Control", "no-store");

    return res.status(201).json({

      success: true,

      sessionId,

      ...authorization,

    });

  } catch (error) {

    next(error);

  }

}
