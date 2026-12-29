import {
  decryptTrackingToken,
} from "../utils/trackingEncryption.js";

const allowedEvents = new Set([
  "PageView",
  "ViewContent",
  "InitiateCheckout",
  "Purchase",
]);

export async function sendMetaConversion({
  config,
  event,
  fetchImpl = fetch,
}) {
  if (!config?.capiEnabled) {
    return {
      success: false,
      skipped: true,
      reason: "CAPI disabled",
    };
  }

  if (!/^\d{5,30}$/.test(config.pixelId || "")) {
    throw new Error("Invalid pixel configuration");
  }

  if (!config.encryptedAccessToken) {
    throw new Error("CAPI token missing");
  }

  if (!allowedEvents.has(event?.event_name)) {
    throw new Error("Unsupported conversion event");
  }

  if (!event.event_id || !event.user_data) {
    throw new Error("Invalid conversion event");
  }

  const version = process.env.META_GRAPH_API_VERSION;

  if (!/^v\d+\.\d+$/.test(version || "")) {
    throw new Error("Meta Graph API version not configured");
  }

  const token = decryptTrackingToken(
    config.encryptedAccessToken
  );

  const endpoint =
    `https://graph.facebook.com/${version}/${config.pixelId}/events`;

  const payload = {
    data: [event],
  };

  if (config.testMode) {
    if (!config.testEventCode) {
      throw new Error("Test event code missing");
    }

    payload.test_event_code =
      config.testEventCode;
  }

  let response;

  try {
    response = await fetchImpl(endpoint, {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },

      body: JSON.stringify(payload),

      signal: AbortSignal.timeout(10000),
    });

  } catch {
    return {
      success: false,
      retryable: true,
      reason: "Meta network request failed",
    };
  }

  const result = await response.json()
    .catch(() => ({}));

  if (
    !response.ok ||
    result.error ||
    Number(result.events_received) < 1 ||
    !Number.isFinite(Number(result.events_received))
  ) {
    return {
      success: false,

      retryable:
        response.status === 429 ||
        response.status >= 500 ||
        result.error?.is_transient === true,

      status: response.status,

      errorCode:
        Number(result.error?.code) || null,

      reason: "Meta rejected conversion event",
    };
  }

  return {
    success: true,

    eventsReceived:
      Number(result.events_received),
  };
}
