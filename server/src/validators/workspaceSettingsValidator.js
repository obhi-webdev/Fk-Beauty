import { z } from "zod";

const color = z.string()
  .regex(/^#[0-9a-fA-F]{6}$/);

const deliveryCharge = z.number()
  .finite()
  .min(0)
  .max(10000)
  .refine(
    value => Math.abs(
      value * 100 - Math.round(value * 100)
    ) < 0.00001,
    "Maximum two decimal places"
  );

const logoUrl = z.string()
  .max(2048)
  .refine(value => {
    if (!value) return true;

    try {
      const url = new URL(value);

      return url.protocol === "https:"
        && !url.username
        && !url.password;

    } catch {
      return false;
    }
  }, "Invalid HTTPS logo URL");

export const defaultWorkspaceSettings = {
  business: {
    name: "MOAS Landing Studio",
    logoUrl: "",
    email: "",
    phone: "",
    whatsapp: "",
    address: "",
  },

  delivery: {
    insideDhaka: 80,
    outsideDhaka: 130,
    freeDelivery: false,
  },

  design: {
    primaryColor: "#EA580C",
    secondaryColor: "#111827",
    backgroundColor: "#FFFFFF",
    fontFamily: "Hind Siliguri",
    template: "modern",
    buttonText: "এখনই অর্ডার করুন",
    stickyOrderButton: true,
  },

  orderForm: {
    enabled: true,
    heading: "অর্ডার করতে তথ্য দিন",
    allowQuantity: true,
    maxQuantity: 10,
    requireAddress: true,
    paymentMethod: "cod",
  },
};

export const workspaceSettingsSchema = z.object({

  business: z.object({
    name: z.string().trim().min(2).max(150),
    logoUrl,
    email: z.union([
      z.literal(""),
      z.string().trim().email().max(254),
    ]),
    phone: z.string().trim().max(30),
    whatsapp: z.string().trim().max(30),
    address: z.string().trim().max(500),
  }).strict(),

  delivery: z.object({
    insideDhaka: deliveryCharge,
    outsideDhaka: deliveryCharge,
    freeDelivery: z.boolean(),
  }).strict(),

  design: z.object({
    primaryColor: color,
    secondaryColor: color,
    backgroundColor: color,

    fontFamily: z.enum([
      "Hind Siliguri",
      "Inter",
      "Noto Sans Bengali",
      "Poppins",
    ]),

    template: z.enum([
      "classic",
      "modern",
      "minimal",
    ]),

    buttonText: z.string().trim().min(1).max(100),
    stickyOrderButton: z.boolean(),
  }).strict(),

  orderForm: z.object({
    enabled: z.boolean(),
    heading: z.string().trim().min(1).max(200),
    allowQuantity: z.boolean(),
    maxQuantity: z.number().int().min(1).max(100),
    requireAddress: z.boolean(),
    paymentMethod: z.literal("cod"),
  }).strict(),

}).strict();
