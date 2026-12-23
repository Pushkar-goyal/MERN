import mongoose from "mongoose";

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export function demand(condition, status, message) {
  if (!condition) throw new HttpError(status, message);
}
export const send = (res, data, status = 200) =>
  res.status(status).json({ data });
export async function lookup(Model, id, query = {}) {
  demand(mongoose.isObjectIdOrHexString(id), 404, "Record not found.");
  const record = await Model.findOne({ _id: id, ...query });
  demand(record, 404, "Record not found.");
  return record;
}
export const same = (left, right) =>
  Boolean(left && right && String(left) === String(right));
export function input(body, allowed) {
  demand(
    body && typeof body === "object" && !Array.isArray(body),
    400,
    "Send a JSON object.",
  );
  return Object.fromEntries(
    allowed
      .filter((key) => Object.hasOwn(body, key))
      .map((key) => [key, body[key]]),
  );
}
export async function page(Model, req, query, options = {}) {
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(req.query.limit, 10) || 30),
  );
  const number = Math.min(
    100000,
    Math.max(1, Number.parseInt(req.query.page, 10) || 1),
  );
  const sort = options.sort || { createdAt: -1, _id: -1 };
  const rows = Model.find(query)
    .sort(sort)
    .skip((number - 1) * limit)
    .limit(limit);
  if (options.select) rows.select(options.select);
  if (options.populate) rows.populate(options.populate);
  const [items, total] = await Promise.all([
    rows.lean(),
    Model.countDocuments(query),
  ]);
  return { items, total, page: number, limit };
}
export function filters(req, fields, searched) {
  const query = {};
  for (const field of fields)
    if (typeof req.query[field] === "string" && req.query[field])
      query[field] = req.query[field].slice(0, 100);
  if (typeof req.query.search === "string" && req.query.search.trim()) {
    const term = req.query.search
      .trim()
      .slice(0, 100)
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query.$or = searched.map((field) => ({
      [field]: { $regex: term, $options: "i" },
    }));
  }
  return query;
}
export function errorHandler(error, _req, res, _next) {
  const conflict = error.code === 11000 || error.name === "VersionError";
  const invalid = ["ValidationError", "CastError", "StrictModeError"].includes(
    error.name,
  );
  const status = conflict ? 409 : invalid ? 400 : error.status || 500;
  const message = conflict
    ? "This change conflicts with an existing record. Refresh and retry."
    : invalid
      ? "One or more fields are invalid."
      : status < 500
        ? error.message
        : "The server could not complete the request.";
  if (status >= 500)
    console.error("CampusConnect request failed", error.name, error.code || "");
  res.status(status).json({ error: { message } });
}
