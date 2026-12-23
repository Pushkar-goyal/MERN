import express from "express";
import mongoose from "mongoose";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import { auth, identify, role, signedIn, users } from "./auth.js";
import { clubs, events, myEvents } from "./campus.js";
import { calendar, planner, resources } from "./academics.js";
import { announcements, lost, notifications } from "./community.js";
import { admin, contact, coordinatorOverview, dashboard } from "./overview.js";
import { demand, errorHandler, send } from "./http.js";

const app = express();
const api = express.Router();
if (config.production) app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        imgSrc: ["'self'", "data:", "https:"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        upgradeInsecureRequests: config.production ? [] : null,
      },
    },
  }),
);
api.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
api.use(cors({ origin: config.origin, credentials: true }));
api.use(
  rateLimit({
    windowMs: 60_000,
    limit: 240,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: { message: "Too many requests. Please retry shortly." } },
  }),
);
api.use(express.json({ limit: "32kb" }), cookieParser());
api.use((req, _res, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.get("Origin");
    demand(
      req.get("Sec-Fetch-Site") !== "cross-site" &&
        (!origin || origin === config.origin),
      403,
      "Request origin is not allowed.",
    );
  }
  next();
});
api.get("/health", (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  send(
    res,
    {
      status: ready ? "ok" : "unavailable",
      database: ready ? "connected" : "disconnected",
    },
    ready ? 200 : 503,
  );
});
api.use(identify);
api.use("/auth", auth);
api.use("/users", users);
api.get("/users/me/events", signedIn, myEvents);
api.get("/dashboard", signedIn, dashboard);
api.get(
  "/coordinator/stats",
  role("admin", "coordinator"),
  coordinatorOverview,
);
api.get("/calendar", signedIn, calendar);
api.use("/clubs", clubs);
api.use("/events", events);
api.use("/resources", resources);
api.use("/assignments", planner);
api.use("/lost-found", lost);
api.use("/announcements", announcements);
api.use("/notifications", notifications);
api.use("/admin", admin);
api.post(
  "/contact",
  rateLimit({
    windowMs: 60000,
    limit: 8,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  }),
  contact,
);
api.use((_req, res) =>
  res.status(404).json({ error: { message: "API route not found." } }),
);
app.use("/api/v1", api);
app.use("/api", (_req, res) =>
  res.status(404).json({ error: { message: "API route not found." } }),
);
const dist = fileURLToPath(new URL("../../client/dist/", import.meta.url));
if (existsSync(dist + "index.html")) {
  app.use(express.static(dist));
  app.get("/{*path}", (_req, res) => res.sendFile(dist + "index.html"));
}
app.use(errorHandler);
export default app;
