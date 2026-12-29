import WorkspaceSettings from "../models/WorkspaceSettings.js";

import {
  defaultWorkspaceSettings,
  workspaceSettingsSchema,
} from "../validators/workspaceSettingsValidator.js";

export async function getWorkspaceSettings() {

  const record = await WorkspaceSettings
    .findOne({ key: "global" })
    .lean();

  if (!record) {
    return {
      configuration:
        structuredClone(defaultWorkspaceSettings),

      updatedAt: null,
    };
  }

  return {
    configuration:
      workspaceSettingsSchema.parse(
        record.configuration
      ),

    updatedAt: record.updatedAt,
  };
}

export async function saveWorkspaceSettings(
  configuration,
  adminId
) {
  const validated =
    workspaceSettingsSchema.parse(configuration);

  const record = await WorkspaceSettings
    .findOneAndUpdate(
      { key: "global" },

      {
        $set: {
          configuration: validated,
          updatedBy: adminId,
        },
      },

      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    )
    .lean();

  return {
    configuration: record.configuration,
    updatedAt: record.updatedAt,
  };
}

export async function getLandingPageDefaults() {

  const { configuration } =
    await getWorkspaceSettings();

  return {
    design: configuration.design,

    delivery: configuration.delivery,

    orderForm: configuration.orderForm,

    contact: {
      logoUrl: configuration.business.logoUrl || "",
      businessName: configuration.business.name,
      phone: configuration.business.phone,
      whatsapp: configuration.business.whatsapp,
    },
  };
}
