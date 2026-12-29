import mongoose from "mongoose";
import Admin from "../models/Admin.js";

import {
  COOKIE_NAME,
  verifyAdminToken,
} from "../utils/auth.js";

export async function requireAdmin(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }

  let payload;

  try {
    payload = verifyAdminToken(token);

    if (
      typeof payload !== "object" ||
      !mongoose.isValidObjectId(payload.sub) ||
      payload.role !== "superadmin"
    ) {
      throw new Error("Invalid token");
    }

  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired session",
    });
  }

  try {
    const admin = await Admin.findById(payload.sub)
      .select("+tokenVersion");

    if (
      !admin ||
      !admin.isActive ||
      admin.role !== "superadmin" ||
      admin.tokenVersion !== payload.version
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired session",
      });
    }

    req.admin = admin;

    next();

  } catch (error) {
    next(error);
  }
}

export function requireTrustedOrigin(req, res, next) {
  const allowedOrigin = new URL(
    process.env.CLIENT_URL || "http://localhost:5173"
  ).origin;

  const origin = req.get("origin");

  if (origin !== allowedOrigin) {
    return res.status(403).json({
      success: false,
      message: "Untrusted request origin",
    });
  }

  next();
}
