const VERSION = 1;
const MAX_AGE = 180 * 86400000;

function storageKey(slug) {
  return `moas-marketing-consent:${slug}`;
}

export function getTrackingConsent(slug) {
  try {
    const raw = localStorage.getItem(
      storageKey(slug)
    );

    if (!raw) return null;

    const data = JSON.parse(raw);

    if (
      data.version !== VERSION ||
      !["granted", "denied"].includes(data.choice) ||
      !Number.isFinite(data.timestamp) ||
      Date.now() - data.timestamp > MAX_AGE ||
      data.timestamp > Date.now()
    ) {
      return null;
    }

    return data.choice;

  } catch {
    return null;
  }
}

export function saveTrackingConsent(slug, choice) {
  if (!["granted", "denied"].includes(choice)) {
    return false;
  }

  try {
    localStorage.setItem(
      storageKey(slug),
      JSON.stringify({
        version: VERSION,
        choice,
        timestamp: Date.now(),
      })
    );

    return true;

  } catch {
    return false;
  }
}

export function clearTrackingConsent(slug) {
  try {
    localStorage.removeItem(storageKey(slug));
  } catch {
    // Storage may be unavailable.
  }
}
