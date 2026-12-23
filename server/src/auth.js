import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { body, validationResult } from "express-validator";
import { rateLimit } from "express-rate-limit";
import { config } from "./config.js";
import { User } from "./models.js";
import { demand, input, send } from "./http.js";

const cookie = "campusconnect_session";
const options = {
  httpOnly: true,
  secure: config.production,
  sameSite: "lax",
  path: "/",
};
const fields = "name email role department academicYear avatar preferences";
export function profile(user) {
  return {
    _id: user._id,
    ...Object.fromEntries(fields.split(" ").map((key) => [key, user[key]])),
  };
}
export async function identify(req, _res, next) {
  const token = req.cookies[cookie];
  if (token) {
    let payload;
    try {
      payload = jwt.verify(token, config.secret, {
        algorithms: ["HS256"],
        issuer: "campusconnect",
        audience: "campusconnect-web",
      });
    } catch {
      return next();
    }
    req.user = await User.findOne({ _id: payload.sub, disabled: false }).select(
      fields,
    );
  }
  next();
}
export function signedIn(req, _res, next) {
  demand(req.user, 401, "Sign in to continue.");
  next();
}
export const role =
  (...roles) =>
  (req, _res, next) => {
    demand(req.user, 401, "Sign in to continue.");
    demand(
      roles.includes(req.user.role),
      403,
      "You do not have permission to perform this action.",
    );
    next();
  };
function grant(res, user, status) {
  const token = jwt.sign({}, config.secret, {
    subject: String(user._id),
    expiresIn: "8h",
    issuer: "campusconnect",
    audience: "campusconnect-web",
    algorithm: "HS256",
  });
  res.cookie(cookie, token, { ...options, maxAge: 8 * 60 * 60 * 1000 });
  return send(res, profile(user), status);
}
export const auth = Router();
const credentials = [
  body("email")
    .isString()
    .bail()
    .trim()
    .isEmail()
    .isLength({ max: 254 })
    .toLowerCase(),
  body("password")
    .isString()
    .bail()
    .isLength({ min: 1, max: 72 })
    .custom((value) => Buffer.byteLength(value) <= 72),
];
function validate(req, _res, next) {
  demand(validationResult(req).isEmpty(), 400, "Enter valid account details.");
  next();
}
const limited = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: { message: "Too many attempts. Try again later." } },
});
auth.post(
  "/register",
  limited,
  ...credentials,
  body("name").isString().bail().trim().isLength({ min: 2, max: 100 }),
  validate,
  async (req, res) => {
    const { name, email, password } = req.body;
    demand(
      password.length >= 12,
      400,
      "Use a password with at least 12 characters.",
    );
    const user = await User.create({
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
      role: "student",
    });
    grant(res, user, 201);
  },
);
const fallback = bcrypt.hash("campusconnect-invalid-credentials", 12);
auth.post("/login", limited, ...credentials, validate, async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email, disabled: false }).select(
    "+passwordHash",
  );
  const match = await bcrypt.compare(
    password,
    user?.passwordHash || (await fallback),
  );
  demand(user && match, 401, "Email or password is incorrect.");
  grant(res, user, 200);
});
auth.post("/logout", (_req, res) => {
  res.clearCookie(cookie, options);
  send(res, null);
});
auth.get("/me", signedIn, (req, res) => send(res, profile(req.user)));
export const users = Router();
users.get("/me", signedIn, (req, res) => send(res, profile(req.user)));
users.patch("/me", signedIn, async (req, res) => {
  const patch = input(req.body, [
    "name",
    "department",
    "academicYear",
    "avatar",
    "preferences",
  ]);
  if (patch.preferences)
    patch.preferences = input(patch.preferences, ["theme"]);
  req.user.set(patch);
  await req.user.save();
  send(res, profile(req.user));
});
