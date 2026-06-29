import mongoose from "mongoose";
import { env } from "./env.js";

let attemptedConnection = false;

export async function connectDatabase() {
  attemptedConnection = true;

  if (!env.MONGODB_URI) {
    console.warn("[database] MONGODB_URI is not set. Using in-memory demo store.");
    return false;
  }

  try {
    await mongoose.connect(env.MONGODB_URI, {
      autoIndex: env.NODE_ENV !== "production"
    });
    console.info(`[database] Connected to ${mongoose.connection.name}`);
    return true;
  } catch (error) {
    console.warn("[database] MongoDB connection failed. Using in-memory demo store.");
    console.warn(error instanceof Error ? error.message : error);
    return false;
  }
}

export function isDatabaseConnected() {
  return attemptedConnection && mongoose.connection.readyState === 1;
}
