import mongoose from "mongoose";
import { z } from "zod";
import Order from "../models/Order.js";

const statuses = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
];

const paymentStatuses = [
  "unpaid",
  "paid",
  "refunded",
];

const updateSchema = z.object({
  status: z.enum(statuses).optional(),
  paymentStatus: z.enum(paymentStatuses).optional(),
}).strict().refine(
  data => Object.keys(data).length > 0,
  "No changes supplied"
);

function fail(res, status, message) {
  return res.status(status).json({
    success: false,
    message,
  });
}

function escapeRegex(value) {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
}

function buildFilter(query) {
  const filter = {};

  if (query.status && query.status !== "all") {
    if (!statuses.includes(query.status)) {
      throw new Error("Invalid order status");
    }

    filter.status = query.status;
  }

  if (
    query.paymentStatus &&
    query.paymentStatus !== "all"
  ) {
    if (!paymentStatuses.includes(query.paymentStatus)) {
      throw new Error("Invalid payment status");
    }

    filter.paymentStatus = query.paymentStatus;
  }

  if (
    query.landingPage &&
    query.landingPage !== "all"
  ) {
    if (
      !mongoose.isObjectIdOrHexString(
        query.landingPage
      )
    ) {
      throw new Error("Invalid landing page");
    }

    filter.landingPage = query.landingPage;
  }

  const search = String(
    query.search || ""
  ).trim().slice(0, 100);

  if (search) {
    const regex = new RegExp(
      escapeRegex(search),
      "i"
    );

    filter.$or = [
      { orderNumber: regex },
      { "customer.name": regex },
      { "customer.phone": regex },
      { "product.name": regex },
      { pageTitle: regex },
    ];
  }

  return filter;
}

export async function listOrders(req, res, next) {
  try {
    let filter;

    try {
      filter = buildFilter(req.query);
    } catch (error) {
      return fail(res, 400, error.message);
    }

    const page = Math.min(
      10000,
      Math.max(1, parseInt(req.query.page) || 1)
    );

    const limit = Math.min(
      100,
      Math.max(1, parseInt(req.query.limit) || 20)
    );

    const [
      orders,
      total,
      summary,
      landingPages,
    ] = await Promise.all([

      Order.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      Order.countDocuments(filter),

      Order.aggregate([
        {
          $group: {
            _id: null,

            totalOrders: { $sum: 1 },

            pendingOrders: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "pending"] },
                  1,
                  0,
                ],
              },
            },

            deliveredOrders: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "delivered"] },
                  1,
                  0,
                ],
              },
            },

            collectedRevenue: {
              $sum: {
                $cond: [
                  { $eq: ["$paymentStatus", "paid"] },
                  "$total",
                  0,
                ],
              },
            },
          },
        },
      ]),

      Order.aggregate([
        {
          $group: {
            _id: "$landingPage",
            title: { $last: "$pageTitle" },
          },
        },
        { $sort: { title: 1 } },
      ]),

    ]);

    return res.json({
      success: true,
      orders,

      stats: summary[0] || {
        totalOrders: 0,
        pendingOrders: 0,
        deliveredOrders: 0,
        collectedRevenue: 0,
      },

      landingPages,

      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(
          1,
          Math.ceil(total / limit)
        ),
      },
    });

  } catch (error) {
    return next(error);
  }
}

export async function getOrder(req, res, next) {
  try {
    if (
      !mongoose.isObjectIdOrHexString(req.params.id)
    ) {
      return fail(res, 400, "Invalid order ID");
    }

    const order = await Order.findById(
      req.params.id
    ).lean();

    if (!order) {
      return fail(res, 404, "Order not found");
    }

    return res.json({
      success: true,
      order,
    });

  } catch (error) {
    return next(error);
  }
}

export async function updateOrder(req, res, next) {
  try {
    if (
      !mongoose.isObjectIdOrHexString(req.params.id)
    ) {
      return fail(res, 400, "Invalid order ID");
    }

    const parsed = updateSchema.safeParse(req.body);

    if (!parsed.success) {
      return fail(res, 400, "Invalid order update");
    }

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { $set: parsed.data },
      {
        new: true,
        runValidators: true,
      }
    ).lean();

    if (!order) {
      return fail(res, 404, "Order not found");
    }

    return res.json({
      success: true,
      message: "Order updated successfully",
      order,
    });

  } catch (error) {
    return next(error);
  }
}

function csvCell(value) {
  let text = String(value ?? "");

  // Prevent spreadsheet formula injection.
  if (/^[\s]*[=+\-@]/.test(text) ||
      /^[\t\r\n]/.test(text)) {
    text = "'" + text;
  }

  return `"${text.replaceAll('"', '""')}"`;
}

export async function exportOrders(req, res, next) {
  try {
    let filter;

    try {
      filter = buildFilter(req.query);
    } catch (error) {
      return fail(res, 400, error.message);
    }

    const count = await Order.countDocuments(filter);

    if (count > 10000) {
      return fail(
        res,
        400,
        "Too many orders. Narrow your filters before exporting."
      );
    }

    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .limit(10000)
      .lean();

    const rows = [[
      "Order Number",
      "Date",
      "Landing Page",
      "Customer",
      "Phone",
      "Address",
      "Product",
      "Quantity",
      "Unit Price",
      "Subtotal",
      "Delivery Charge",
      "Total",
      "Order Status",
      "Payment Status",
      "UTM Source",
      "UTM Campaign",
    ]];

    for (const order of orders) {
      rows.push([
        order.orderNumber,
        order.createdAt.toISOString(),
        order.pageTitle,
        order.customer.name,
        "'" + order.customer.phone,
        order.customer.address,
        order.product.name,
        order.product.quantity,
        order.product.unitPrice,
        order.subtotal,
        order.delivery.charge,
        order.total,
        order.status,
        order.paymentStatus,
        order.source?.utmSource,
        order.source?.utmCampaign,
      ]);
    }

    const csv = "\uFEFF" + rows.map(
      row => row.map(csvCell).join(",")
    ).join("\r\n");

    res.set(
      "Content-Type",
      "text/csv; charset=utf-8"
    );

    res.set(
      "Content-Disposition",
      'attachment; filename="moas-orders.csv"'
    );

    return res.send(csv);

  } catch (error) {
    return next(error);
  }
}
