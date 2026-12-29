import mongoose from "mongoose";

const { Schema } = mongoose;

const mediaSchema = new Schema(
  {
    type: {
      type: String,
      enum: ["image", "video"],
      default: "image",
    },

    url: {
      type: String,
      required: true,
      maxlength: 2048,
      validate: {
        validator(value) {
          try {
            const url = new URL(value);
            return url.protocol === "https:"
              && !url.username
              && !url.password;
          } catch {
            return false;
          }
        },
        message: "Invalid media URL",
      },
    },

    alt: {
      type: String,
      trim: true,
      maxlength: 250,
      default: "",
    },
  },
  { _id: false }
);

const contentSectionSchema = new Schema(
  {
    type: {
      type: String,
      enum: [
        "text",
        "image",
        "video",
        "features",
        "testimonial",
        "faq",
        "cta",
      ],
      required: true,
    },

    title: {
      type: String,
      trim: true,
      maxlength: 250,
      default: "",
    },

    description: {
      type: String,
      maxlength: 10000,
      default: "",
    },

    media: {
      type: [mediaSchema],
      default: [],
    },

    items: {
      type: [{
        title: {
          type: String,
          maxlength: 250,
          default: "",
        },
        description: {
          type: String,
          maxlength: 3000,
          default: "",
        },
      }],
      default: [],
    },

    enabled: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: false }
);

const landingPageSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 100,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },

    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft",
      index: true,
    },

    product: {
      name: {
        type: String,
        trim: true,
        maxlength: 250,
        default: "",
      },

      sku: {
        type: String,
        trim: true,
        maxlength: 100,
        default: "",
      },

      headline: {
        type: String,
        maxlength: 300,
        default: "",
      },

      description: {
        type: String,
        maxlength: 10000,
        default: "",
      },

      regularPrice: {
        type: Number,
        min: 0,
        max: 10000000,
        default: 0,
      },

      salePrice: {
        type: Number,
        min: 0,
        max: 10000000,
        default: 0,
      },

      media: {
        type: [mediaSchema],
        default: [],
      },
    },

    sections: {
      type: [contentSectionSchema],
      default: [],
    },

    design: {
      primaryColor: {
        type: String,
        default: "#EA580C",
        match: /^#[0-9a-fA-F]{6}$/,
      },

      secondaryColor: {
        type: String,
        default: "#111827",
        match: /^#[0-9a-fA-F]{6}$/,
      },

      backgroundColor: {
        type: String,
        default: "#FFFFFF",
        match: /^#[0-9a-fA-F]{6}$/,
      },

      fontFamily: {
        type: String,
        enum: [
          "Hind Siliguri",
          "Inter",
          "Noto Sans Bengali",
          "Poppins",
        ],
        default: "Hind Siliguri",
      },

      template: {
        type: String,
        enum: ["classic", "modern", "minimal"],
        default: "modern",
      },

      buttonText: {
        type: String,
        maxlength: 100,
        default: "এখনই অর্ডার করুন",
      },

      stickyOrderButton: {
        type: Boolean,
        default: true,
      },
    },

    delivery: {
      insideDhaka: {
        type: Number,
        min: 0,
        max: 10000,
        default: 80,
      },

      outsideDhaka: {
        type: Number,
        min: 0,
        max: 10000,
        default: 130,
      },

      freeDelivery: {
        type: Boolean,
        default: false,
      },
    },

    orderForm: {
      enabled: {
        type: Boolean,
        default: true,
      },

      heading: {
        type: String,
        maxlength: 200,
        default: "অর্ডার করতে তথ্য দিন",
      },

      allowQuantity: {
        type: Boolean,
        default: true,
      },

      maxQuantity: {
        type: Number,
        min: 1,
        max: 100,
        default: 10,
        validate: Number.isInteger,
      },

      requireAddress: {
        type: Boolean,
        default: true,
      },

      paymentMethod: {
        type: String,
        enum: ["cod"],
        default: "cod",
      },
    },

    tracking: {
      metaPixelId: {
        type: String,
        default: "",
        match: /^$|^\d{5,30}$/,
      },

      enabled: {
        type: Boolean,
        default: false,
      },
    },

    seo: {
      title: {
        type: String,
        maxlength: 200,
        default: "",
      },

      description: {
        type: String,
        maxlength: 500,
        default: "",
      },
    },

    contact: {
      logoUrl: {
        type: String,
        trim: true,
        maxlength: 2048,
        default: "",
        validate: {
          validator(value) {
            if (!value) return true;

            try {
              const url = new URL(value);

              return url.protocol === "https:"
                && !url.username
                && !url.password;

            } catch {
              return false;
            }
          },
          message: "Invalid business logo URL",
        },
      },

      phone: {
        type: String,
        maxlength: 30,
        default: "",
      },

      whatsapp: {
        type: String,
        maxlength: 30,
        default: "",
      },

      businessName: {
        type: String,
        maxlength: 150,
        default: "",
      },
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
    },

    publishedAt: {
      type: Date,
      default: null,
    },
  },

  {
    timestamps: true,
    versionKey: false,
    strict: "throw",
  }
);

landingPageSchema.index({
  status: 1,
  createdAt: -1,
});

export default mongoose.model(
  "LandingPage",
  landingPageSchema
);
