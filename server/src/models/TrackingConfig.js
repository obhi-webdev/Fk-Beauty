import mongoose from "mongoose";

const { Schema } = mongoose;

const trackingConfigSchema = new Schema(
  {
    landingPage: {
      type: Schema.Types.ObjectId,
      ref: "LandingPage",
      required: true,
      unique: true,
    },

    pixelId: {
      type: String,
      required: true,
      match: /^\d{5,30}$/,
    },

    capiEnabled: {
      type: Boolean,
      default: false,
    },

    encryptedAccessToken: {
      type: String,
      default: "",
      select: false,
    },

    testEventCode: {
      type: String,
      maxlength: 100,
      default: "",
    },

    trackingMode: {
      type: String,
      enum: ["consent_first", "direct_authorized"],
      default: "consent_first",
    },

    testMode: {
      type: Boolean,
      default: false,
    },

    events: {
      pageView: {
        type: Boolean,
        default: true,
      },

      viewContent: {
        type: Boolean,
        default: true,
      },

      initiateCheckout: {
        type: Boolean,
        default: true,
      },

      purchase: {
        type: Boolean,
        default: true,
      },
    },

    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
    },
  },

  {
    timestamps: true,
    versionKey: false,
    strict: "throw",

    toJSON: {
      transform(doc, ret) {
        delete ret.encryptedAccessToken;
        return ret;
      },
    },
  }
);

export default mongoose.model(
  "TrackingConfig",
  trackingConfigSchema
);
