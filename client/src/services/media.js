import api from "./api";

export const mediaApi = {
  async list(params = {}) {
    const { data } = await api.get(
      "/admin/media",
      { params }
    );

    return data;
  },

  async upload(file, onProgress) {
    const form = new FormData();

    form.append("file", file);

    const { data } = await api.post(
      "/admin/media/upload",
      form,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },

        timeout: 180000,

        onUploadProgress(event) {
          if (event.total) {
            onProgress?.(
              Math.round(
                event.loaded * 100 / event.total
              )
            );
          }
        },
      }
    );

    return data.media;
  },
};
