import jwt from "jsonwebtoken";

export const COOKIE_NAME = "moas_landing_admin";

export function createAdminToken(admin) {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.length < 64) {
    throw new Error("Invalid JWT configuration");
  }

  return jwt.sign(
    {
      sub: admin._id.toString(),
      role: admin.role,
      version: admin.tokenVersion ?? 0,
    },
    secret,
    {
      algorithm: "HS256",
      expiresIn: "8h",
      issuer: "moas-landing-studio",
      audience: "moas-admin",
    }
  );
}

export function verifyAdminToken(token) {
  return jwt.verify(
    token,
    process.env.JWT_SECRET,
    {
      algorithms: ["HS256"],
      issuer: "moas-landing-studio",
      audience: "moas-admin",
    }
  );
}

export function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
  };
}
