import api from "./api";

export const trackingApi = {
  async get(pageId, signal) {
    const { data } = await api.get(
      `/admin/tracking/${encodeURIComponent(pageId)}`,
      { signal }
    );

    return data.config;
  },

  async save(pageId, payload) {
    const { data } = await api.put(
      `/admin/tracking/${encodeURIComponent(pageId)}`,
      payload
    );

    return data.config;
  },
};
