import bcrypt from "bcryptjs";
import { z } from "zod";

import Admin from "../models/Admin.js";

import {
  COOKIE_NAME,
  createAdminToken,
  cookieOptions,
} from "../utils/auth.js";

const dummyHash = bcrypt.hashSync(
  "invalid-account-placeholder",
  12
);

const loginSchema = z.object({
  email: z.string()
    .trim()
    .email()
    .max(254)
    .transform(value => value.toLowerCase()),

  password: z.string()
    .min(1)
    .refine(
      value => Buffer.byteLength(value, "utf8") <= 72
    ),
});

function publicAdmin(admin) {
  return {
    id: admin._id.toString(),
    name: admin.name,
    email: admin.email,
    role: admin.role,
    lastLoginAt: admin.lastLoginAt,
  };
}

export async function loginAdmin(req, res, next) {
  try {
    const parsed = loginSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid email or password format",
      });
    }

    const { email, password } = parsed.data;

    const admin = await Admin.findOne({ email })
      .select("+passwordHash +tokenVersion");

    const passwordValid = await bcrypt.compare(
      password,
      admin?.passwordHash || dummyHash
    );

    if (
      !admin ||
      !passwordValid ||
      !admin.isActive ||
      admin.role !== "superadmin"
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const authenticatedAdmin = await Admin.findOneAndUpdate(
      {
        _id: admin._id,
        email: admin.email,
        passwordHash: admin.passwordHash,
        tokenVersion: admin.tokenVersion,
        isActive: true,
        role: "superadmin",
      },
      {
        $set: {
          lastLoginAt: new Date(),
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      }
    ).select("+tokenVersion");

    if (!authenticatedAdmin) {
      return res.status(401).json({
        success: false,
        message: "Account changed. Please sign in again.",
      });
    }

    const token = createAdminToken(authenticatedAdmin);

    res.cookie(COOKIE_NAME, token, {
      ...cookieOptions(),
      maxAge: 8 * 60 * 60 * 1000,
    });

    res.set("Cache-Control", "no-store");

    return res.status(200).json({
      success: true,
      message: "Login successful",
      admin: publicAdmin(authenticatedAdmin),
    });

  } catch (error) {
    next(error);
  }
}

export function getCurrentAdmin(req, res) {
  res.set("Cache-Control", "no-store");

  return res.status(200).json({
    success: true,
    admin: publicAdmin(req.admin),
  });
}

export async function logoutAdmin(req, res, next) {
  try {
    await Admin.updateOne(
      {
        _id: req.admin._id,
        tokenVersion: req.admin.tokenVersion,
        isActive: true,
        role: "superadmin",
      },
      { $inc: { tokenVersion: 1 } }
    );

    res.clearCookie(COOKIE_NAME, cookieOptions());

    res.set("Cache-Control", "no-store");

    return res.status(200).json({
      success: true,
      message: "Logout successful",
    });

  } catch (error) {
    next(error);
  }
}
