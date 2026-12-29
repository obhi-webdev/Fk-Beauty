import mongoose from "mongoose";

const { Schema } = mongoose;

const orderSchema = new Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
    },

    landingPage: {
      type: Schema.Types.ObjectId,
      ref: "LandingPage",
      required: true,
      index: true,
    },

    pageTitle: {
      type: String,
      required: true,
    },

    pageSlug: {
      type: String,
      required: true,
    },

    customer: {
      name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100,
      },

      phone: {
        type: String,
        required: true,
        match: /^01[3-9]\d{8}$/,
      },

      address: {
        type: String,
        trim: true,
        maxlength: 500,
        default: "",
      },

      note: {
        type: String,
        maxlength: 500,
        default: "",
      },
    },

    product: {
      name: {
        type: String,
        required: true,
      },

      sku: {
        type: String,
        default: "",
      },

      unitPrice: {
        type: Number,
        required: true,
        min: 0,
      },

      quantity: {
        type: Number,
        required: true,
        min: 1,
        max: 100,
        validate: Number.isInteger,
      },
    },

    delivery: {
      area: {
        type: String,
        enum: ["insideDhaka", "outsideDhaka"],
        required: true,
      },

      charge: {
        type: Number,
        required: true,
        min: 0,
      },
    },

    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },

    total: {
      type: Number,
      required: true,
      min: 0,
    },

    currency: {
      type: String,
      enum: ["BDT"],
      default: "BDT",
    },

    paymentMethod: {
      type: String,
      enum: ["cod"],
      default: "cod",
    },

    paymentStatus: {
      type: String,
      enum: ["unpaid", "paid", "refunded"],
      default: "unpaid",
    },

    status: {
      type: String,
      enum: [
        "pending",
        "confirmed",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
        "returned",
      ],
      default: "pending",
      index: true,
    },

    idempotencyKey: {
      type: String,
      required: true,
      select: false,
      immutable: true,
    },

    requestHash: {
      type: String,
      required: true,
      select: false,
      immutable: true,
    },

    source: {
      utmSource: {
        type: String,
        maxlength: 200,
        default: "",
      },

      utmMedium: {
        type: String,
        maxlength: 200,
        default: "",
      },

      utmCampaign: {
        type: String,
        maxlength: 200,
        default: "",
      },

      utmContent: {
        type: String,
        maxlength: 200,
        default: "",
      },
    },
  },

  {
    timestamps: true,
    versionKey: false,
    strict: "throw",
  }
);

orderSchema.index(
  {
    landingPage: 1,
    idempotencyKey: 1,
  },
  {
    unique: true,
  }
);

orderSchema.index({
  status: 1,
  createdAt: -1,
});

orderSchema.index({
  landingPage: 1,
  createdAt: -1,
});

orderSchema.index({ createdAt: -1 });

export default mongoose.model("Order", orderSchema);
