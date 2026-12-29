import {
  validateProductionEnvironment,
} from "../server/src/config/environment.js";

import {
  initializeDatabase,
} from "../server/src/config/initialize.js";

let appPromise = null;

async function getApplication() {

  if (!appPromise) {

    appPromise = import(
      "../server/src/app.js"
    ).then(module => module.default)
      .catch(error => {

        appPromise = null;

        throw error;

      });

  }

  return appPromise;

}

export default async function handler(req, res) {

  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  try {

    validateProductionEnvironment();

    await initializeDatabase();

    const app = await getApplication();

    return app(req, res);

  } catch (error) {

    console.error(
      "API initialization failed:",
      error.name
    );

    if (!res.headersSent) {

      res.statusCode = 503;

      res.setHeader(
        "Content-Type",
        "application/json"
      );

      return res.end(JSON.stringify({
        success: false,
        message: "Service temporarily unavailable",
      }));

    }

    if (!res.writableEnded) {
      res.end();
    }

  }

}
