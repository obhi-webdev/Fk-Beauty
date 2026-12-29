import api from "./api";

const endpoint = "/admin/pages";

export const landingPages = {
  async list(params = {}) {
    const { data } = await api.get(endpoint, { params });
    return data;
  },

  async create(payload) {
    const { data } = await api.post(endpoint, payload);
    return data.page;
  },

  async get(id) {
    const { data } = await api.get(`${endpoint}/${id}`);
    return data.page;
  },

  async update(id, payload) {
    const { data } = await api.patch(
      `${endpoint}/${id}`,
      payload
    );

    return data.page;
  },

  async action(id, action) {
    const allowed = [
      "duplicate",
      "publish",
      "unpublish",
      "archive",
      "restore",
    ];

    if (!allowed.includes(action)) {
      throw new Error("Invalid page action");
    }

    const { data } = await api.post(
      `${endpoint}/${id}/${action}`
    );

    return data.page;
  },
};
