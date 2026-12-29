import mongoose from "mongoose";
import { z } from "zod";

import Media from "../models/Media.js";
import UploadSession from "../models/UploadSession.js";

import {
  getImageKit,
  getImageKitEndpoint,
} from "../config/imagekit.js";

import {
  MEDIA_LIMITS,
} from "../services/imagekitUploadAuth.js";

const registrationSchema = z.object({

  sessionId: z.string().uuid(),

  fileId: z.string()
    .trim()
    .min(1)
    .max(200),

}).strict();

function reject(res, status, message) {

  return res.status(status).json({
    success: false,
    message,
  });

}

function secureUrl(value) {

  try {

    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password
    );

  } catch {

    return false;

  }

}


function trustedMediaUrl(value) {

  if (!secureUrl(value)) {
    return false;
  }

  try {

    const endpoint = new URL(
      getImageKitEndpoint()
    );

    const url = new URL(value);

    const prefix =
      endpoint.pathname.replace(/\/+$/, "");

    return (

      endpoint.protocol === "https:" &&

      url.origin === endpoint.origin &&

      url.pathname.startsWith(`${prefix}/`)

    );

  } catch {

    return false;

  }

}

export async function registerDirectUpload(
  req,
  res,
  next
) {

  try {

    const parsed =
      registrationSchema.safeParse(req.body);

    if (!parsed.success) {

      return reject(
        res,
        400,
        "Invalid upload registration"
      );

    }

    const { sessionId, fileId } = parsed.data;

    const upload = await UploadSession.findOne({

      sessionId,

      admin: req.admin._id,

      tokenVersion: req.admin.tokenVersion,

    });

    if (!upload) {

      return reject(
        res,
        404,
        "Upload session not found"
      );

    }

    if (upload.status === "completed") {

      if (upload.fileId !== fileId) {

        return reject(
          res,
          409,
          "Upload session already completed"
        );

      }

      const existing = await Media.findById(
        upload.media
      );

      if (!existing) {

        return reject(
          res,
          409,
          "Registered media unavailable"
        );

      }

      return res.json({
        success: true,
        duplicate: true,
        media: existing,
      });

    }

    if (
      upload.expiresAt.getTime() +
        15 * 60 * 1000 < Date.now()
    ) {

      return reject(
        res,
        410,
        "Upload registration expired"
      );

    }

    const imagekit = getImageKit();

    let details;

    try {

      details = await imagekit.files.get(fileId);

    } catch (error) {

      if (error.status === 404) {

        return reject(
          res,
          404,
          "Uploaded file not found"
        );

      }

      throw error;

    }

    const policy = MEDIA_LIMITS[upload.mimeType];

    if (

      !policy ||

      details.fileId !== fileId ||

      details.filePath !== upload.filePath ||

      details.name !== upload.fileName ||

      details.mime !== upload.mimeType ||

      details.fileType !== policy.type ||

      !Number.isSafeInteger(details.size) ||

      details.size !== upload.size ||

      details.size > policy.maxSize ||

      details.isPrivateFile !== false ||

      details.isPublished === false ||

      !trustedMediaUrl(details.url)

    ) {

      return reject(
        res,
        422,
        "Uploaded file failed verification"
      );

    }

    const transaction =
      await mongoose.startSession();

    let registeredMedia;
    let duplicate = false;

    try {

      await transaction.withTransaction(async () => {

        const current = await UploadSession.findOne({

          _id: upload._id,

          admin: req.admin._id,

          tokenVersion: req.admin.tokenVersion,

        }).session(transaction);

        if (!current) {

          throw new Error(
            "Upload session unavailable"
          );

        }

        if (current.status === "completed") {

          if (current.fileId !== fileId) {

            const error = new Error(
              "Upload session already completed"
            );

            error.registrationConflict = true;

            throw error;

          }

          registeredMedia = await Media.findById(
            current.media
          ).session(transaction);

          duplicate = true;

          if (!registeredMedia) {
            throw new Error("Media unavailable");
          }

          return;

        }

        const [media] = await Media.create([{

          fileId: details.fileId,

          name: details.name,

          originalName: current.originalName,

          url: details.url,

          thumbnailUrl: trustedMediaUrl(details.thumbnail)
            ? details.thumbnail
            : "",

          filePath: details.filePath,

          type: policy.type,

          mimeType: details.mime,

          size: details.size,

          width: details.width || 0,

          height: details.height || 0,

          alt: "",

          uploadedBy: req.admin._id,

        }], {
          session: transaction,
        });

        current.status = "completed";

        current.fileId = fileId;

        current.media = media._id;

        await current.save({
          session: transaction,
        });

        registeredMedia = media;

        duplicate = false;

      });

    } finally {

      await transaction.endSession();

    }

    return res.status(
      duplicate ? 200 : 201
    ).json({

      success: true,

      duplicate,

      media: registeredMedia,

    });

  } catch (error) {

    if (
      error.code === 11000 ||
      error.registrationConflict
    ) {

      return reject(
        res,
        409,
        "Media registration conflict"
      );

    }

    next(error);

  }

}
