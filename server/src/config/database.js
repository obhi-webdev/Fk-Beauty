import mongoose from "mongoose";

let connectionPromise = null;

export async function connectDatabase() {

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI is not configured");
  }

  connectionPromise = mongoose.connect(uri, {

    dbName: process.env.MONGODB_DB_NAME
      || "moas_landing_studio",

    serverSelectionTimeoutMS: 10000,

    connectTimeoutMS: 10000,

    maxPoolSize: process.env.VERCEL === "1"
      ? 5
      : 10,

    minPoolSize: 0,

    maxIdleTimeMS: 60000,

  }).then(() => {

    console.log("PASS: MongoDB connected");

    console.log(
      `Database: ${mongoose.connection.name}`
    );

    return mongoose.connection;

  }).finally(() => {

    connectionPromise = null;

  });

  return connectionPromise;

}

export function getDatabaseStatus() {

  return mongoose.connection.readyState === 1
    ? "connected"
    : "disconnected";

}
