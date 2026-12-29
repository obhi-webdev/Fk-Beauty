import {
  getWorkspaceSettings,
  saveWorkspaceSettings,
} from "../services/workspaceSettings.js";

import {
  workspaceSettingsSchema,
} from "../validators/workspaceSettingsValidator.js";

export async function getSettings(req, res, next) {
  try {

    const settings = await getWorkspaceSettings();

    return res.json({
      success: true,
      ...settings,
    });

  } catch (error) {
    return next(error);
  }
}

export async function updateSettings(req, res, next) {
  try {

    const parsed =
      workspaceSettingsSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid workspace settings",

        errors: parsed.error.issues.map(issue => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const settings = await saveWorkspaceSettings(
      parsed.data,
      req.admin._id
    );

    return res.json({
      success: true,
      message: "Workspace settings saved",
      ...settings,
    });

  } catch (error) {
    return next(error);
  }
}
