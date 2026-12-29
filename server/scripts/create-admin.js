import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { z } from "zod";

import Admin from "../src/models/Admin.js";
import { connectDatabase } from "../src/config/database.js";

dotenv.config({ quiet: true });

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string()
    .min(12)
    .refine(
      value => Buffer.byteLength(value, "utf8") <= 72,
      "Password exceeds bcrypt byte limit"
    ),
});

try {
  let input = "";

  for await (const chunk of process.stdin) {
    input += chunk;
  }

  const parsed = schema.safeParse(JSON.parse(input));

  if (!parsed.success) {
    console.error("ERROR: Invalid admin credentials");
    process.exitCode = 1;
  } else {
    const { name, email, password } = parsed.data;

    await connectDatabase();
    await Admin.init();

    const existingAdmin = await Admin.findOne();

    if (existingAdmin) {
      console.error("ERROR: An admin account already exists");
      console.error("No account was modified");
      process.exitCode = 1;
    } else {
      const passwordHash = await bcrypt.hash(password, 12);

      const admin = await Admin.create({
        name,
        email: email.toLowerCase(),
        passwordHash,
        role: "superadmin",
        isActive: true,
      });

      console.log("PASS: Super Admin account created");
      console.log("Name:", admin.name);
      console.log("Email:", admin.email);
      console.log("Role:", admin.role);
      console.log("PASS: Password securely hashed");
    }
  }

} catch (error) {
  console.error("FAIL:", error.name);
  process.exitCode = 1;

} finally {
  await mongoose.disconnect();
}
