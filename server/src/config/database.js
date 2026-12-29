import mongoose from "mongoose";

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI is not configured");
  }

  await mongoose.connect(uri, {
    dbName: process.env.MONGODB_DB_NAME
      || "moas_landing_studio",
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    maxPoolSize: 10,
  });

  console.log("PASS: MongoDB connected");
  console.log(`Database: ${mongoose.connection.name}`);

  return mongoose.connection;
}

export function getDatabaseStatus() {
  return mongoose.connection.readyState === 1
    ? "connected"
    : "disconnected";
}
