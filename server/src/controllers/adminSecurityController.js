import bcrypt from "bcryptjs";
import { z } from "zod";

import Admin from "../models/Admin.js";

import {
  COOKIE_NAME,
  createAdminToken,
  cookieOptions,
} from "../utils/auth.js";

const currentPasswordSchema = z.string()
  .min(1)
  .refine(
    value => Buffer.byteLength(value, "utf8") <= 72
  );

const passwordSchema = z.object({

  currentPassword: currentPasswordSchema,

  newPassword: z.string()
    .min(12)
    .refine(
      value => Buffer.byteLength(value, "utf8") <= 72
    )
    .refine(
      value => value.trim().length > 0
    ),

}).strict();

const revokeSchema = z.object({
  currentPassword: currentPasswordSchema,
}).strict();

async function loadAdmin(req) {

  return Admin.findOne({
    _id: req.admin._id,
    role: "superadmin",
    isActive: true,
    tokenVersion: req.admin.tokenVersion,
  }).select("+passwordHash +tokenVersion");

}

function accountFilter(admin) {

  return {
    _id: admin._id,
    role: "superadmin",
    isActive: true,
    tokenVersion: admin.tokenVersion,
    passwordHash: admin.passwordHash,
  };

}

export async function changeAdminPassword(
  req,
  res,
  next
) {

  try {

    const parsed =
      passwordSchema.safeParse(req.body);

    if (!parsed.success) {

      return res.status(400).json({
        success: false,
        message:
          "New password must contain at least 12 characters and cannot exceed 72 UTF-8 bytes.",
      });

    }

    const {
      currentPassword,
      newPassword,
    } = parsed.data;

    const admin = await loadAdmin(req);

    if (!admin) {

      return res.status(401).json({
        success: false,
        message: "Invalid or expired session",
      });

    }

    const valid = await bcrypt.compare(
      currentPassword,
      admin.passwordHash
    );

    if (!valid) {

      return res.status(403).json({
        success: false,
        message: "Current password is incorrect",
      });

    }

    if (
      await bcrypt.compare(
        newPassword,
        admin.passwordHash
      )
    ) {

      return res.status(400).json({
        success: false,
        message:
          "New password must differ from your current password.",
      });

    }

    const passwordHash = await bcrypt.hash(
      newPassword,
      12
    );

    const updated = await Admin.findOneAndUpdate(
      accountFilter(admin),
      {
        $set: { passwordHash },
        $inc: { tokenVersion: 1 },
      },
      {
        returnDocument: "after",
        runValidators: true,
      }
    ).select("+tokenVersion");

    if (!updated) {

      return res.status(409).json({
        success: false,
        message:
          "Account changed. Please sign in again.",
      });

    }

    res.cookie(
      COOKIE_NAME,
      createAdminToken(updated),
      {
        ...cookieOptions(),
        maxAge: 8 * 60 * 60 * 1000,
      }
    );

    return res.status(200).json({
      success: true,
      message:
        "Password changed successfully. Other sessions have been revoked.",
    });

  } catch (error) {

    next(error);

  }

}

export async function revokeAdminSessions(
  req,
  res,
  next
) {

  try {

    const parsed =
      revokeSchema.safeParse(req.body);

    if (!parsed.success) {

      return res.status(400).json({
        success: false,
        message: "Current password is required",
      });

    }

    const admin = await loadAdmin(req);

    if (!admin) {

      return res.status(401).json({
        success: false,
        message: "Invalid or expired session",
      });

    }

    const valid = await bcrypt.compare(
      parsed.data.currentPassword,
      admin.passwordHash
    );

    if (!valid) {

      return res.status(403).json({
        success: false,
        message: "Current password is incorrect",
      });

    }

    const result = await Admin.updateOne(
      accountFilter(admin),
      {
        $inc: { tokenVersion: 1 },
      }
    );

    if (result.modifiedCount !== 1) {

      return res.status(409).json({
        success: false,
        message:
          "Account changed. Please sign in again.",
      });

    }

    res.clearCookie(
      COOKIE_NAME,
      cookieOptions()
    );

    return res.status(200).json({
      success: true,
      message:
        "All login sessions have been revoked.",
    });

  } catch (error) {

    next(error);

  }

}
