import bcrypt from "bcryptjs";
import { z } from "zod";

import Admin from "../models/Admin.js";

import {
  COOKIE_NAME,
  createAdminToken,
  cookieOptions,
} from "../utils/auth.js";

const profileSchema = z.object({

  name: z.string()
    .trim()
    .min(2)
    .max(100),

  email: z.string()
    .trim()
    .email()
    .max(254)
    .transform(value => value.toLowerCase()),

  currentPassword: z.string()
    .min(1)
    .refine(
      value => Buffer.byteLength(value, "utf8") <= 72
    ),

}).strict();

export async function updateAdminProfile(req, res, next) {

  try {

    const parsed = profileSchema.safeParse(req.body);

    if (!parsed.success) {

      return res.status(400).json({
        success: false,
        message: "Invalid profile information",
      });

    }

    const {
      name,
      email,
      currentPassword,
    } = parsed.data;

    const admin = await Admin.findOne({
      _id: req.admin._id,
      role: "superadmin",
      isActive: true,
      tokenVersion: req.admin.tokenVersion,
    }).select("+passwordHash +tokenVersion");

    if (!admin) {

      return res.status(401).json({
        success: false,
        message: "Invalid or expired session",
      });

    }

    const passwordValid = await bcrypt.compare(
      currentPassword,
      admin.passwordHash
    );

    if (!passwordValid) {

      return res.status(403).json({
        success: false,
        message: "Current password is incorrect",
      });

    }

    const emailChanged = email !== admin.email;

    const changes = {
      $set: {
        name,
        email,
      },
    };

    if (emailChanged) {

      changes.$inc = {
        tokenVersion: 1,
      };

    }

    const updated = await Admin.findOneAndUpdate(
      {
        _id: admin._id,
        role: "superadmin",
        isActive: true,
        tokenVersion: admin.tokenVersion,
        passwordHash: admin.passwordHash,
        updatedAt: admin.updatedAt,
      },
      changes,
      {
        returnDocument: "after",
        runValidators: true,
      }
    ).select("+tokenVersion");

    if (!updated) {

      return res.status(409).json({
        success: false,
        message: "Account changed. Please refresh and try again.",
      });

    }

    if (emailChanged) {

      res.cookie(
        COOKIE_NAME,
        createAdminToken(updated),
        {
          ...cookieOptions(),
          maxAge: 8 * 60 * 60 * 1000,
        }
      );

    }

    res.set("Cache-Control", "no-store");

    return res.status(200).json({

      success: true,

      message: "Profile updated successfully",

      admin: {
        id: updated._id.toString(),
        name: updated.name,
        email: updated.email,
        role: updated.role,
        lastLoginAt: updated.lastLoginAt,
      },

    });

  } catch (error) {

    if (error.code === 11000) {

      return res.status(409).json({
        success: false,
        message: "Email address is already in use",
      });

    }

    next(error);

  }

}
