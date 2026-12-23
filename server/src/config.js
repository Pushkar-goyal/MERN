import dotenv from "dotenv";
import mongoose from "mongoose";

dotenv.config({ path: new URL("../.env", import.meta.url), quiet: true });
export const config = {
  port: Number(process.env.PORT || 5000),
  origin: process.env.CLIENT_ORIGIN || "http://127.0.0.1:5173",
  mongo: process.env.MONGODB_URI,
  secret: process.env.JWT_SECRET,
  production: process.env.NODE_ENV === "production",
};
export async function connect() {
  if (!config.mongo || Buffer.byteLength(config.secret || "") < 32) {
    throw new Error(
      "Set MONGODB_URI and a JWT_SECRET of at least 32 bytes in server/.env.",
    );
  }
  await mongoose.connect(config.mongo, { serverSelectionTimeoutMS: 5000 });
}
