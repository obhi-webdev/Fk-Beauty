import { z } from "zod";

export const reservedSlugs = new Set([
  "admin",
  "api",
  "assets",
  "login",
  "logout",
  "checkout",
  "settings",
  "dashboard",
  "orders",
  "health",
  "robots",
  "sitemap",
]);

export const slugSchema = z.string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .refine(
    value => !reservedSlugs.has(value),
    "This URL is reserved"
  );

const mediaUrl = z.string()
  .max(2048)
  .url()
  .refine(value => {
    try {
      const url = new URL(value);

      return url.protocol === "https:"
        && !url.username
        && !url.password;
    } catch {
      return false;
    }
  }, "Only valid HTTPS media URLs are allowed");

const mediaSchema = z.object({
  type: z.enum(["image", "video"]),
  url: mediaUrl,
  alt: z.string().max(250).optional(),
}).strict();

const colorSchema = z.string()
  .regex(/^#[0-9a-fA-F]{6}$/);

const priceSchema = z.number()
  .finite()
  .min(0)
  .max(10000000)
  .refine(
    value => Math.abs(
      value * 100 - Math.round(value * 100)
    ) < 0.00001,
    "Maximum two decimal places"
  );

const sectionSchema = z.object({
  type: z.enum([
    "text",
    "image",
    "video",
    "features",
    "testimonial",
    "faq",
    "cta",
  ]),

  title: z.string().max(250).optional(),

  description: z.string().max(10000).optional(),

  media: z.array(mediaSchema).max(10).optional(),

  items: z.array(z.object({
    title: z.string().max(250),
    description: z.string().max(3000),
  }).strict()).max(30).optional(),

  enabled: z.boolean().optional(),
}).strict();

export const createLandingPageSchema = z.object({
  title: z.string().trim().min(2).max(200),
  slug: slugSchema,
}).strict();

export const updateLandingPageSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),

  slug: slugSchema.optional(),

  product: z.object({
    name: z.string().trim().max(250).optional(),
    sku: z.string().max(100).optional(),
    headline: z.string().max(300).optional(),
    description: z.string().max(10000).optional(),
    regularPrice: priceSchema.optional(),
    salePrice: priceSchema.optional(),
    media: z.array(mediaSchema).max(15).optional(),
  }).strict().optional(),

  sections: z.array(sectionSchema).max(40).optional(),

  design: z.object({
    primaryColor: colorSchema.optional(),
    secondaryColor: colorSchema.optional(),
    backgroundColor: colorSchema.optional(),

    fontFamily: z.enum([
      "Hind Siliguri",
      "Inter",
      "Noto Sans Bengali",
      "Poppins",
    ]).optional(),

    template: z.enum([
      "classic",
      "modern",
      "minimal",
    ]).optional(),

    buttonText: z.string().trim().min(1).max(100).optional(),

    stickyOrderButton: z.boolean().optional(),
  }).strict().optional(),

  delivery: z.object({
    insideDhaka: priceSchema.max(10000).optional(),
    outsideDhaka: priceSchema.max(10000).optional(),
    freeDelivery: z.boolean().optional(),
  }).strict().optional(),

  orderForm: z.object({
    enabled: z.boolean().optional(),
    heading: z.string().max(200).optional(),
    allowQuantity: z.boolean().optional(),
    maxQuantity: z.number().int().min(1).max(100).optional(),
    requireAddress: z.boolean().optional(),
    paymentMethod: z.literal("cod").optional(),
  }).strict().optional(),

  tracking: z.object({
    metaPixelId: z.string()
      .regex(/^$|^\d{5,30}$/)
      .optional(),

    enabled: z.boolean().optional(),
  }).strict().optional(),

  seo: z.object({
    title: z.string().max(200).optional(),
    description: z.string().max(500).optional(),
  }).strict().optional(),

  contact: z.object({
    logoUrl: z.union([
      z.literal(""),
      mediaUrl,
    ]).optional(),

    phone: z.string().max(30).optional(),
    whatsapp: z.string().max(30).optional(),
    businessName: z.string().max(150).optional(),
  }).strict().optional(),

}).strict().refine(
  value => Object.keys(value).length > 0,
  "No changes provided"
);
