import { createHash } from "node:crypto";

export function sha256(value) {
  return createHash("sha256")
    .update(String(value), "utf8")
    .digest("hex");
}

export function normalizePhone(value) {
  const digits = String(value || "")
    .replace(/[০-৯]/g, char =>
      String("০১২৩৪৫৬৭৮৯".indexOf(char))
    )
    .replace(/\D/g, "");

  if (/^01[3-9]\d{8}$/.test(digits)) {
    return `88${digits}`;
  }

  if (/^8801[3-9]\d{8}$/.test(digits)) {
    return digits;
  }

  return "";
}

function normalizeName(value) {
  return String(value || "")
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function validBrowserId(value) {
  return (
    typeof value === "string" &&
    value.length <= 500 &&
    /^fb\.\d+\.\d{10,13}\.[a-zA-Z0-9_-]+$/.test(value)
  );
}

export function buildMetaUserData({
  consent = false,
  customer = {},
  fbp = "",
  fbc = "",
  userAgent = "",
  ipAddress = "",
} = {}) {
  if (consent !== true) return null;

  const result = {};

  const phone = normalizePhone(customer.phone);

  if (phone) {
    result.ph = [sha256(phone)];
  }

  const name = normalizeName(customer.name);

  if (name) {
    const parts = name.split(" ");

    result.fn = [sha256(parts[0])];

    if (parts.length > 1) {
      result.ln = [
        sha256(parts[parts.length - 1]),
      ];
    }
  }

  result.country = [sha256("bd")];

  if (validBrowserId(fbp)) {
    result.fbp = fbp;
  }

  if (validBrowserId(fbc)) {
    result.fbc = fbc;
  }

  if (userAgent) {
    result.client_user_agent =
      String(userAgent).slice(0, 1024);
  }

  if (ipAddress) {
    result.client_ip_address =
      String(ipAddress).slice(0, 64);
  }

  return result;
}
