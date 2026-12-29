import { z } from "zod";

function normalizePhone(value) {
  const bangla = "০১২৩৪৫৬৭৮৯";

  return value
    .replace(/[০-৯]/g, digit =>
      String(bangla.indexOf(digit))
    )
    .replace(/[\s-]/g, "")
    .replace(/^(?:\+88|88)(?=01)/, "");
}

export const createOrderSchema = z.object({
  name: z.string()
    .trim()
    .min(2)
    .max(100),

  phone: z.string()
    .max(30)
    .transform(normalizePhone)
    .refine(
      value => /^01[3-9]\d{8}$/.test(value),
      "Invalid Bangladesh mobile number"
    ),

  address: z.string()
    .trim()
    .max(500)
    .default(""),

  note: z.string()
    .trim()
    .max(500)
    .default(""),

  quantity: z.number()
    .int()
    .min(1)
    .max(100)
    .default(1),

  deliveryArea: z.enum([
    "insideDhaka",
    "outsideDhaka",
  ]),

  idempotencyKey: z.string().uuid(),

  tracking: z.object({
    consent: z.boolean(),

    fbp: z.string()
      .max(500)
      .optional(),

    fbc: z.string()
      .max(500)
      .optional(),

  }).strict().optional(),


  source: z.object({
    utmSource: z.string().max(200).optional(),
    utmMedium: z.string().max(200).optional(),
    utmCampaign: z.string().max(200).optional(),
    utmContent: z.string().max(200).optional(),
  }).strict().optional(),

}).strict();

export const orderStatusSchema = z.object({
  status: z.enum([
    "pending",
    "confirmed",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
    "returned",
  ]),
}).strict();
