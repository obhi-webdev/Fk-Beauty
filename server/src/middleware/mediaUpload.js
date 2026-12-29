import multer from "multer";
import { fileTypeFromBuffer } from "file-type";

const MB = 1024 * 1024;

const allowedTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
]);

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 50 * MB,
    files: 1,
    fields: 0,
    parts: 2,
  },

  fileFilter(req, file, callback) {
    if (!allowedTypes.has(file.mimetype)) {
      const error = new Error(
        "Unsupported media format"
      );

      error.status = 400;

      return callback(error);
    }

    callback(null, true);
  },
});

export function uploadSingleMedia(req, res, next) {
  upload.single("file")(req, res, error => {
    if (error) {
      return res.status(
        error.code === "LIMIT_FILE_SIZE"
          ? 413
          : 400
      ).json({
        success: false,
        message:
          error.code === "LIMIT_FILE_SIZE"
            ? "File exceeds the 50 MB limit"
            : "Invalid or unsupported media upload",
      });
    }

    next();
  });
}

export async function validateMedia(req, res, next) {
  try {
    if (!req.file || !req.file.size) {
      return res.status(400).json({
        success: false,
        message: "Please select a media file",
      });
    }

    const detected = await fileTypeFromBuffer(
      req.file.buffer
    );

    if (
      !detected ||
      !allowedTypes.has(detected.mime) ||
      detected.mime !== req.file.mimetype
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid file content",
      });
    }

    const type = detected.mime.startsWith("image/")
      ? "image"
      : "video";

    const maxSize = type === "image"
      ? 10 * MB
      : 50 * MB;

    if (req.file.size > maxSize) {
      return res.status(413).json({
        success: false,
        message: type === "image"
          ? "Images must be 10 MB or smaller"
          : "Videos must be 50 MB or smaller",
      });
    }

    req.mediaInfo = {
      type,
      extension: detected.ext,
      mimeType: detected.mime,
    };

    next();

  } catch {
    return res.status(400).json({
      success: false,
      message: "Unable to validate media file",
    });
  }
}
