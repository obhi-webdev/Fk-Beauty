import api from "./api";

export const analyticsApi = {
  async get(params = {}, signal) {
    const response = await api.get(
      "/admin/analytics",
      {
        params,
        signal,
      }
    );

    return response.data;
  },
};
