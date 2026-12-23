import { Router } from "express";
import mongoose from "mongoose";
import { body, validationResult } from "express-validator";
import { role } from "./auth.js";
import {
  Announcement,
  Assignment,
  Club,
  ClubMembership,
  ContactMessage,
  Event,
  EventRegistration,
  LostFoundReport,
  Notification,
  Resource,
  RoleLock,
  User,
  roles,
  moderation,
} from "./models.js";
import { demand, filters, input, lookup, page, same, send } from "./http.js";
import {
  announcementQuery,
  assignmentReminders,
  visibleClubs,
} from "./services.js";

const countBy = (Model, field, where = {}) =>
  Model.aggregate([
    { $match: where },
    { $group: { _id: "$" + field, value: { $sum: 1 } } },
    { $sort: { value: -1 } },
    { $limit: 20 },
  ]);
export async function dashboard(req, res) {
  const userId = req.user._id;
  const now = new Date();
  await assignmentReminders(userId);
  const [
    registrations,
    assignments,
    clubs,
    announcements,
    unread,
    resources,
    progress,
    activity,
  ] = await Promise.all([
    EventRegistration.find({ userId, status: "active" })
      .populate({
        path: "eventId",
        match: { status: "active", startDate: { $gte: now } },
      })
      .sort("-registeredAt")
      .limit(100),
    Assignment.find({ userId, status: { $ne: "Completed" } })
      .sort("deadline")
      .limit(5),
    ClubMembership.find({ userId, status: "active" })
      .populate({ path: "clubId", match: { status: "active" } })
      .limit(20),
    Announcement.find(announcementQuery(req.user, await visibleClubs(req.user)))
      .sort({ pinned: -1, createdAt: -1 })
      .limit(4),
    Notification.countDocuments({ userId, isRead: false, deleted: false }),
    Resource.find({ moderationStatus: "approved" }).sort("-createdAt").limit(4),
    countBy(Assignment, "status", { userId }),
    Notification.find({ userId, deleted: false }).sort("-createdAt").limit(5),
  ]);
  send(res, {
    events: registrations
      .map((row) => row.eventId)
      .filter(Boolean)
      .sort((a, b) => a.startDate - b.startDate)
      .slice(0, 5),
    assignments,
    clubs: clubs.map((row) => row.clubId).filter(Boolean),
    announcements,
    unread,
    resources,
    progress,
    activity,
  });
}
export async function coordinatorOverview(req, res) {
  const clubs = await Club.find(
    req.user.role === "admin"
      ? { status: "active" }
      : { coordinatorId: req.user._id, status: "active" },
  ).sort("name");
  const ids = clubs.map((item) => item._id);
  const [members, events, announcements, activity, participation] =
    await Promise.all([
      ClubMembership.countDocuments({ clubId: { $in: ids }, status: "active" }),
      Event.find({
        clubId: { $in: ids },
        status: "active",
        startDate: { $gte: new Date() },
      })
        .sort("startDate")
        .limit(10),
      Announcement.find({ clubId: { $in: ids } })
        .sort("-createdAt")
        .limit(5),
      ClubMembership.find({ clubId: { $in: ids } })
        .populate("clubId", "name")
        .populate("userId", "name")
        .sort("-updatedAt")
        .limit(5),
      Event.aggregate([
        { $match: { clubId: { $in: ids } } },
        { $sort: { startDate: -1 } },
        { $limit: 12 },
        { $project: { _id: "$title", value: "$registeredCount" } },
      ]),
    ]);
  send(res, { clubs, members, events, announcements, activity, participation });
}

