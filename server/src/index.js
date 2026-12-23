import mongoose from "mongoose";
import app from "./app.js";
import { config, connect } from "./config.js";

try {
  await connect();
  await Promise.all(
    Object.values(mongoose.models).map((model) => model.init()),
  );
  const server = app.listen(
    config.port,
    config.production ? "0.0.0.0" : "127.0.0.1",
    () => {
      console.log(
        "CampusConnect API listening on port " +
          config.port +
          " with MongoDB connected",
      );
    },
  );
  server.on("error", (error) => {
    console.error(
      "CampusConnect could not bind port " + config.port,
      error.code,
    );
    process.exit(1);
  });
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => {
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
    });
} catch (error) {
  console.error(
    "CampusConnect startup failed:",
    error.name,
    error.code || "",
    "Check the configured local port, MongoDB connectivity, and server environment.",
  );
  process.exitCode = 1;
  await mongoose.disconnect();
}
