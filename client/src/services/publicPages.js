import axios from "axios";

const api = axios.create({
  baseURL: "/api/public/pages",
  timeout: 20000,
  headers: {
    "Content-Type": "application/json",
  },
});

export const publicPages = {
  async get(slug, signal) {
    const { data } = await api.get(
      `/${encodeURIComponent(slug)}`,
      { signal }
    );

    return data.page;
  },

  async order(slug, payload) {
    const { data } = await api.post(
      `/${encodeURIComponent(slug)}/orders`,
      payload
    );

    return data.order;
  },
};
