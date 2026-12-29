import dotenv from "dotenv";
import WorkspaceSettings from "./models/WorkspaceSettings.js";
import { startConversionWorker, stopConversionWorker } from "./services/conversionWorker.js";
import ConversionEvent from "./models/ConversionEvent.js";
import TrackingConfig from "./models/TrackingConfig.js";
import Media from "./models/Media.js";
import Order from "./models/Order.js";
import mongoose from "mongoose";
import { connectDatabase } from "./config/database.js";

dotenv.config({ quiet: true });

const { default: app } = await import("./app.js");

const PORT = Number(process.env.PORT || 5001);

let server;
let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;

  shuttingDown = true;

  console.log(`Shutdown requested: ${signal}`);

  const timeout = setTimeout(() => {
    process.exit(1);
  }, 10000);

  timeout.unref();

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }

    await stopConversionWorker();
    await mongoose.disconnect();

    clearTimeout(timeout);

    console.log("PASS: Graceful shutdown complete");

    process.exit(0);

  } catch (error) {
    console.error("Shutdown failed:", error.name);
    process.exit(1);
  }
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

async function startServer() {
  try {
    await connectDatabase();
    await WorkspaceSettings.init();
    await ConversionEvent.init();
    await TrackingConfig.init();
    await Media.init();
    await Order.init();
    startConversionWorker();

    server = app.listen(PORT, () => {
      console.log("MOAS Landing Studio API running");
      console.log(`http://localhost:${PORT}`);
    });

    server.on("error", async (error) => {
      console.error("Server error:", error.code || error.name);
      await mongoose.disconnect();
      process.exit(1);
    });

  } catch (error) {
    console.error("Startup failed:", error.name);
    await mongoose.disconnect();
    process.exit(1);
  }
}

startServer();
