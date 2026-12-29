import { getMetaIdentifiers } from "../utils/metaIdentifiers";
import {
  useEffect,
  useCallback,
  useRef,
  useState,
} from "react";

import {
  validPixelId,
  createEventId,
  trackMetaEvent,
  grantMetaConsent,
  revokeMetaConsent,
} from "../utils/metaPixel";

import {
  getTrackingConsent,
  saveTrackingConsent,
  clearTrackingConsent,
} from "../utils/trackingConsent";

const eventKeys = {
  PageView: "pageView",
  ViewContent: "viewContent",
  InitiateCheckout: "initiateCheckout",
  Purchase: "purchase",
};

export default function useLandingTracking(page) {
  const slug = page?.slug || "";

  const pixelId =
    page?.tracking?.metaPixelId || "";

  const enabled =
    Boolean(page?.tracking?.enabled) &&
    validPixelId(pixelId);

  const [preference, setPreference] = useState(() => ({
    slug,
    choice: slug ? getTrackingConsent(slug) : null,
  }));

  const browserEnabled =
    enabled && !page?.tracking?.testMode;

  const session = useRef(null);

  const choice =
    preference.slug === slug
      ? preference.choice
      : null;

  if (preference.slug !== slug) {
    setPreference({
      slug,
      choice: slug
        ? getTrackingConsent(slug)
        : null,
    });
  }

  const getSession = useCallback(() => {
    const key = `${slug}:${pixelId}`;

    if (session.current?.key !== key) {
      session.current = {
        key,
        pageView: createEventId(),
        viewContent: createEventId(),
        initiateCheckout: createEventId(),
      };
    }

    return session.current;
  }, [slug, pixelId]);

  const emit = useCallback((eventName, eventId, data = {}) => {
    if (
      !browserEnabled ||
      choice !== "granted" ||
      getTrackingConsent(slug) !== "granted"
    ) {
      return false;
    }

    const eventKey = eventKeys[eventName];

    if (page.tracking.events?.[eventKey] === false) {
      return false;
    }

    try {
      return trackMetaEvent({
        pixelId,
        eventName,
        eventId,
        data,
        consent: true,
      });
    } catch {
      return false;
    }
  }, [browserEnabled, choice, slug, pixelId, page]);

  const productData = useCallback((quantity = 1) => {
    const product = page.product;

    return {
      content_ids: [
        product.sku || page.slug,
      ],
      content_name: product.name,
      content_type: "product",
      currency: "BDT",
      value: Math.round(
        product.salePrice * quantity * 100
      ) / 100,
      num_items: quantity,
    };
  }, [page]);

  useEffect(() => {
    if (
      !browserEnabled ||
      choice !== "granted" ||
      getTrackingConsent(slug) !== "granted"
    ) {
      revokeMetaConsent();
      return;
    }

    grantMetaConsent();

    const current = getSession();

    emit("PageView", current.pageView);

    emit(
      "ViewContent",
      current.viewContent,
      productData()
    );

    return () => revokeMetaConsent();

  }, [
    slug,
    browserEnabled,
    choice,
    getSession,
    emit,
    productData,
  ]);

  function changeConsent(value) {
    saveTrackingConsent(slug, value);

    if (value === "denied") {
      revokeMetaConsent();
    }

    setPreference({
      slug,
      choice: value,
    });
  }

  function manageConsent() {
    revokeMetaConsent();
    clearTrackingConsent(slug);

    setPreference({
      slug,
      choice: null,
    });
  }

  function initiateCheckout(quantity = 1) {
    if (!enabled || choice !== "granted") return;

    emit(
      "InitiateCheckout",
      getSession().initiateCheckout,
      productData(quantity)
    );
  }

  function getOrderTracking() {
    if (
      !enabled ||
      choice !== "granted" ||
      getTrackingConsent(slug) !== "granted" ||
      page.tracking.events?.purchase === false
    ) {
      return { consent: false };
    }

    return {
      consent: true,
      ...getMetaIdentifiers({
        consent: true,
      }),
    };
  }

  function purchase(receipt) {
    if (!receipt?.orderNumber) return false;

    if (!enabled || choice !== "granted") {
      return false;
    }

    return emit(
      "Purchase",
      `purchase-${receipt.orderNumber}`,
      {
        ...productData(receipt.quantity),
        value: Number(receipt.total),
        currency: receipt.currency || "BDT",
        order_id: receipt.orderNumber,
      }
    );
  }

  return {
    enabled,
    choice,
    changeConsent,
    manageConsent,
    initiateCheckout,
    getOrderTracking,
    purchase,
  };
}
