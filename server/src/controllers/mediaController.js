import { randomUUID } from "node:crypto";
import { toFile } from "@imagekit/nodejs";

import Media from "../models/Media.js";

import {
  getImageKit,
  getImageKitFolder,
} from "../config/imagekit.js";

function escapeRegex(value) {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
}

export async function listMedia(req, res, next) {
  try {
    const filter = {};

    const type = req.query.type || "all";

    if (!["all", "image", "video"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid media type",
      });
    }

    if (type !== "all") {
      filter.type = type;
    }

    const search = String(
      req.query.search || ""
    ).trim().slice(0, 100);

    if (search) {
      const regex = new RegExp(
        escapeRegex(search),
        "i"
      );

      filter.$or = [
        { name: regex },
        { originalName: regex },
      ];
    }

    const page = Math.min(
      10000,
      Math.max(1, parseInt(req.query.page) || 1)
    );

    const limit = Math.min(
      100,
      Math.max(1, parseInt(req.query.limit) || 24)
    );

    const [media, total, stats] = await Promise.all([

      Media.find(filter)
        .select("-uploadedBy")
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      Media.countDocuments(filter),

      Media.aggregate([
        {
          $group: {
            _id: "$type",
            count: { $sum: 1 },
            size: { $sum: "$size" },
          },
        },
      ]),

    ]);

    return res.json({
      success: true,
      media,

      stats: {
        total: stats.reduce(
          (sum, item) => sum + item.count,
          0
        ),

        images: stats.find(
          item => item._id === "image"
        )?.count || 0,

        videos: stats.find(
          item => item._id === "video"
        )?.count || 0,

        totalSize: stats.reduce(
          (sum, item) => sum + item.size,
          0
        ),
      },

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(
          1,
          Math.ceil(total / limit)
        ),
      },
    });

  } catch (error) {
    return next(error);
  }
}

export async function uploadMedia(req, res, next) {
  let uploaded = null;

  try {
    const imagekit = getImageKit();

    const { type, extension, mimeType } =
      req.mediaInfo;

    const originalName = req.file.originalname
      .split(/[\\/]/)
      .pop()
      .slice(0, 255);

    const baseName = originalName
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 80)
      || "media";

    const fileName =
      `${baseName}-${randomUUID()}.${extension}`;

    const folder =
      `${getImageKitFolder()}/${type}s`;

    uploaded = await imagekit.files.upload({
      file: await toFile(
        req.file.buffer,
        fileName,
        { type: mimeType }
      ),

      fileName,
      folder,
      useUniqueFileName: true,
    });

    if (!uploaded.fileId || !uploaded.url) {
      throw new Error("Invalid ImageKit response");
    }

    const media = await Media.create({
      fileId: uploaded.fileId,
      name: uploaded.name || fileName,
      originalName,
      url: uploaded.url,
      thumbnailUrl: uploaded.thumbnailUrl || "",
      filePath: uploaded.filePath || "",
      type,
      mimeType,
      size: uploaded.size || req.file.size,
      width: uploaded.width || 0,
      height: uploaded.height || 0,
      uploadedBy: req.admin._id,
    });

    return res.status(201).json({
      success: true,
      message: "Media uploaded successfully",
      media: {
        _id: media._id,
        fileId: media.fileId,
        name: media.name,
        originalName: media.originalName,
        url: media.url,
        thumbnailUrl: media.thumbnailUrl,
        type: media.type,
        size: media.size,
        width: media.width,
        height: media.height,
        createdAt: media.createdAt,
      },
    });

  } catch (error) {
    if (uploaded?.fileId) {
      try {
        await getImageKit().files.delete(
          uploaded.fileId
        );
      } catch {
        console.error(
          "Media cleanup failed:",
          uploaded.fileId
        );
      }
    }

    console.error(
      "Media upload failed:",
      error.name
    );

    return res.status(502).json({
      success: false,
      message: "Media upload failed. Please try again.",
    });
  }
}
