import ConversionEvent from "../models/ConversionEvent.js";
import TrackingConfig from "../models/TrackingConfig.js";

import {
  buildMetaUserData,
} from "../utils/metaMatching.js";

const EVENT_KEYS = Object.freeze({
  PageView: "pageView",
  ViewContent: "viewContent",
  InitiateCheckout: "initiateCheckout",
});

export function buildVisitorConversion({
  page,
  config,
  tracking,
  requestContext,
  origin,
}) {

  if (
    tracking?.consent !== true ||
    !Object.hasOwn(EVENT_KEYS, tracking.eventName) ||
    page?.status !== "published" ||
    page.tracking?.enabled !== true
  ) {
    return null;
  }

  const pixelId = page.tracking.metaPixelId;

  const eventKey = EVENT_KEYS[tracking.eventName];

  if (
    !/^\d{5,30}$/.test(pixelId || "") ||
    config?.pixelId !== pixelId ||
    config?.capiEnabled !== true ||
    !config.encryptedAccessToken ||
    !config.updatedAt ||
    config.events?.[eventKey] === false
  ) {
    return null;
  }

  const userData = buildMetaUserData({

    consent: true,

    fbp: tracking.fbp,

    fbc: tracking.fbc,

    userAgent: requestContext.userAgent,

    ipAddress: requestContext.ipAddress,

  });

  // Do not infer a visitor's country.
  delete userData.country;

  if (
    !userData.client_user_agent ||
    !(
      userData.fbp ||
      userData.fbc ||
      userData.client_ip_address
    )
  ) {
    return null;
  }

  const quantity =
    tracking.eventName === "InitiateCheckout"
      ? tracking.quantity
      : 1;

  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 1000 ||
    (
      page.orderForm?.allowQuantity === false &&
      quantity !== 1
    ) ||
    (
      Number.isFinite(page.orderForm?.maxQuantity) &&
      quantity > page.orderForm.maxQuantity
    )
  ) {
    return null;
  }

  const isProductEvent =
    tracking.eventName !== "PageView";

  if (
    isProductEvent &&
    (
      !page.product?.name ||
      !Number.isFinite(page.product.salePrice) ||
      page.product.salePrice <= 0
    )
  ) {
    return null;
  }

  const value = isProductEvent
    ? Math.round(
        page.product.salePrice * quantity * 100
      ) / 100
    : 0;

  const filter = {
    pixelId,
    eventName: tracking.eventName,
    eventId: tracking.eventId,
  };

  const payload = {

    ...filter,

    landingPage: page._id,

    order: null,

    status: "pending",

    eventTime: new Date(),

    consentAt: new Date(),

    configRevision: config.updatedAt,

    testMode: Boolean(config.testMode),

    attempts: 0,

    nextRetryAt: new Date(),

    currency: "BDT",

    value,

    eventSourceUrl:
      `${origin}/${encodeURIComponent(page.slug)}`,

    userData,

    customData: isProductEvent
      ? {
          currency: "BDT",
          value,

          content_ids: [
            page.product.sku || page.slug,
          ],

          content_name: page.product.name,

          content_type: "product",

          num_items: quantity,
        }
      : {},

  };

  return { filter, payload };

}

export async function enqueueVisitorConversion({
  page,
  tracking,
  requestContext,
  origin,
}) {

  const config = await TrackingConfig.findOne({

    landingPage: page._id,

    pixelId: page.tracking?.metaPixelId,

    capiEnabled: true,

  })
    .select("+encryptedAccessToken")
    .lean();

  const conversion = buildVisitorConversion({

    page,
    config,
    tracking,
    requestContext,
    origin,

  });

  if (!conversion) {
    return { queued: false };
  }

  try {

    await ConversionEvent.updateOne(

      conversion.filter,

      { $setOnInsert: conversion.payload },

      {
        upsert: true,
        runValidators: true,
      }

    );

  } catch (error) {

    if (error.code !== 11000) {
      throw error;
    }

  }

  return {
    queued: true,
    eventId: tracking.eventId,
  };

}
