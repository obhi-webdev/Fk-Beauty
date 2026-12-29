import UploadSession from "../models/UploadSession.js";
import Admin from "../models/Admin.js";
import LandingPage from "../models/LandingPage.js";
import Order from "../models/Order.js";
import Media from "../models/Media.js";
import TrackingConfig from "../models/TrackingConfig.js";
import ConversionEvent from "../models/ConversionEvent.js";
import WorkspaceSettings from "../models/WorkspaceSettings.js";

import { connectDatabase } from "./database.js";

let initializationPromise = null;

export async function initializeDatabase() {

  await connectDatabase();

  if (!initializationPromise) {

    initializationPromise = Promise.all([

      Admin.init(),
      LandingPage.init(),
      Order.init(),
      Media.init(),
      TrackingConfig.init(),
      ConversionEvent.init(),
      WorkspaceSettings.init(),
      UploadSession.init(),

    ]).catch(error => {

      initializationPromise = null;

      throw error;

    });

  }

  await initializationPromise;

}
