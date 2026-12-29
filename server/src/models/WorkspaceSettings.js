import mongoose from "mongoose";

import {
  workspaceSettingsSchema,
  defaultWorkspaceSettings,
} from "../validators/workspaceSettingsValidator.js";

const { Schema } = mongoose;

const workspaceSettingsModel = new Schema({

  key: {
    type: String,
    enum: ["global"],
    default: "global",
    required: true,
    unique: true,
    immutable: true,
  },

  configuration: {
    type: Schema.Types.Mixed,
    required: true,

    default: () =>
      structuredClone(defaultWorkspaceSettings),

    validate: {
      validator(value) {
        return workspaceSettingsSchema
          .safeParse(value).success;
      },

      message: "Invalid workspace configuration",
    },
  },

  updatedBy: {
    type: Schema.Types.ObjectId,
    ref: "Admin",
    default: null,
  },

}, {
  timestamps: true,
  versionKey: false,
  strict: "throw",
});

export default mongoose.model(
  "WorkspaceSettings",
  workspaceSettingsModel
);
