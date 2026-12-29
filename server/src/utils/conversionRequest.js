import { isIP } from "node:net";

export function getConversionRequestContext(req) {

  const rawIP = process.env.VERCEL === "1"
    ? req.get("x-vercel-forwarded-for")
    : req.socket?.remoteAddress;

  const candidate = String(rawIP || "").trim();

  return {
    userAgent: String(
      req.get("user-agent") || ""
    ).slice(0, 1024),

    ipAddress: isIP(candidate)
      ? candidate
      : "",
  };

}
