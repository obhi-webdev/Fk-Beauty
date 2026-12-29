import mongoose from "mongoose";

const uploadSessionSchema = new mongoose.Schema({

  sessionId: {
    type: String,
    required: true,
    unique: true,
    immutable: true,
  },

  admin: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Admin",
    required: true,
    immutable: true,
  },

  tokenVersion: {
    type: Number,
    required: true,
    immutable: true,
  },

  originalName: {
    type: String,
    required: true,
    maxlength: 255,
  },

  fileName: {
    type: String,
    required: true,
    immutable: true,
  },

  folder: {
    type: String,
    required: true,
    immutable: true,
  },

  filePath: {
    type: String,
    required: true,
    unique: true,
    immutable: true,
  },

  mimeType: {
    type: String,
    enum: [
      "image/jpeg",
      "image/png",
      "image/webp",
      "video/mp4",
    ],
    required: true,
  },

  size: {
    type: Number,
    required: true,
    min: 1,
    max: 50 * 1024 * 1024,
  },

  status: {
    type: String,
    enum: ["pending", "completed"],
    default: "pending",
  },

  fileId: {
    type: String,
    default: "",
  },

  media: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Media",
    default: null,
  },

  expiresAt: {
    type: Date,
    required: true,
  },

  purgeAt: {
    type: Date,
    required: true,
  },

}, {
  timestamps: true,
  versionKey: false,
  strict: "throw",
});

uploadSessionSchema.index(
  { purgeAt: 1 },
  { expireAfterSeconds: 0 }
);

uploadSessionSchema.index({
  admin: 1,
  status: 1,
  createdAt: -1,
});

export default mongoose.model(
  "UploadSession",
  uploadSessionSchema
);
