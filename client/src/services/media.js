import axios from "axios";
import api from "./api";

const MB = 1024 * 1024;

const IMAGEKIT_UPLOAD_ENDPOINT =
  "https://upload.imagekit.io/api/v2/files/upload";

const MEDIA_LIMITS = Object.freeze({

  "image/jpeg": 10 * MB,

  "image/png": 10 * MB,

  "image/webp": 10 * MB,

  "video/mp4": 50 * MB,

});

function validateFile(file) {

  if (!(file instanceof File)) {

    throw new Error(
      "Please select a valid media file"
    );

  }

  const maxSize = MEDIA_LIMITS[file.type];

  if (!maxSize) {

    throw new Error(
      "Unsupported media format"
    );

  }

  if (!file.size || file.size > maxSize) {

    throw new Error(
      file.type === "video/mp4"
        ? "Videos must be 50 MB or smaller"
        : "Images must be 10 MB or smaller"
    );

  }

}

function validateAuthorization(auth) {

  if (

    !auth?.success ||

    typeof auth.sessionId !== "string" ||

    typeof auth.token !== "string" ||

    !auth.token ||

    auth.endpoint !== IMAGEKIT_UPLOAD_ENDPOINT ||

    !auth.parameters ||

    typeof auth.parameters !== "object"

  ) {

    throw new Error(
      "Invalid upload authorization"
    );

  }

}

async function registerMedia(
  sessionId,
  fileId
) {

  const payload = {
    sessionId,
    fileId,
  };

  for (let attempt = 0; attempt < 2; attempt++) {

    try {

      const { data } = await api.post(
        "/admin/media/register",
        payload,
        {
          timeout: 30000,
        }
      );

      if (!data.success || !data.media?._id) {

        throw new Error(
          "Media registration failed"
        );

      }

      return data.media;

    } catch (error) {

      const status =
        error.response?.status;

      const retryable =

        (
          axios.isAxiosError(error) &&
          !error.response
        ) ||

        status === 502 ||

        status === 503 ||

        status === 504;

      if (attempt === 0 && retryable) {

        await new Promise(resolve => {
          setTimeout(resolve, 1000);
        });

        continue;

      }

      throw error;

    }

  }

}

export const mediaApi = {

  async list(params = {}) {

    const { data } = await api.get(
      "/admin/media",
      { params }
    );

    return data;

  },

  async upload(file, onProgress) {

    validateFile(file);

    onProgress?.(0);

    const { data: auth } = await api.post(

      "/admin/media/authorize",

      {

        originalName: file.name,

        mimeType: file.type,

        size: file.size,

      },

      {
        timeout: 30000,
      }

    );

    validateAuthorization(auth);

    onProgress?.(5);

    const form = new FormData();

    form.append(
      "file",
      file,
      file.name
    );

    for (const [key, value] of Object.entries(
      auth.parameters
    )) {

      if (
        ![
          "fileName",
          "folder",
          "useUniqueFileName",
          "overwriteFile",
          "isPrivateFile",
          "checks",
        ].includes(key)
      ) {

        throw new Error(
          "Unexpected upload parameter"
        );

      }

      form.append(key, String(value));

    }

    form.append("token", auth.token);

    const { data: uploaded } = await axios.post(

      IMAGEKIT_UPLOAD_ENDPOINT,

      form,

      {

        timeout: 180000,

        withCredentials: false,

        onUploadProgress(event) {

          const total =
            event.total || file.size;

          const progress = Math.min(

            94,

            Math.round(
              5 + event.loaded / total * 89
            )

          );

          onProgress?.(progress);

        },

      }

    );

    if (
      typeof uploaded?.fileId !== "string" ||
      !uploaded.fileId
    ) {

      throw new Error(
        "ImageKit upload response invalid"
      );

    }

    onProgress?.(95);

    const media = await registerMedia(

      auth.sessionId,

      uploaded.fileId

    );

    onProgress?.(100);

    return media;

  },

};
