import WorkspaceSettings from "./models/WorkspaceSettings.js";
import adminSettingsRoutes from "./routes/adminSettingsRoutes.js";
import adminOverviewRoutes from "./routes/adminOverviewRoutes.js";
import adminAnalyticsRoutes from "./routes/adminAnalyticsRoutes.js";
import { startConversionWorker, stopConversionWorker } from "./services/conversionWorker.js";
import ConversionEvent from "./models/ConversionEvent.js";
import TrackingConfig from "./models/TrackingConfig.js";
import adminTrackingRoutes from "./routes/adminTrackingRoutes.js";
import Media from "./models/Media.js";
import adminMediaRoutes from "./routes/adminMediaRoutes.js";
import adminOrderRoutes from "./routes/adminOrderRoutes.js";
import Order from "./models/Order.js";
import publicPageRoutes from "./routes/publicPageRoutes.js";
import adminPageRoutes from "./routes/adminPageRoutes.js";
import adminAuthRoutes from "./routes/adminAuthRoutes.js";
import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";

import {
  connectDatabase,
  getDatabaseStatus,
} from "./config/database.js";

dotenv.config({ quiet: true });

const app = express();

const PORT = Number(process.env.PORT || 5001);

const CLIENT_URL =
  process.env.CLIENT_URL || "http://localhost:5173";

app.disable("x-powered-by");

app.use(helmet());

app.use(cors({
  origin: CLIENT_URL,
  credentials: true,
}));

app.use(express.json({
  limit: "1mb",
}));

app.use(express.urlencoded({
  extended: true,
  limit: "1mb",
}));

app.use(cookieParser());

app.get("/api/health", (req, res) => {
  const database = getDatabaseStatus();
  const healthy = database === "connected";

  res.status(healthy ? 200 : 503).json({
    success: healthy,
    service: "MOAS Landing Studio API",
    status: healthy ? "running" : "degraded",
    database,
    environment: process.env.NODE_ENV || "development",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/admin/auth", adminAuthRoutes);

app.use("/api/admin/pages", adminPageRoutes);
app.use("/api/admin/tracking", adminTrackingRoutes);
app.use("/api/admin/media", adminMediaRoutes);
app.use("/api/admin/orders", adminOrderRoutes);
app.use("/api/admin/analytics", adminAnalyticsRoutes);
app.use("/api/admin/overview", adminOverviewRoutes);
app.use("/api/admin/settings", adminSettingsRoutes);

app.use("/api/public/pages", publicPageRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found",
  });
});

app.use((err, req, res, next) => {
  console.error("Request error:", err.name);

  if (res.headersSent) {
    return next(err);
  }

  const status = err.status === 400
    ? 400
    : err.status === 413
    ? 413
    : 500;

  res.status(status).json({
    success: false,
    message: status === 400
      ? "Invalid request"
      : status === 413
      ? "Request too large"
      : "Internal server error",
  });
});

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
