import api from "./api";

const endpoint = "/admin/orders";

export const ordersApi = {
  async list(params = {}) {
    const { data } = await api.get(endpoint, {
      params,
    });

    return data;
  },

  async get(id) {
    const { data } = await api.get(
      `${endpoint}/${id}`
    );

    return data.order;
  },

  async update(id, payload) {
    const { data } = await api.patch(
      `${endpoint}/${id}`,
      payload
    );

    return data.order;
  },

  async export(params = {}) {
    const response = await api.get(
      `${endpoint}/export`,
      {
        params,
        responseType: "blob",
      }
    );

    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");

    link.href = url;

    link.download =
      `MOAS-Orders-${new Date().toISOString().slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
