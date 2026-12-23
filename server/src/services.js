import mongoose from "mongoose";
import {
  Club,
  ClubMembership,
  Event,
  EventRegistration,
  Notification,
  Assignment,
} from "./models.js";
import { demand, lookup, same } from "./http.js";

export async function clubAccess(user, clubId, query = {}) {
  demand(
    user && ["admin", "coordinator"].includes(user.role),
    403,
    "Management permission is required.",
  );
  const club = await lookup(Club, clubId, query);
  demand(
    user.role === "admin" || same(user._id, club.coordinatorId),
    403,
    "You can manage only assigned clubs.",
  );
  return club;
}
export async function eventAccess(user, id) {
  const event = await lookup(Event, id);
  if (user.role !== "admin") {
    demand(
      event.clubId,
      403,
      "Campus event management requires an administrator.",
    );
    await clubAccess(user, event.clubId);
  }
  return event;
}
export async function notify(
  userId,
  type,
  title,
  message,
  relatedEntityId,
  key,
  session,
) {
  await Notification.updateOne(
    { userId, key },
    { $setOnInsert: { userId, type, title, message, relatedEntityId, key } },
    { upsert: true, session },
  );
}
export async function membership(userId, club, status) {
  return mongoose.connection.transaction(async (session) => {
    const member = await ClubMembership.findOne({
      userId,
      clubId: club._id,
    }).session(session);
    if (member?.status === status || (!member && status === "left"))
      return member;
    const record = await ClubMembership.findOneAndUpdate(
      { userId, clubId: club._id },
      {
        $set: {
          status,
          ...(status === "active" ? { joinedAt: new Date() } : {}),
        },
      },
      { upsert: true, returnDocument: "after", runValidators: true, session },
    );
    await notify(
      userId,
      "club",
      club.name,
      status === "active"
        ? "Your membership is active."
        : "Your membership has ended.",
      club._id,
      "membership:" +
        record._id +
        ":" +
        status +
        ":" +
        record.joinedAt.toISOString(),
      session,
    );
    return record;
  });
}
export async function registration(eventId, userId, active) {
  return mongoose.connection.transaction(async (session) => {
    const event = await Event.findById(eventId).session(session);
    demand(event, 404, "Event not found.");
    const existing = await EventRegistration.findOne({
      eventId,
      userId,
    }).session(session);
    if (!active && existing?.status !== "active") return null;
    if (active) {
      demand(
        existing?.status !== "active",
        409,
        "You already have a registration.",
      );
      demand(
        event.status === "active" &&
          event.registrationOpen &&
          event.registrationDeadline > new Date(),
        409,
        "Registration is closed.",
      );
      demand(
        event.registeredCount < event.capacity,
        409,
        "This event is full.",
      );
    }
    event.registeredCount += active ? 1 : -1;
    await event.save({ session });
    const record = await EventRegistration.findOneAndUpdate(
      { eventId, userId },
      {
        $set: {
          status: active ? "active" : "cancelled",
          ...(active ? { registeredAt: new Date() } : {}),
        },
      },
      { upsert: active, returnDocument: "after", runValidators: true, session },
    );
    await notify(
      userId,
      "event",
      event.title,
      active
        ? "Your event registration is confirmed."
        : "Your event registration was cancelled.",
      eventId,
      "registration:" +
        record._id +
        ":" +
        record.status +
        ":" +
        record.registeredAt.toISOString(),
      session,
    );
    return record;
  });
}
export function announcementQuery(user, clubIds, now = new Date()) {
  const audiences = [{ audience: "campus" }];
  if (user) {
    audiences.push(
      { audience: "students" },
      { audience: "club", clubId: { $in: clubIds } },
    );
    if (user.role !== "student") audiences.push({ audience: "coordinators" });
  }
  return {
    $and: [
      { $or: audiences },
      { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
    ],
  };
}
export async function visibleClubs(user) {
  if (!user) return [];
  const [memberships, assigned] = await Promise.all([
    ClubMembership.distinct("clubId", { userId: user._id, status: "active" }),
    Club.distinct("_id", { coordinatorId: user._id, status: "active" }),
  ]);
  return Club.distinct("_id", {
    _id: { $in: [...memberships, ...assigned] },
    status: "active",
  });
}
export async function assignmentReminders(userId) {
  const upcoming = await Assignment.find({
    userId,
    status: { $ne: "Completed" },
    deadline: {
      $gte: new Date(),
      $lte: new Date(Date.now() + 48 * 60 * 60 * 1000),
    },
  })
    .sort("deadline")
    .limit(100);
  await Promise.all(
    upcoming.map((item) =>
      notify(
        userId,
        "assignment",
        item.title,
        "This assignment is due within 48 hours.",
        item._id,
        "deadline:" + item._id + ":" + item.deadline.toISOString(),
      ),
    ),
  );
}
