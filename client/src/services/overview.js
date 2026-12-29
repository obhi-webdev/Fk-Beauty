import api from "./api";

export const overviewApi = {
  async get(signal) {
    const { data } = await api.get(
      "/admin/overview",
      { signal }
    );

    return data;
  },

  async health(signal) {
    const { data } = await api.get(
      "/health",
      { signal }
    );

    return data;
  },
};
