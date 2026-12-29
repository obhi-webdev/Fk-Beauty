import mongoose from "mongoose";

const { Schema } = mongoose;

const conversionEventSchema = new Schema(
  {
    landingPage: {
      type: Schema.Types.ObjectId,
      ref: "LandingPage",
      required: true,
      index: true,
    },

    order: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      default: null,
    },

    pixelId: {
      type: String,
      required: true,
    },

    eventId: {
      type: String,
      required: true,
      maxlength: 150,
    },

    eventName: {
      type: String,
      enum: [
        "PageView",
        "ViewContent",
        "InitiateCheckout",
        "Purchase",
      ],
      required: true,
    },

    eventTime: {
      type: Date,
      default: Date.now,
    },

    status: {
      type: String,
      enum: [
        "pending",
        "processing",
        "sent",
        "failed",
        "skipped",
      ],
      default: "pending",
      index: true,
    },

    value: {
      type: Number,
      min: 0,
      default: 0,
    },

    currency: {
      type: String,
      default: "BDT",
    },

    attempts: {
      type: Number,
      default: 0,
    },

    nextRetryAt: {
      type: Date,
      default: Date.now,
    },

    sentAt: {
      type: Date,
      default: null,
    },

    lastError: {
      type: String,
      maxlength: 500,
      default: "",
    },

    configRevision: {
      type: Date,
      default: null,
    },

    testMode: {
      type: Boolean,
      default: false,
    },

    consentAt: {
      type: Date,
      default: null,
    },

    lockedUntil: {
      type: Date,
      default: null,
    },

    lockId: {
      type: String,
      default: "",
    },

    eventSourceUrl: {
      type: String,
      maxlength: 2048,
      default: "",
    },

    userData: {
      type: Schema.Types.Mixed,
      default: null,
      select: false,
    },

    customData: {
      type: Schema.Types.Mixed,
      default: null,
    },

    expiresAt: {
      type: Date,
      default: () =>
        new Date(Date.now() + 30 * 86400000),
    },
  },

  {
    timestamps: true,
    versionKey: false,
    strict: "throw",
  }
);

conversionEventSchema.index(
  {
    pixelId: 1,
    eventName: 1,
    eventId: 1,
  },
  {
    unique: true,
  }
);

conversionEventSchema.index({
  status: 1,
  nextRetryAt: 1,
});

conversionEventSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

conversionEventSchema.index({
  status: 1,
  lockedUntil: 1,
});

conversionEventSchema.index({
  testMode: 1,
  eventTime: -1,
});

conversionEventSchema.index({
  landingPage: 1,
  testMode: 1,
  eventTime: -1,
});

export default mongoose.model(
  "ConversionEvent",
  conversionEventSchema
);
