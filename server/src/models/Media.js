import mongoose from "mongoose";

const { Schema } = mongoose;

const mediaSchema = new Schema(
  {
    fileId: {
      type: String,
      required: true,
      unique: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },

    originalName: {
      type: String,
      required: true,
      maxlength: 255,
    },

    url: {
      type: String,
      required: true,
      maxlength: 2048,
    },

    thumbnailUrl: {
      type: String,
      default: "",
    },

    filePath: {
      type: String,
      default: "",
    },

    type: {
      type: String,
      enum: ["image", "video"],
      required: true,
      index: true,
    },

    mimeType: {
      type: String,
      required: true,
    },

    size: {
      type: Number,
      required: true,
      min: 0,
    },

    width: {
      type: Number,
      default: 0,
    },

    height: {
      type: Number,
      default: 0,
    },

    alt: {
      type: String,
      maxlength: 250,
      default: "",
    },

    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
    },
  },

  {
    timestamps: true,
    versionKey: false,
    strict: "throw",
  }
);

mediaSchema.index({
  createdAt: -1,
});

mediaSchema.index({
  type: 1,
  createdAt: -1,
});

export default mongoose.model(
  "Media",
  mediaSchema
);
