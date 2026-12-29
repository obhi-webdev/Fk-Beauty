import mongoose from "mongoose";
import Order from "../models/Order.js";
import LandingPage from "../models/LandingPage.js";
import ConversionEvent from "../models/ConversionEvent.js";

const TIMEZONE = "Asia/Dhaka";
const DAY = 86400000;

function localDate(date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function parseDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    throw new Error("Invalid date format");
  }

  const date = new Date(
    `${value}T00:00:00+06:00`
  );

  if (
    !Number.isFinite(date.getTime()) ||
    localDate(date) !== value
  ) {
    throw new Error("Invalid date");
  }

  return date;
}

function percentage(numerator, denominator) {
  return denominator
    ? Math.round(
        numerator / denominator * 10000
      ) / 100
    : null;
}

function money(value) {
  return Math.round(
    (Number(value) || 0) * 100
  ) / 100;
}

function countStatus(status) {
  return {
    $sum: {
      $cond: [
        { $eq: ["$status", status] },
        1,
        0,
      ],
    },
  };
}

export async function getAnalytics(req, res, next) {
  try {
    let from;
    let to;
    let start;
    let end;
    let landingPage;

    try {
      to = req.query.to ?? localDate(new Date());

      from = req.query.from ?? localDate(
        new Date(
          parseDate(to).getTime() - 29 * DAY
        )
      );

      start = parseDate(from);

      end = new Date(
        parseDate(to).getTime() + DAY
      );

      if (
        end <= start ||
        end - start > 366 * DAY
      ) {
        throw new Error(
          "Date range must be between 1 and 366 days"
        );
      }

      if (
        req.query.landingPage &&
        req.query.landingPage !== "all"
      ) {
        if (
          typeof req.query.landingPage !== "string" ||
          !/^[a-f0-9]{24}$/i.test(
            req.query.landingPage
          )
        ) {
          throw new Error("Invalid landing page");
        }

        landingPage = new mongoose.Types.ObjectId(
          req.query.landingPage
        );
      }

    } catch (error) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    const orderFilter = {
      createdAt: {
        $gte: start,
        $lt: end,
      },
    };

    const eventFilter = {
      eventTime: {
        $gte: start,
        $lt: end,
      },

      testMode: false,
    };

    if (landingPage) {
      orderFilter.landingPage = landingPage;
      eventFilter.landingPage = landingPage;
    }

    const [
      orderData,
      eventData,
      pages,
    ] = await Promise.all([

      Order.aggregate([
        { $match: orderFilter },

        {
          $facet: {
            summary: [
              {
                $group: {
                  _id: null,

                  totalOrders: { $sum: 1 },
                  grossOrderValue: { $sum: "$total" },
                  productRevenue: { $sum: "$subtotal" },
                  deliveryCharges: {
                    $sum: "$delivery.charge",
                  },
                  unitsSold: {
                    $sum: "$product.quantity",
                  },

                  collectedRevenue: {
                    $sum: {
                      $cond: [
                        {
                          $eq: [
                            "$paymentStatus",
                            "paid",
                          ],
                        },
                        "$total",
                        0,
                      ],
                    },
                  },

                  pending: countStatus("pending"),
                  confirmed: countStatus("confirmed"),
                  processing: countStatus("processing"),
                  shipped: countStatus("shipped"),
                  delivered: countStatus("delivered"),
                  cancelled: countStatus("cancelled"),
                  returned: countStatus("returned"),
                },
              },
            ],

            daily: [
              {
                $group: {
                  _id: {
                    $dateToString: {
                      format: "%Y-%m-%d",
                      date: "$createdAt",
                      timezone: TIMEZONE,
                    },
                  },

                  orders: { $sum: 1 },
                  orderValue: { $sum: "$total" },

                  collectedRevenue: {
                    $sum: {
                      $cond: [
                        {
                          $eq: [
                            "$paymentStatus",
                            "paid",
                          ],
                        },
                        "$total",
                        0,
                      ],
                    },
                  },
                },
              },

              { $sort: { _id: 1 } },
            ],

            topPages: [
              {
                $sort: {
                  createdAt: -1,
                  _id: -1,
                },
              },

              {
                $group: {
                  _id: "$landingPage",
                  title: { $first: "$pageTitle" },
                  slug: { $first: "$pageSlug" },
                  orders: { $sum: 1 },
                  orderValue: { $sum: "$total" },
                  delivered: countStatus("delivered"),
                },
              },

              {
                $sort: {
                  orderValue: -1,
                  _id: 1,
                },
              },

              { $limit: 10 },
            ],

            sources: [
              {
                $group: {
                  _id: {
                    $cond: [
                      {
                        $eq: [
                          {
                            $trim: {
                              input: {
                                $ifNull: [
                                  "$source.utmSource",
                                  "",
                                ],
                              },
                            },
                          },
                          "",
                        ],
                      },
                      "Unattributed",
                      {
                        $toLower: {
                          $trim: {
                            input: "$source.utmSource",
                          },
                        },
                      },
                    ],
                  },

                  orders: { $sum: 1 },
                  orderValue: { $sum: "$total" },
                },
              },

              {
                $sort: {
                  orders: -1,
                  _id: 1,
                },
              },

              { $limit: 10 },
            ],
          },
        },
      ]).option({ maxTimeMS: 15000 }),

      ConversionEvent.aggregate([
        { $match: eventFilter },

        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ]).option({ maxTimeMS: 15000 }),

      LandingPage.find({})
        .select("_id title slug status")
        .sort({ title: 1 })
        .limit(500)
        .lean(),
    ]);

    const data = orderData[0] || {};

    const summary = {
      totalOrders: 0,
      grossOrderValue: 0,
      collectedRevenue: 0,
      productRevenue: 0,
      deliveryCharges: 0,
      unitsSold: 0,
      pending: 0,
      confirmed: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
      returned: 0,
      ...(data.summary?.[0] || {}),
    };

    delete summary._id;

    for (const key of [
      "grossOrderValue",
      "collectedRevenue",
      "productRevenue",
      "deliveryCharges",
    ]) {
      summary[key] = money(summary[key]);
    }

    summary.averageOrderValue =
      summary.totalOrders
        ? money(
            summary.grossOrderValue /
            summary.totalOrders
          )
        : 0;

    summary.deliverySuccessRate = percentage(
      summary.delivered,
      summary.delivered + summary.returned
    );

    const dailyMap = new Map(
      (data.daily || []).map(
        item => [item._id, item]
      )
    );

    const daily = [];

    for (
      let time = start.getTime();
      time < end.getTime();
      time += DAY
    ) {
      const date = localDate(new Date(time));
      const row = dailyMap.get(date);

      daily.push({
        date,
        orders: row?.orders || 0,
        orderValue: money(row?.orderValue),
        collectedRevenue: money(
          row?.collectedRevenue
        ),
      });
    }

    const capi = {
      pending: 0,
      processing: 0,
      sent: 0,
      failed: 0,
      skipped: 0,
    };

    for (const row of eventData) {
      if (Object.hasOwn(capi, row._id)) {
        capi[row._id] = row.count;
      }
    }

    capi.total = Object.values(capi)
      .reduce((sum, count) => sum + count, 0);

    capi.successRate = percentage(
      capi.sent,
      capi.sent + capi.failed
    );

    return res.json({
      success: true,

      range: {
        from,
        to,
        timezone: TIMEZONE,
        landingPage:
          landingPage?.toString() || "all",
      },

      currency: "BDT",

      summary,
      daily,
      topPages: data.topPages || [],
      sources: data.sources || [],
      capi,
      pages,

      generatedAt: new Date().toISOString(),
    });

  } catch (error) {
    return next(error);
  }
}
