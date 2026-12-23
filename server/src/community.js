import { Router } from "express";
import mongoose from "mongoose";
import {
  Announcement,
  ClubMembership,
  LostFoundReport,
  LostFoundClaim,
  Notification,
  User,
} from "./models.js";
import { signedIn, role } from "./auth.js";
import { demand, filters, input, lookup, page, same, send } from "./http.js";
import {
  announcementQuery,
  assignmentReminders,
  clubAccess,
  notify,
  visibleClubs,
} from "./services.js";

const managers = role("admin", "coordinator");
const reportFields = [
  "title",
  "description",
  "category",
  "reportType",
  "location",
  "incidentDate",
];
const visible = (user) => ({
  $or: [{ moderationStatus: "approved" }, { userId: user._id }],
});
function privateText(data) {
  const text = [data.title, data.description, data.location]
    .filter((part) => typeof part === "string")
    .join(" ");
  demand(
    !/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|(?:\+?\d[\d .()-]{7,}\d)|\b(?:passport|aadhaar|aadhar|social security|driver.s licen[cs]e)\b/i.test(
      text,
    ),
    400,
    "Remove contact details or identity document information.",
  );
}
export const lost = Router();
lost.use(signedIn);
lost.get("/", async (req, res) => {
  const query = {
    $and: [
      visible(req.user),
      filters(
        req,
        ["category", "reportType", "status"],
        ["title", "description", "location"],
      ),
    ],
  };
  if (req.query.view === "mine") query.userId = req.user._id;
  send(res, await page(LostFoundReport, req, query, { select: "-userId" }));
});
lost.get("/:id", async (req, res) => {
  const report = await lookup(
    LostFoundReport,
    req.params.id,
    visible(req.user),
  );
  const owner = same(report.userId, req.user._id);
  const claims = await LostFoundClaim.find(
    owner || req.user.role === "admin"
      ? { reportId: report._id }
      : { reportId: report._id, claimantId: req.user._id },
  )
    .sort("-createdAt")
    .limit(100)
    .select("-claimantId");
  const data = report.toObject();
  delete data.userId;
  send(res, { ...data, owner, claims });
});
lost.post("/", async (req, res) => {
  const data = input(req.body, reportFields);
  privateText(data);
  send(
    res,
    await LostFoundReport.create({ ...data, userId: req.user._id }),
    201,
  );
});
async function changeReport(req, res, remove) {
  const result = await mongoose.connection.transaction(async (session) => {
    const report = await lookup(LostFoundReport, req.params.id);
    demand(
      same(report.userId, req.user._id) || req.user.role === "admin",
      403,
      "Only the reporter can make this change.",
    );
    const data = remove
      ? { status: "Resolved", moderationStatus: "rejected" }
      : input(req.body, [...reportFields, "status"]);
    privateText(data);
    demand(
      !data.status || data.status === "Resolved",
      400,
      "Reports can only be resolved manually.",
    );
    demand(
      report.status !== "Resolved" || remove,
      409,
      "This report is already resolved.",
    );
    if (Object.keys(data).some((key) => reportFields.includes(key))) {
      demand(
        report.status === "Open",
        409,
        "Reports with pending claims cannot be edited.",
      );
      data.moderationStatus = "pending";
    }
    report.set(data);
    await report.save({ session });
    if (report.status === "Resolved") {
      const pending = await LostFoundClaim.find({
        reportId: report._id,
        status: "pending",
      }).session(session);
      for (const claim of pending)
        await decide(claim, report, "rejected", session);
    }
    return report;
  });
  send(res, result);
}
lost.patch("/:id", (req, res) => changeReport(req, res, false));
lost.delete("/:id", (req, res) => changeReport(req, res, true));
lost.post("/:id/claims", async (req, res) => {
  const target = await lookup(LostFoundReport, req.params.id, {
    moderationStatus: "approved",
  });
  const { claimDescription } = input(req.body, ["claimDescription"]);
  const claim = await mongoose.connection.transaction(async (session) => {
    const report = await LostFoundReport.findById(target._id).session(session);
    demand(
      report.reportType === "found" &&
        report.status !== "Resolved" &&
        report.moderationStatus === "approved",
      409,
      "This item cannot be claimed.",
    );
    demand(
      !same(report.userId, req.user._id),
      403,
      "You cannot claim your own report.",
    );
    const [claim] = await LostFoundClaim.create(
      [{ reportId: report._id, claimantId: req.user._id, claimDescription }],
      { session },
    );
    // Save the report on every claim so claim approval and new claims serialize.
    report.status = "Claim Pending";
    report.increment();
    await report.save({ session });
    await notify(
      report.userId,
      "claim",
      report.title,
      "A new ownership claim needs review.",
      report._id,
      "claim-new:" + claim._id,
      session,
    );
    return claim;
  });
  send(res, claim, 201);
});
async function decide(claim, report, status, session) {
  claim.status = status;
  await claim.save({ session });
  await notify(
    claim.claimantId,
    "claim",
    report.title,
    "Your ownership claim was " + status + ".",
    report._id,
    "claim-" + status + ":" + claim._id,
    session,
  );
}
lost.patch("/claims/:id", async (req, res) => {
  const { status } = input(req.body, ["status"]);
  demand(
    ["approved", "rejected"].includes(status),
    400,
    "Choose approval or rejection.",
  );
  const target = await lookup(LostFoundClaim, req.params.id);
  const result = await mongoose.connection.transaction(async (session) => {
    const claim = await LostFoundClaim.findById(target._id).session(session);
    const report = await LostFoundReport.findById(claim.reportId).session(
      session,
    );
    demand(
      same(report.userId, req.user._id) || req.user.role === "admin",
      403,
      "Only the reporter can review this claim.",
    );
    demand(
      claim.status === "pending" && report.status !== "Resolved",
      409,
      "This claim is already closed.",
    );
    await decide(claim, report, status, session);
    const pending = await LostFoundClaim.find({
      reportId: report._id,
      status: "pending",
    }).session(session);
    if (status === "approved")
      for (const other of pending)
        await decide(other, report, "rejected", session);
    report.status =
      status === "approved"
        ? "Resolved"
        : pending.length
          ? "Claim Pending"
          : "Open";
    report.increment();
    await report.save({ session });
    return claim;
  });
  send(res, result);
});