export const admin = Router();
admin.use(role("admin"));
admin.get("/stats", async (_req, res) => {
  const [
    students,
    clubs,
    events,
    registrations,
    resources,
    lost,
    resourceQueue,
    lostQueue,
    trend,
    membership,
    categories,
    participation,
    activity,
  ] = await Promise.all([
    User.countDocuments({ role: "student", disabled: false }),
    Club.countDocuments({ status: "active" }),
    Event.countDocuments(),
    EventRegistration.countDocuments({ status: "active" }),
    Resource.countDocuments(),
    LostFoundReport.countDocuments({
      status: { $ne: "Resolved" },
      moderationStatus: "approved",
    }),
    Resource.countDocuments({
      $or: [
        { moderationStatus: "pending" },
        { "reporters.0": { $exists: true } },
      ],
    }),
    LostFoundReport.countDocuments({ moderationStatus: "pending" }),
    User.aggregate([
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
          value: { $sum: 1 },
        },
      },
      { $sort: { _id: -1 } },
      { $limit: 12 },
      { $sort: { _id: 1 } },
    ]),
    ClubMembership.aggregate([
      { $match: { status: "active" } },
      { $group: { _id: "$clubId", value: { $sum: 1 } } },
      { $sort: { value: -1 } },
      { $limit: 12 },
      {
        $lookup: {
          from: Club.collection.name,
          localField: "_id",
          foreignField: "_id",
          as: "club",
        },
      },
      { $unwind: "$club" },
      { $project: { _id: "$club.name", value: 1 } },
    ]),
    countBy(Resource, "category"),
    Event.aggregate([
      { $match: { status: "active" } },
      { $sort: { registeredCount: -1 } },
      { $limit: 12 },
      { $project: { _id: "$title", value: "$registeredCount" } },
    ]),
    Event.find().sort("-updatedAt").limit(6).select("title status updatedAt"),
  ]);
  send(res, {
    students,
    clubs,
    events,
    registrations,
    resources,
    lost,
    pending: resourceQueue + lostQueue,
    trend,
    membership,
    categories,
    participation,
    activity,
  });
});
admin.get("/users", async (req, res) =>
  send(res, await page(User, req, filters(req, ["role"], ["name", "email"]))),
);
admin.patch("/users/:id", async (req, res) => {
  const { role: targetRole, disabled } = input(req.body, ["role", "disabled"]);
  demand(
    targetRole === undefined || roles.includes(targetRole),
    400,
    "Choose a valid role.",
  );
  demand(
    disabled === undefined || typeof disabled === "boolean",
    400,
    "Choose a valid account status.",
  );
  const target = await lookup(User, req.params.id);
  demand(
    !same(req.user._id, target._id),
    403,
    "Administrators cannot change their own access.",
  );
  await RoleLock.updateOne(
    { name: "administrator" },
    { $setOnInsert: { name: "administrator" } },
    { upsert: true },
  );
  const updated = await mongoose.connection.transaction(async (session) => {
    await RoleLock.updateOne(
      { name: "administrator" },
      { $inc: { revision: 1 } },
      { session },
    );
    const actor = await User.findOne({
      _id: req.user._id,
      role: "admin",
      disabled: false,
    }).session(session);
    demand(actor, 403, "Your administrator access has changed.");
    const user = await User.findById(target._id).session(session);
    if (
      user.role === "admin" &&
      !user.disabled &&
      ((targetRole && targetRole !== "admin") || disabled)
    ) {
      demand(
        (await User.countDocuments({ role: "admin", disabled: false }).session(
          session,
        )) > 1,
        409,
        "At least one administrator must remain active.",
      );
    }
    if (targetRole !== undefined) user.role = targetRole;
    if (disabled !== undefined) user.disabled = disabled;
    await user.save({ session });
    return user;
  });
  send(res, updated);
});
admin.get("/moderation", async (req, res) => {
  const [resources, lost] = await Promise.all([
    page(
      Resource,
      req,
      {
        $or: [
          { moderationStatus: "pending" },
          { "reporters.0": { $exists: true } },
        ],
      },
      { select: "+reporters" },
    ),
    page(LostFoundReport, req, { moderationStatus: "pending" }),
  ]);
  send(res, { resources, lost });
});
for (const [route, Model] of [
  ["resources", Resource],
  ["lost-found", LostFoundReport],
]) {
  admin.patch("/" + route + "/:id", async (req, res) => {
    const { moderationStatus } = input(req.body, ["moderationStatus"]);
    demand(
      moderation.includes(moderationStatus),
      400,
      "Choose a valid moderation decision.",
    );
    const item = await lookup(Model, req.params.id);
    item.moderationStatus = moderationStatus;
    if (Model === Resource) item.reporters = [];
    send(res, await item.save());
  });
}
admin.get("/contact", async (req, res) =>
  send(
    res,
    await page(
      ContactMessage,
      req,
      filters(req, ["status"], ["subject", "name"]),
    ),
  ),
);
admin.patch("/contact/:id", async (req, res) => {
  const item = await lookup(ContactMessage, req.params.id);
  item.set(input(req.body, ["status"]));
  send(res, await item.save());
});
export async function contact(req, res) {
  const data = input(req.body, ["name", "email", "subject", "message"]);
  await body("email").isString().bail().isEmail().run(req);
  demand(validationResult(req).isEmpty(), 400, "Enter a valid email address.");
  const record = await ContactMessage.create(data);
  send(res, { id: record._id }, 201);
}
