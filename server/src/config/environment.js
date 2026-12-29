export function validateProductionEnvironment() {

  const production =
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL === "1";

  if (!production) {
    return true;
  }

  const required = [
    "MONGODB_URI",
    "MONGODB_DB_NAME",
    "JWT_SECRET",
    "CLIENT_URL",
    "IMAGEKIT_URL_ENDPOINT",
    "IMAGEKIT_PUBLIC_KEY",
    "IMAGEKIT_PRIVATE_KEY",
    "IMAGEKIT_FOLDER",
    "TRACKING_ENCRYPTION_KEY",
  ];

  const missing = required.filter(
    key => !process.env[key]?.trim()
  );

  if (missing.length) {
    throw new Error(
      `Missing environment variables: ${missing.join(", ")}`
    );
  }

  if (process.env.JWT_SECRET.length < 64) {
    throw new Error("Invalid JWT secret length");
  }

  if (
    !/^[a-fA-F0-9]{64}$/.test(
      process.env.TRACKING_ENCRYPTION_KEY
    )
  ) {
    throw new Error("Invalid tracking encryption key");
  }

  const clientUrl = new URL(
    process.env.CLIENT_URL
  );

  if (
    clientUrl.protocol !== "https:" ||
    clientUrl.username ||
    clientUrl.password ||
    clientUrl.origin !== process.env.CLIENT_URL
  ) {
    throw new Error("Invalid production CLIENT_URL");
  }

  const imagekitUrl = new URL(
    process.env.IMAGEKIT_URL_ENDPOINT
  );

  if (
    imagekitUrl.protocol !== "https:" ||
    imagekitUrl.username ||
    imagekitUrl.password
  ) {
    throw new Error("Invalid ImageKit endpoint");
  }

  if (
    process.env.VERCEL === "1" &&
    process.env.CAPI_WORKER_ENABLED !== "false"
  ) {
    throw new Error(
      "Continuous CAPI worker must be disabled on Vercel"
    );
  }

  return true;

}