export const announcements = Router();
const announcementFields = [
  "title",
  "content",
  "category",
  "clubId",
  "audience",
  "pinned",
  "expiresAt",
];
announcements.get("/", async (req, res) => {
  const isManaging = req.query.view === "manage";
  let query = announcementQuery(req.user, await visibleClubs(req.user));
  if (isManaging) {
    demand(
      req.user && req.user.role !== "student",
      403,
      "Management permission is required.",
    );
    query =
      req.user.role === "admin"
        ? {}
        : { audience: "club", clubId: { $in: await visibleManaged(req.user) } };
  }
  const filter = filters(req, ["category"], ["title", "content"]);
  send(
    res,
    await page(
      Announcement,
      req,
      { $and: [query, filter] },
      { sort: { pinned: -1, createdAt: -1, _id: -1 } },
    ),
  );
});
async function visibleManaged(user) {
  const { Club } = await import("./models.js");
  return Club.distinct("_id", { coordinatorId: user._id });
}
async function scope(user, item) {
  if (user.role === "coordinator")
    demand(
      item.audience === "club",
      403,
      "Coordinators can publish only club announcements.",
    );
  if (item.audience === "club")
    await clubAccess(user, item.clubId, { status: "active" });
  else item.clubId = null;
}
async function distribute(item, session) {
  if (item.expiresAt && item.expiresAt <= new Date()) return;
  const recipients =
    item.audience === "club"
      ? await ClubMembership.distinct("userId", {
          clubId: item.clubId,
          status: "active",
        }).session(session)
      : await User.distinct("_id", {
          disabled: false,
          ...(item.audience === "coordinators"
            ? { role: { $in: ["admin", "coordinator"] } }
            : {}),
        }).session(session);
  if (!recipients.length) return;
  await Notification.bulkWrite(
    recipients.map((userId) => {
      const key = "announcement:" + item._id;
      return {
        updateOne: {
          filter: { userId, key },
          update: {
            $setOnInsert: {
              userId,
              key,
              type: "announcement",
              title: item.title,
              message: "A new announcement is available.",
              relatedEntityId: item._id,
            },
          },
          upsert: true,
        },
      };
    }),
    { session },
  );
}
announcements.get("/:id", async (req, res) =>
  send(
    res,
    await lookup(
      Announcement,
      req.params.id,
      announcementQuery(req.user, await visibleClubs(req.user)),
    ),
  ),
);
announcements.post("/", managers, async (req, res) => {
  const item = new Announcement({
    ...input(req.body, announcementFields),
    authorId: req.user._id,
  });
  await scope(req.user, item);
  await mongoose.connection.transaction(async (session) => {
    await item.save({ session });
    await distribute(item, session);
  });
  send(res, item, 201);
});
announcements.patch("/:id", managers, async (req, res) => {
  const item = await lookup(Announcement, req.params.id);
  await scope(req.user, item);
  item.set(input(req.body, announcementFields));
  await scope(req.user, item);
  send(res, await item.save());
});
announcements.delete("/:id", managers, async (req, res) => {
  const item = await lookup(Announcement, req.params.id);
  await scope(req.user, item);
  await item.deleteOne();
  send(res, null);
});

export const notifications = Router();
notifications.use(signedIn);
notifications.get("/", async (req, res) => {
  const userId = req.user._id;
  await assignmentReminders(userId);
  const query = { userId, deleted: false };
  const [result, unread] = await Promise.all([
    page(Notification, req, query),
    Notification.countDocuments({ ...query, isRead: false }),
  ]);
  send(res, { ...result, unread });
});
notifications.patch("/read-all", async (req, res) => {
  await Notification.updateMany(
    { userId: req.user._id, deleted: false, isRead: false },
    { $set: { isRead: true } },
  );
  send(res, null);
});
notifications.patch("/:id/read", async (req, res) => {
  const item = await lookup(Notification, req.params.id, {
    userId: req.user._id,
    deleted: false,
  });
  item.isRead = true;
  send(res, await item.save());
});
notifications.delete("/:id", async (req, res) => {
  const item = await lookup(Notification, req.params.id, {
    userId: req.user._id,
    deleted: false,
  });
  item.deleted = true;
  await item.save();
  send(res, null);
});
