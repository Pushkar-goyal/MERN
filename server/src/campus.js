import { Router } from "express";
import mongoose from "mongoose";
import {
  Club,
  ClubMembership,
  Event,
  EventRegistration,
  User,
  Announcement,
} from "./models.js";
import { role, signedIn } from "./auth.js";
import { demand, filters, input, lookup, page, send } from "./http.js";
import {
  announcementQuery,
  clubAccess,
  eventAccess,
  membership,
  notify,
  registration,
  visibleClubs,
} from "./services.js";

const managers = role("admin", "coordinator");
const admin = role("admin");
const clubFields = [
  "name",
  "description",
  "category",
  "image",
  "coordinatorId",
  "status",
];
export const clubs = Router();
async function withCounts(items, user) {
  const ids = items.map((club) => club._id);
  const [counts, joined] = await Promise.all([
    ClubMembership.aggregate([
      { $match: { clubId: { $in: ids }, status: "active" } },
      { $group: { _id: "$clubId", total: { $sum: 1 } } },
    ]),
    user
      ? ClubMembership.distinct("clubId", {
          clubId: { $in: ids },
          userId: user._id,
          status: "active",
        })
      : [],
  ]);
  const totals = new Map(counts.map((row) => [String(row._id), row.total]));
  const memberships = new Set(joined.map(String));
  return items.map((club) => ({
    ...club,
    memberCount: totals.get(String(club._id)) || 0,
    joined: memberships.has(String(club._id)),
  }));
}
clubs.get("/", async (req, res) => {
  const query = filters(req, ["category"], ["name", "description"]);
  if (req.query.view === "manage") {
    demand(
      req.user && req.user.role !== "student",
      403,
      "Management permission is required.",
    );
    if (req.user.role === "coordinator") query.coordinatorId = req.user._id;
  } else {
    query.status = "active";
    if (req.query.view === "joined") {
      demand(req.user, 401, "Sign in to continue.");
      query._id = {
        $in: await ClubMembership.distinct("clubId", {
          userId: req.user._id,
          status: "active",
        }),
      };
    }
  }
  const result = await page(Club, req, query, {
    sort: { name: 1, _id: 1 },
    populate: { path: "coordinatorId", select: "name" },
  });
  result.items = await withCounts(result.items, req.user);
  send(res, result);
});
clubs.get("/:id", async (req, res) => {
  const club = await lookup(Club, req.params.id, { status: "active" });
  await club.populate("coordinatorId", "name");
  const [details] = await withCounts([club.toObject()], req.user);
  const [events, announcements] = await Promise.all([
    Event.find({
      clubId: club._id,
      status: "active",
      startDate: { $gte: new Date() },
    })
      .sort("startDate")
      .limit(12),
    Announcement.find({
      clubId: club._id,
      ...announcementQuery(req.user, await visibleClubs(req.user)),
    })
      .sort({ pinned: -1, createdAt: -1 })
      .limit(10),
  ]);
  send(res, { ...details, events, announcements });
});
async function coordinator(id) {
  if (id)
    await lookup(User, id, {
      role: { $in: ["coordinator", "admin"] },
      disabled: false,
    });
}
clubs.post("/", admin, async (req, res) => {
  const data = input(req.body, clubFields);
  demand(typeof data.name === "string", 400, "Enter a club name.");
  await coordinator(data.coordinatorId);
  const slug = data.name
    .trim()
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  send(
    res,
    await Club.create({
      ...data,
      slug: slug || new mongoose.Types.ObjectId().toString(),
    }),
    201,
  );
});
clubs.patch("/:id", managers, async (req, res) => {
  const club = await clubAccess(req.user, req.params.id);
  const patch = input(
    req.body,
    req.user.role === "admin" ? clubFields : clubFields.slice(0, 4),
  );
  await coordinator(patch.coordinatorId);
  club.set(patch);
  send(res, await club.save());
});
clubs.delete("/:id", admin, async (req, res) => {
  const club = await clubAccess(req.user, req.params.id);
  club.status = "archived";
  send(res, await club.save());
});
clubs.post("/:id/join", signedIn, async (req, res) =>
  send(
    res,
    await membership(
      req.user._id,
      await lookup(Club, req.params.id, { status: "active" }),
      "active",
    ),
  ),
);
clubs.delete("/:id/membership", signedIn, async (req, res) =>
  send(
    res,
    await membership(req.user._id, await lookup(Club, req.params.id), "left"),
  ),
);
clubs.get("/:id/members", managers, async (req, res) => {
  const club = await clubAccess(req.user, req.params.id);
  send(
    res,
    await page(
      ClubMembership,
      req,
      { clubId: club._id, status: "active" },
      { populate: { path: "userId", select: "name department academicYear" } },
    ),
  );
});
clubs.delete("/:id/members/:userId", managers, async (req, res) => {
  const club = await clubAccess(req.user, req.params.id);
  const user = await lookup(User, req.params.userId);
  send(res, await membership(user._id, club, "left"));
});

