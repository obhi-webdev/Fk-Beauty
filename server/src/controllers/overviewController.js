import LandingPage from "../models/LandingPage.js";
import Order from "../models/Order.js";
import Media from "../models/Media.js";

export async function getOverview(req, res, next) {
  try {
    const [
      pageGroups,
      orderGroups,
      recentOrders,
      mediaCount,
    ] = await Promise.all([

      LandingPage.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ]),

      Order.aggregate([
        {
          $group: {
            _id: null,

            totalOrders: { $sum: 1 },

            grossOrderValue: {
              $sum: "$total",
            },

            paidOrderValue: {
              $sum: {
                $cond: [
                  { $eq: ["$paymentStatus", "paid"] },
                  "$total",
                  0,
                ],
              },
            },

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
          },
        },
      ]),

      Order.find({})
        .select(
          "orderNumber pageTitle product.name total status paymentStatus createdAt"
        )
        .sort({ createdAt: -1, _id: -1 })
        .limit(5)
        .lean(),

      Media.countDocuments(),
    ]);

    const pages = {
      total: 0,
      draft: 0,
      published: 0,
      archived: 0,
    };

    for (const row of pageGroups) {
      pages.total += row.count;

      if (
        ["draft", "published", "archived"]
          .includes(row._id)
      ) {
        pages[row._id] = row.count;
      }
    }

    const orders = {
      totalOrders: 0,
      grossOrderValue: 0,
      paidOrderValue: 0,
      pendingOrders: 0,
      deliveredOrders: 0,
      ...(orderGroups[0] || {}),
    };

    delete orders._id;

    for (const key of [
      "grossOrderValue",
      "paidOrderValue",
    ]) {
      orders[key] =
        Math.round(orders[key] * 100) / 100;
    }

    return res.json({
      success: true,
      pages,
      orders,
      recentOrders,
      mediaCount,
      currency: "BDT",
      generatedAt: new Date().toISOString(),
    });

  } catch (error) {
    return next(error);
  }
}
