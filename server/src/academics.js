import { Router } from "express";
import {
  Assignment,
  Resource,
  ResourceBookmark,
  Event,
  EventRegistration,
  Announcement,
} from "./models.js";
import { signedIn } from "./auth.js";
import { demand, filters, input, lookup, page, same, send } from "./http.js";
import { announcementQuery, visibleClubs } from "./services.js";

const resourceFields = [
  "title",
  "description",
  "subject",
  "category",
  "resourceType",
  "resourceUrl",
  "tags",
];
const publicResource = (user) =>
  user
    ? { $or: [{ moderationStatus: "approved" }, { contributorId: user._id }] }
    : { moderationStatus: "approved" };
export const resources = Router();
resources.get("/", async (req, res) => {
  const query = {
    $and: [
      publicResource(req.user),
      filters(
        req,
        ["subject", "category", "resourceType"],
        ["title", "subject", "tags", "description"],
      ),
    ],
  };
  if (req.query.view === "bookmarked") {
    demand(req.user, 401, "Sign in to continue.");
    query._id = {
      $in: await ResourceBookmark.distinct("resourceId", {
        userId: req.user._id,
      }),
    };
  }
  send(res, await page(Resource, req, query));
});
resources.get("/:id", async (req, res) => {
  const resource = await lookup(
    Resource,
    req.params.id,
    publicResource(req.user),
  );
  const bookmark =
    req.user &&
    (await ResourceBookmark.exists({
      userId: req.user._id,
      resourceId: resource._id,
    }));
  send(res, { ...resource.toObject(), bookmarked: Boolean(bookmark) });
});
resources.post("/", signedIn, async (req, res) => {
  send(
    res,
    await Resource.create({
      ...input(req.body, resourceFields),
      contributorId: req.user._id,
    }),
    201,
  );
});
async function ownedResource(req) {
  const resource = await lookup(Resource, req.params.id);
  demand(
    req.user.role === "admin" || same(resource.contributorId, req.user._id),
    403,
    "Only the contributor can manage this resource.",
  );
  return resource;
}
resources.patch("/:id", signedIn, async (req, res) => {
  const resource = await ownedResource(req);
  resource.set({
    ...input(req.body, resourceFields),
    moderationStatus: "pending",
  });
  send(res, await resource.save());
});
resources.delete("/:id", signedIn, async (req, res) => {
  const resource = await ownedResource(req);
  resource.moderationStatus = "rejected";
  send(res, await resource.save());
});
resources.post("/:id/bookmark", signedIn, async (req, res) => {
  const item = await lookup(Resource, req.params.id, {
    moderationStatus: "approved",
  });
  const key = { userId: req.user._id, resourceId: item._id };
  send(
    res,
    await ResourceBookmark.findOneAndUpdate(
      key,
      { $setOnInsert: key },
      { upsert: true, returnDocument: "after" },
    ),
  );
});
resources.delete("/:id/bookmark", signedIn, async (req, res) => {
  const item = await lookup(Resource, req.params.id);
  await ResourceBookmark.deleteOne({
    userId: req.user._id,
    resourceId: item._id,
  });
  send(res, null);
});
resources.post("/:id/report", signedIn, async (req, res) => {
  const item = await lookup(Resource, req.params.id, {
    moderationStatus: "approved",
  });
  await Resource.updateOne(
    { _id: item._id },
    { $addToSet: { reporters: req.user._id } },
  );
  send(res, null);
});
export const planner = Router();
planner.use(signedIn);
const assignmentFields = [
  "title",
  "subject",
  "description",
  "deadline",
  "priority",
  "status",
];
planner.get("/", async (req, res) => {
  const query = {
    ...filters(req, ["status", "priority"], ["title", "subject"]),
    userId: req.user._id,
  };
  if (req.query.overdue === "true")
    Object.assign(query, {
      deadline: { $lt: new Date() },
      status: { $ne: "Completed" },
    });
  send(
    res,
    await page(Assignment, req, query, { sort: { deadline: 1, _id: 1 } }),
  );
});
planner.get("/:id", async (req, res) =>
  send(res, await lookup(Assignment, req.params.id, { userId: req.user._id })),
);
planner.post("/", async (req, res) =>
  send(
    res,
    await Assignment.create({
      ...input(req.body, assignmentFields),
      userId: req.user._id,
    }),
    201,
  ),
);
planner.patch("/:id", async (req, res) => {
  const item = await lookup(Assignment, req.params.id, {
    userId: req.user._id,
  });
  item.set(input(req.body, assignmentFields));
  send(res, await item.save());
});
planner.delete("/:id", async (req, res) => {
  const item = await lookup(Assignment, req.params.id, {
    userId: req.user._id,
  });
  await item.deleteOne();
  send(res, null);
});
export async function calendar(req, res) {
  const start = new Date(req.query.start || Date.now());
  const end = new Date(req.query.end || Date.now() + 31 * 86400000);
  demand(
    start < end && end - start <= 95 * 86400000,
    400,
    "Choose a valid calendar range of at most 95 days.",
  );
  const userId = req.user._id;
  const range = { $gte: start, $lt: end };
  const [assignments, registered, events, notices] = await Promise.all([
    Assignment.find({ userId, deadline: range }).sort("deadline").limit(500),
    EventRegistration.distinct("eventId", { userId, status: "active" }),
    Event.find({ status: "active", startDate: range })
      .sort("startDate")
      .limit(500),
    Announcement.find({
      category: "Academic",
      createdAt: range,
      ...announcementQuery(req.user, await visibleClubs(req.user)),
    }).limit(100),
  ]);
  const ids = new Set(registered.map(String));
  const entries = [
    ...assignments.map((item) => ({
      id: item._id,
      title: item.title,
      date: item.deadline,
      type: "Assignment",
      path: "/assignments?item=" + item._id,
    })),
    ...events.map((item) => ({
      id: item._id,
      title: item.title,
      date: item.startDate,
      type: ids.has(String(item._id)) ? "Registered event" : "Campus event",
      path: "/events/" + item._id,
    })),
    ...notices.map((item) => ({
      id: item._id,
      title: item.title,
      date: item.createdAt,
      type: "Announcement",
      path: "/announcements?item=" + item._id,
    })),
  ].sort((a, b) => a.date - b.date);
  send(res, entries);
}
