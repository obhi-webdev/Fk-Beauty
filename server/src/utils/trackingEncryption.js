import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";

function getKey() {
  const key = process.env.TRACKING_ENCRYPTION_KEY;

  if (!key || !/^[a-f0-9]{64}$/i.test(key)) {
    throw new Error("Invalid tracking encryption key");
  }

  return Buffer.from(key, "hex");
}

export function encryptTrackingToken(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("Invalid tracking token");
  }

  const iv = randomBytes(12);

  const cipher = createCipheriv(
    "aes-256-gcm",
    getKey(),
    iv
  );

  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);

  return [
    "v1",
    iv.toString("hex"),
    cipher.getAuthTag().toString("hex"),
    encrypted.toString("hex"),
  ].join(":");
}

export function decryptTrackingToken(value) {
  const [version, iv, tag, encrypted] =
    value.split(":");

  if (version !== "v1" || !iv || !tag || !encrypted) {
    throw new Error("Invalid encrypted token");
  }

  const decipher = createDecipheriv(
    "aes-256-gcm",
    getKey(),
    Buffer.from(iv, "hex")
  );

  decipher.setAuthTag(
    Buffer.from(tag, "hex")
  );

  return Buffer.concat([
    decipher.update(
      Buffer.from(encrypted, "hex")
    ),
    decipher.final(),
  ]).toString("utf8");
}
