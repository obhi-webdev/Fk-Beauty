import ConversionEvent from "../models/ConversionEvent.js";
import TrackingConfig from "../models/TrackingConfig.js";

import {
  buildMetaUserData,
} from "../utils/metaMatching.js";

export async function enqueuePurchase({
  page,
  order,
  tracking,
  session = null,
  requestContext = {},
}) {
  if (tracking?.consent !== true) {
    return { queued: false };
  }

  const pixelId =
    page.tracking?.metaPixelId || "";

  if (
    !page.tracking?.enabled ||
    !/^\d{5,30}$/.test(pixelId)
  ) {
    return { queued: false };
  }

  const config = await TrackingConfig.findOne({
    landingPage: page._id,
    pixelId,
    capiEnabled: true,
  })
    .select("+encryptedAccessToken")
    .session(session)
    .lean();

  if (
    !config?.encryptedAccessToken ||
    config.events?.purchase === false
  ) {
    return { queued: false };
  }

  const userData = buildMetaUserData({
    consent: true,
    customer: order.customer,
    fbp: tracking.fbp,
    fbc: tracking.fbc,
    userAgent: requestContext.userAgent,
    ipAddress: requestContext.ipAddress,
  });

  if (!userData?.ph?.length) {
    return { queued: false };
  }

  const origin = new URL(
    process.env.CLIENT_URL ||
    "http://localhost:5173"
  ).origin;

  const eventId =
    `purchase-${order.orderNumber}`;

  const filter = {
    pixelId,
    eventName: "Purchase",
    eventId,
  };

  const payload = {
    ...filter,

    landingPage: page._id,
    order: order._id,

    eventTime: order.createdAt || new Date(),
    consentAt: new Date(),

    configRevision: config.updatedAt,
    testMode: Boolean(config.testMode),

    status: "pending",
    attempts: 0,
    nextRetryAt: new Date(),

    value: order.total,
    currency: order.currency || "BDT",

    eventSourceUrl:
      `${origin}/${encodeURIComponent(page.slug)}`,

    userData,

    customData: {
      currency: order.currency || "BDT",
      value: order.total,
      order_id: order.orderNumber,

      content_ids: [
        order.product.sku || page.slug,
      ],

      content_name: order.product.name,
      content_type: "product",
      num_items: order.product.quantity,
    },
  };

  try {
    await ConversionEvent.updateOne(
      filter,
      { $setOnInsert: payload },
      {
        upsert: true,
        runValidators: true,
        session,
      }
    );

  } catch (error) {
    if (session || error.code !== 11000) {
      throw error;
    }
  }

  return {
    queued: true,
    eventId,
  };
}
