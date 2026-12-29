import jwt from "jsonwebtoken";

export const UPLOAD_TOKEN_SECONDS = 300;

export const UPLOAD_ENDPOINT =
  "https://upload.imagekit.io/api/v2/files/upload";

export const MEDIA_LIMITS = Object.freeze({

  "image/jpeg": {
    extension: "jpg",
    type: "image",
    maxSize: 10 * 1024 * 1024,
  },

  "image/png": {
    extension: "png",
    type: "image",
    maxSize: 10 * 1024 * 1024,
  },

  "image/webp": {
    extension: "webp",
    type: "image",
    maxSize: 10 * 1024 * 1024,
  },

  "video/mp4": {
    extension: "mp4",
    type: "video",
    maxSize: 50 * 1024 * 1024,
  },

});

export function createUploadAuthorization({
  fileName,
  folder,
  mimeType,
  size,
}) {

  const policy = MEDIA_LIMITS[mimeType];

  if (
    !policy ||
    !Number.isSafeInteger(size) ||
    size < 1 ||
    size > policy.maxSize
  ) {
    throw new Error("Invalid upload policy");
  }


  const publicKey =
    process.env.IMAGEKIT_PUBLIC_KEY;

  const privateKey =
    process.env.IMAGEKIT_PRIVATE_KEY;

  if (!publicKey || !privateKey) {
    throw new Error("ImageKit keys unavailable");
  }

  const parameters = {

    fileName,

    folder,

    useUniqueFileName: "false",

    overwriteFile: "false",

    isPrivateFile: "false",

    checks:
      `"file.mime" IN ["${mimeType}"] AND ` +
      `"file.size" > 0 AND "file.size" <= ${size}`,

  };

  const token = jwt.sign(

    parameters,

    privateKey,

    {
      algorithm: "HS256",

      expiresIn: UPLOAD_TOKEN_SECONDS,

      header: {
        typ: "JWT",
        kid: publicKey,
      },
    }

  );

  return {
    endpoint: UPLOAD_ENDPOINT,
    token,
    parameters,
    expiresIn: UPLOAD_TOKEN_SECONDS,
  };

}
