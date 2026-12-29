const initializedPixels = new Set();
const dispatchedEvents = new Set();

const allowedEvents = new Set([
  "PageView",
  "ViewContent",
  "InitiateCheckout",
  "Purchase",
]);

export function validPixelId(value) {
  return /^\d{5,30}$/.test(String(value || ""));
}

export function createEventId() {
  return crypto.randomUUID();
}

export function loadMetaPixel() {
  if (typeof window === "undefined") return false;

  if (typeof window.fbq === "function") {
    return true;
  }

  const fbq = function () {
    if (fbq.callMethod) {
      fbq.callMethod.apply(fbq, arguments);
    } else {
      fbq.queue.push(arguments);
    }
  };

  window.fbq = fbq;

  if (!window._fbq) {
    window._fbq = fbq;
  }

  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];

  const script = document.createElement("script");

  script.async = true;
  script.src =
    "https://connect.facebook.net/en_US/fbevents.js";

  script.id = "moas-meta-pixel";

  document.head.appendChild(script);

  return true;
}

export function initializePixel(pixelId) {
  pixelId = String(pixelId || "");

  if (!validPixelId(pixelId)) return false;

  if (!loadMetaPixel()) return false;

  if (!initializedPixels.has(pixelId)) {
    window.fbq(
      "set",
      "autoConfig",
      false,
      pixelId
    );

    window.fbq("init", pixelId);

    initializedPixels.add(pixelId);
  }

  return true;
}

export function trackMetaEvent({
  pixelId,
  eventName,
  eventId,
  data = {},
  consent = false,
}) {
  if (!consent) return false;

  if (!allowedEvents.has(eventName)) {
    return false;
  }

  if (!eventId || !validPixelId(pixelId)) {
    return false;
  }

  const key =
    `${pixelId}:${eventName}:${eventId}`;

  if (dispatchedEvents.has(key)) {
    return false;
  }

  if (!initializePixel(pixelId)) {
    return false;
  }

  window.fbq(
    "trackSingle",
    String(pixelId),
    eventName,
    data,
    { eventID: eventId }
  );

  dispatchedEvents.add(key);

  return true;
}

export function revokeMetaConsent() {
  if (typeof window.fbq === "function") {
    window.fbq("consent", "revoke");
  }
}

export function grantMetaConsent() {
  if (typeof window.fbq === "function") {
    window.fbq("consent", "grant");
  }
}
