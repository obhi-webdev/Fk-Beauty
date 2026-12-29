import ImageKit from "@imagekit/nodejs";

let instance = null;

export function getImageKit() {
  const privateKey =
    process.env.IMAGEKIT_PRIVATE_KEY;

  if (!privateKey) {
    throw new Error(
      "ImageKit private key is not configured"
    );
  }

  if (!instance) {
    instance = new ImageKit({
      privateKey,
    });
  }

  return instance;
}

export function getImageKitFolder() {
  return (
    process.env.IMAGEKIT_FOLDER ||
    "/moas-landing-studio"
  ).replace(/\/+$/, "");
}

export function getImageKitEndpoint() {
  return (
    process.env.IMAGEKIT_URL_ENDPOINT || ""
  ).replace(/\/+$/, "");
}
