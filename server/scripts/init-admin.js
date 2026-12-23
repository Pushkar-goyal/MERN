import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connect } from "../src/config.js";
import { User } from "../src/models.js";

const {
  ADMIN_NAME: name,
  ADMIN_EMAIL: email,
  ADMIN_PASSWORD: password,
} = process.env;
if (
  !name?.trim() ||
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || "") ||
  !password ||
  password.length < 12 ||
  Buffer.byteLength(password) > 72
) {
  throw new Error(
    "Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD of 12 to 72 bytes.",
  );
}
try {
  await connect();
  await User.init();
  const result = await User.updateOne(
    { email: email.trim().toLowerCase() },
    {
      $setOnInsert: {
        name,
        email: email.trim().toLowerCase(),
        passwordHash: await bcrypt.hash(password, 12),
        role: "admin",
      },
    },
    { upsert: true, runValidators: true },
  );
  if (!result.upsertedCount)
    throw new Error(
      "That email already belongs to an account. Use a distinct address.",
    );
  console.log("Administrator account created.");
} finally {
  await mongoose.disconnect();
}
