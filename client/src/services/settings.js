import api from "./api";

export const settingsApi = {

  async get(signal) {
    const { data } = await api.get(
      "/admin/settings",
      { signal }
    );

    return data;
  },

  async save(configuration) {
    const { data } = await api.put(
      "/admin/settings",
      configuration
    );

    return data;
  },

};
