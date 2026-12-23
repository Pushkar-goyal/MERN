import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import app from "../app.js";
import { config } from "../config.js";
import { User, EventRegistration, Event } from "../models.js";

const root = "/api/v1";
const password = "CampusTesting123!";
const run = new mongoose.Types.ObjectId().toString();
const source = process.env.TEST_MONGODB_URI || config.mongo;
const testUri = source ? new URL(source) : null;
const enabled = Boolean(
  testUri &&
  testUri.protocol === "mongodb:" &&
  ["127.0.0.1", "localhost"].includes(testUri.hostname),
);
if (enabled) testUri.pathname = "/campusconnect_test_" + run;
const dbSuite = enabled ? describe : describe.skip;
const auth = (account) =>
  request
    .agent(app)
    .post(root + "/auth/login")
    .send(account);
const account = (role) => ({ email: role + "@example.test", password });
const student = request.agent(app);
const second = request.agent(app);
const coordinator = request.agent(app);
const admin = request.agent(app);
const endpoint = (path) => root + path;
const data = (response) => response.body.data;

it("rejects cross-origin mutations and generic API misses", async () => {
  await request(app)
    .post(endpoint("/auth/logout"))
    .set("Origin", "https://untrusted.example")
    .expect(403);
  await request(app).get(endpoint("/unknown")).expect(404);
});
dbSuite("CampusConnect with a real MongoDB replica set", () => {
  let clubId,
    assignmentId,
    eventId,
    resourceId,
    reportId,
    claimId,
    announcementId;
  beforeAll(async () => {
    config.secret = config.secret || "isolated-test-secret-at-least-32-bytes";
    await mongoose.connect(testUri.toString(), {
      serverSelectionTimeoutMS: 5000,
    });
    await Promise.all(
      Object.values(mongoose.models).map((model) => model.init()),
    );
    const passwordHash = await bcrypt.hash(password, 4);
    for (const role of ["admin", "coordinator", "second"]) {
      await User.create({
        name: role,
        email: account(role).email,
        role: role === "second" ? "student" : role,
        passwordHash,
      });
    }
    for (const [agent, role] of [
      [admin, "admin"],
      [coordinator, "coordinator"],
      [second, "second"],
    ]) {
      await agent.post(endpoint("/auth/login")).send(account(role)).expect(200);
    }
  }, 15000);
  afterAll(async () => {
    if (
      mongoose.connection.readyState === 1 &&
      mongoose.connection.name === "campusconnect_test_" + run
    ) {
      await mongoose.connection.dropDatabase();
    }
    await mongoose.disconnect();
  });
  it("reports health, registers students, hashes passwords, and rejects duplicates and invalid login", async () => {
    const status = await request(app).get(endpoint("/health")).expect(200);
    expect(data(status).database).toBe("connected");
    const payload = {
      ...account("student"),
      name: "Student Test",
      role: "admin",
    };
    const register = await student
      .post(endpoint("/auth/register"))
      .send(payload)
      .expect(201);
    expect(data(register).role).toBe("student");
    expect(data(register)).not.toHaveProperty("passwordHash");
    expect(register.headers["set-cookie"][0]).toContain("HttpOnly");
    await request(app)
      .post(endpoint("/auth/register"))
      .send(payload)
      .expect(409);
    await auth({ ...account("student"), password: "bad" }).then((result) =>
      expect(result.status).toBe(401),
    );
    await request(app).get(endpoint("/assignments")).expect(401);
    await student
      .patch(endpoint("/users/me"))
      .send({ role: "admin", department: "Computing" })
      .expect(200);
    expect(data(await student.get(endpoint("/auth/me"))).role).toBe("student");
    await student.get(endpoint("/admin/stats")).expect(403);
  });
  it("creates clubs, joins idempotently, and enforces coordinator scope", async () => {
    const manager = data(await coordinator.get(endpoint("/auth/me")));
    const club = data(
      await admin
        .post(endpoint("/clubs"))
        .send({
          name: "Test Code Club",
          description: "A practice group",
          category: "Coding",
          coordinatorId: manager._id,
        })
        .expect(201),
    );
    clubId = club._id;
    const other = data(
      await admin
        .post(endpoint("/clubs"))
        .send({
          name: "Other Club",
          description: "Another group",
          category: "Design",
        })
        .expect(201),
    );
    await coordinator
      .patch(endpoint("/clubs/" + other._id))
      .send({ name: "Unexpected change" })
      .expect(403);
    await coordinator
      .patch(endpoint("/clubs/" + clubId))
      .send({ description: "A new description" })
      .expect(200);
    await student.post(endpoint("/clubs/" + clubId + "/join")).expect(200);
    await student.post(endpoint("/clubs/" + clubId + "/join")).expect(200);
    expect(
      data(await coordinator.get(endpoint("/clubs/" + clubId + "/members")))
        .total,
    ).toBe(1);
    expect(data(await second.get(endpoint("/clubs/" + clubId))).joined).toBe(
      false,
    );
    await student
      .delete(endpoint("/clubs/" + clubId + "/membership"))
      .expect(200);
    expect(data(await student.get(endpoint("/clubs/" + clubId))).joined).toBe(
      false,
    );
  });
  it("enforces event capacity under simultaneous registrations and allows registration after cancellation frees a spot", async () => {
    const now = Date.now();
    const fields = {
      title: "Capacity Test",
      description: "One seat",
      category: "Coding",
      clubId,
      venue: "Room A",
      capacity: 1,
      startDate: new Date(now + 86400000),
      endDate: new Date(now + 90000000),
      registrationDeadline: new Date(now + 3600000),
    };
    const created = await coordinator
      .post(endpoint("/events"))
      .send(fields)
      .expect(201);
    eventId = data(created)._id;
    const path = endpoint("/events/" + eventId + "/register");
    const [a, b] = await Promise.all([student.post(path), second.post(path)]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const winner = a.status === 201 ? student : second;
    const other = winner === student ? second : student;
    await winner.post(path).expect(409);
    expect(
      await EventRegistration.countDocuments({ eventId, status: "active" }),
    ).toBe(1);
    expect((await Event.findById(eventId)).registeredCount).toBe(1);
    await winner
      .delete(endpoint("/events/" + eventId + "/registration"))
      .expect(200);
    await other.post(path).expect(201);
    expect(
      data(
        await coordinator.get(endpoint("/events/" + eventId + "/participants")),
      ).total,
    ).toBe(1);
    const late = data(
      await coordinator
        .post(endpoint("/events"))
        .send({
          ...fields,
          title: "Closed event",
          registrationDeadline: new Date(now - 1000),
        })
        .expect(201),
    );
    await student
      .post(endpoint("/events/" + late._id + "/register"))
      .expect(409);
    await coordinator
      .post(endpoint("/events"))
      .send({ ...fields, endDate: new Date(now) })
      .expect(400);
  });
  it("stores private assignments and exposes only the owner’s calendar and dashboard entries", async () => {
    const due = new Date(Date.now() + 3600000);
    const assignment = data(
      await student
        .post(endpoint("/assignments"))
        .send({ title: "Study review", subject: "Math", deadline: due })
        .expect(201),
    );
    assignmentId = assignment._id;
    await second.get(endpoint("/assignments/" + assignmentId)).expect(404);
    await second
      .patch(endpoint("/assignments/" + assignmentId))
      .send({ title: "Incorrect owner" })
      .expect(404);
    await student
      .patch(endpoint("/assignments/" + assignmentId))
      .send({ status: "In Progress" })
      .expect(200);
    expect(
      data(await student.get(endpoint("/calendar")).expect(200)).some(
        (item) => item.id === assignmentId,
      ),
    ).toBe(true);
    expect(
      data(await second.get(endpoint("/calendar")).expect(200)).some(
        (item) => item.id === assignmentId,
      ),
    ).toBe(false);
    expect(
      data(await student.get(endpoint("/dashboard")).expect(200)).assignments[0]
        .title,
    ).toBe("Study review");
  });
  it("moderates searchable resources, protects URL schemes, and bookmarks approved resources", async () => {
    const fields = {
      title: "Test Study Material",
      description: "Exercises",
      subject: "Math",
      category: "Reference",
      resourceType: "Link",
    };
    await student
      .post(endpoint("/resources"))
      .send({ ...fields, resourceUrl: "javascript:invalid" })
      .expect(400);
    resourceId = data(
      await student
        .post(endpoint("/resources"))
        .send({ ...fields, resourceUrl: "https://example.org/learning" })
        .expect(201),
    )._id;
    await second.get(endpoint("/resources/" + resourceId)).expect(404);
    await admin
      .patch(endpoint("/admin/resources/" + resourceId))
      .send({ moderationStatus: "approved" })
      .expect(200);
    expect(
      data(
        await second
          .get(endpoint("/resources"))
          .query({ search: "Study Material" })
          .expect(200),
      ).total,
    ).toBe(1);
    await second
      .post(endpoint("/resources/" + resourceId + "/bookmark"))
      .expect(200);
    expect(
      data(await second.get(endpoint("/resources/" + resourceId))).bookmarked,
    ).toBe(true);
    await second
      .delete(endpoint("/resources/" + resourceId + "/bookmark"))
      .expect(200);
    await second
      .post(endpoint("/resources/" + resourceId + "/report"))
      .expect(200);
    expect(
      data(await admin.get(endpoint("/admin/moderation"))).resources.total,
    ).toBe(1);
  });
  it("moderates found items and restricts private ownership claims to the parties involved", async () => {
    const fields = {
      title: "Found backpack",
      description: "Blue bag",
      location: "Library",
      reportType: "found",
      category: "Bags",
      incidentDate: new Date(),
    };
    await student
      .post(endpoint("/lost-found"))
      .send({ ...fields, description: "Contact person@example.com" })
      .expect(400);
    reportId = data(
      await student.post(endpoint("/lost-found")).send(fields).expect(201),
    )._id;
    await second.get(endpoint("/lost-found/" + reportId)).expect(404);
    await admin
      .patch(endpoint("/admin/lost-found/" + reportId))
      .send({ moderationStatus: "approved" })
      .expect(200);
    const path = endpoint("/lost-found/" + reportId + "/claims");
    await student
      .post(path)
      .send({ claimDescription: "Own report" })
      .expect(403);
    claimId = data(
      await second
        .post(path)
        .send({ claimDescription: "Blue patch inside the strap" })
        .expect(201),
    )._id;
    await coordinator
      .patch(endpoint("/lost-found/claims/" + claimId))
      .send({ status: "approved" })
      .expect(403);
    expect(
      data(await coordinator.get(endpoint("/lost-found/" + reportId))).claims,
    ).toEqual([]);
    await student
      .patch(endpoint("/lost-found/claims/" + claimId))
      .send({ status: "approved" })
      .expect(200);
    expect(
      data(await second.get(endpoint("/lost-found/" + reportId))).status,
    ).toBe("Resolved");
  });
  it("scopes announcements and deduplicates reminders across reads and deletion", async () => {
    const fields = {
      title: "Club schedule",
      content: "The next meeting is on campus.",
      category: "Club Activities",
      clubId,
    };
    await coordinator
      .post(endpoint("/announcements"))
      .send({ ...fields, audience: "campus" })
      .expect(403);
    await student.post(endpoint("/clubs/" + clubId + "/join")).expect(200);
    announcementId = data(
      await coordinator
        .post(endpoint("/announcements"))
        .send({ ...fields, audience: "club" })
        .expect(201),
    )._id;
    await second.get(endpoint("/announcements/" + announcementId)).expect(404);
    await student.get(endpoint("/announcements/" + announcementId)).expect(200);
    const notices = data(
      await student.get(endpoint("/notifications")).expect(200),
    );
    const reminder = notices.items.find((item) => item.type === "assignment");
    expect(reminder.relatedEntityId).toBe(assignmentId);
    await student
      .patch(endpoint("/notifications/" + reminder._id + "/read"))
      .expect(200);
    await student
      .delete(endpoint("/notifications/" + reminder._id))
      .expect(200);
    const next = data(
      await student.get(endpoint("/notifications")).expect(200),
    );
    expect(
      next.items.find((item) => item.type === "assignment"),
    ).toBeUndefined();
    await student.patch(endpoint("/notifications/read-all")).expect(200);
    expect(data(await student.get(endpoint("/notifications"))).unread).toBe(0);
  });
  it("loads real analytics and contact messages, and protects the acting administrator", async () => {
    const stats = data(await admin.get(endpoint("/admin/stats")).expect(200));
    expect(stats.students).toBe(2);
    expect(stats.events).toBe(2);
    expect(stats.resources).toBe(1);
    expect(
      data(await coordinator.get(endpoint("/coordinator/stats")).expect(200))
        .clubs,
    ).toHaveLength(1);
    const me = data(await admin.get(endpoint("/auth/me")));
    await admin
      .patch(endpoint("/admin/users/" + me._id))
      .send({ role: "student" })
      .expect(403);
    const contact = data(
      await request(app)
        .post(endpoint("/contact"))
        .send({
          name: "Campus Visitor",
          email: "visitor@example.test",
          subject: "Project feedback",
          message: "A sample message",
        })
        .expect(201),
    );
    await admin
      .patch(endpoint("/admin/contact/" + contact.id))
      .send({ status: "resolved" })
      .expect(200);
  });
  it("retains assignment data through a database reconnect and supports deletion and logout", async () => {
    await mongoose.disconnect();
    await mongoose.connect(testUri.toString(), {
      serverSelectionTimeoutMS: 5000,
    });
    expect(
      data(
        await student.get(endpoint("/assignments/" + assignmentId)).expect(200),
      ).title,
    ).toBe("Study review");
    await student.delete(endpoint("/assignments/" + assignmentId)).expect(200);
    await student.get(endpoint("/assignments/" + assignmentId)).expect(404);
    await student.post(endpoint("/auth/logout")).expect(200);
    await student.get(endpoint("/auth/me")).expect(401);
  });
});