export const events = Router();
const eventFields = [
  "title",
  "description",
  "category",
  "clubId",
  "venue",
  "startDate",
  "endDate",
  "registrationDeadline",
  "capacity",
  "image",
  "registrationOpen",
];
const eventNames = [
  { path: "organizerId", select: "name" },
  { path: "clubId", select: "name" },
];
function checkEvent(event) {
  demand(
    event.startDate < event.endDate &&
      event.registrationDeadline <= event.startDate,
    400,
    "End time must follow start time. Registration must close by the start time.",
  );
  demand(
    event.capacity >= event.registeredCount,
    409,
    "Capacity cannot be lower than active registrations.",
  );
}
events.get("/", async (req, res) => {
  const query = filters(req, ["category"], ["title", "venue", "description"]);
  if (req.query.view === "manage") {
    demand(
      req.user && req.user.role !== "student",
      403,
      "Management permission is required.",
    );
    if (req.user.role === "coordinator")
      query.clubId = {
        $in: await Club.distinct("_id", { coordinatorId: req.user._id }),
      };
  } else
    Object.assign(query, { status: "active", startDate: { $gte: new Date() } });
  send(
    res,
    await page(Event, req, query, {
      sort: { startDate: 1, _id: 1 },
      populate: eventNames,
    }),
  );
});
events.get("/:id", async (req, res) => {
  const event = await lookup(Event, req.params.id);
  await event.populate(eventNames);
  const registered =
    req.user &&
    (await EventRegistration.exists({
      eventId: event._id,
      userId: req.user._id,
      status: "active",
    }));
  send(res, { ...event.toObject(), registered: Boolean(registered) });
});
events.post("/", managers, async (req, res) => {
  const data = input(req.body, eventFields);
  if (data.clubId || req.user.role !== "admin")
    await clubAccess(req.user, data.clubId, { status: "active" });
  const event = new Event({ ...data, organizerId: req.user._id });
  await event.validate();
  checkEvent(event);
  send(res, await event.save(), 201);
});
events.patch("/:id", managers, async (req, res) => {
  const event = await eventAccess(req.user, req.params.id);
  const data = input(
    req.body,
    eventFields.filter((key) => key !== "clubId" || req.user.role === "admin"),
  );
  if (data.clubId)
    await clubAccess(req.user, data.clubId, { status: "active" });
  event.set(data);
  await event.validate();
  checkEvent(event);
  send(res, await event.save());
});
events.delete("/:id", managers, async (req, res) => {
  const accessible = await eventAccess(req.user, req.params.id);
  const event = await mongoose.connection.transaction(async (session) => {
    const current = await Event.findById(accessible._id).session(session);
    if (current.status === "cancelled") return current;
    current.status = "cancelled";
    await current.save({ session });
    const participants = await EventRegistration.find({
      eventId: current._id,
      status: "active",
    })
      .select("userId")
      .session(session);
    for (const participant of participants)
      await notify(
        participant.userId,
        "event",
        current.title,
        "The organizer cancelled this event.",
        current._id,
        "event-cancelled:" + current._id,
        session,
      );
    return current;
  });
  send(res, event);
});
events.post("/:id/register", signedIn, async (req, res) => {
  const event = await lookup(Event, req.params.id);
  send(res, await registration(event._id, req.user._id, true), 201);
});
events.delete("/:id/registration", signedIn, async (req, res) => {
  const event = await lookup(Event, req.params.id);
  send(res, await registration(event._id, req.user._id, false));
});
events.get("/:id/participants", managers, async (req, res) => {
  const event = await eventAccess(req.user, req.params.id);
  send(
    res,
    await page(
      EventRegistration,
      req,
      { eventId: event._id, status: "active" },
      { populate: { path: "userId", select: "name department academicYear" } },
    ),
  );
});
events.delete("/:id/participants/:userId", managers, async (req, res) => {
  const event = await eventAccess(req.user, req.params.id);
  const user = await lookup(User, req.params.userId);
  send(res, await registration(event._id, user._id, false));
});
export async function myEvents(req, res) {
  send(
    res,
    await page(
      EventRegistration,
      req,
      { userId: req.user._id, status: "active" },
      { populate: { path: "eventId", populate: eventNames } },
    ),
  );
}
