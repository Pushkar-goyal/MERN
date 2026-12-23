import mongoose from "mongoose";

const { Schema, model } = mongoose;
const ref = (modelName, required = true) => ({
  type: Schema.Types.ObjectId,
  ref: modelName,
  required,
  index: true,
});
const str = (maxlength, required = true) => ({
  type: String,
  required,
  trim: true,
  maxlength,
});
const choice = (values, defaultValue) => ({
  type: String,
  enum: values,
  required: !defaultValue,
  default: defaultValue,
});
const date = { type: Date, required: true };
const url = {
  type: String,
  maxlength: 2048,
  validate: (value) =>
    !value || (/^https?:\/\/[^\s]+$/i.test(value) && URL.canParse(value)),
};
function schema(name, fields, indexes = []) {
  const definition = new Schema(fields, {
    timestamps: true,
    strict: "throw",
    optimisticConcurrency: true,
  });
  for (const fields of indexes) definition.index(fields, { unique: true });
  return model(name, definition);
}

export const roles = ["student", "coordinator", "admin"];
export const clubCategories = [
  "Coding",
  "Robotics",
  "Automobile",
  "Photography",
  "Music",
  "Entrepreneurship",
  "Sports",
  "Literary",
  "Design",
  "Environmental",
];
export const itemCategories = [
  "Electronics",
  "Books",
  "Stationery",
  "Bags",
  "Accessories",
  "Other",
];
export const announcementCategories = [
  "Academic",
  "Campus Events",
  "Club Activities",
  "General",
  "Important Updates",
];
export const assignments = ["Pending", "In Progress", "Completed"];
export const priorities = ["Low", "Medium", "High"];
export const moderation = ["pending", "approved", "rejected"];

export const User = schema("User", {
  name: str(100),
  email: { ...str(254), lowercase: true, unique: true },
  passwordHash: { ...str(100), select: false },
  role: choice(roles, "student"),
  department: str(100, false),
  academicYear: str(30, false),
  avatar: url,
  preferences: { theme: choice(["light", "dark"], "light") },
  disabled: { type: Boolean, default: false },
});
export const Club = schema("Club", {
  name: str(120),
  slug: { ...str(140), unique: true },
  description: str(5000),
  category: choice(clubCategories),
  image: url,
  coordinatorId: ref("User", false),
  status: choice(["active", "archived"], "active"),
});
export const ClubMembership = schema(
  "ClubMembership",
  {
    userId: ref("User"),
    clubId: ref("Club"),
    status: choice(["active", "left"], "active"),
    joinedAt: { type: Date, default: Date.now },
  },
  [{ userId: 1, clubId: 1 }],
);
export const Event = schema("Event", {
  title: str(160),
  description: str(5000),
  category: str(80),
  clubId: ref("Club", false),
  organizerId: ref("User"),
  venue: str(160),
  startDate: date,
  endDate: date,
  registrationDeadline: date,
  capacity: {
    type: Number,
    required: true,
    min: 1,
    max: 10000,
    validate: Number.isInteger,
  },
  registeredCount: { type: Number, min: 0, default: 0 },
  image: url,
  registrationOpen: { type: Boolean, default: true },
  status: choice(["active", "cancelled"], "active"),
});
export const EventRegistration = schema(
  "EventRegistration",
  {
    eventId: ref("Event"),
    userId: ref("User"),
    status: choice(["active", "cancelled"], "active"),
    registeredAt: { type: Date, default: Date.now },
  },
  [{ eventId: 1, userId: 1 }],
);
export const Resource = schema("Resource", {
  title: str(160),
  description: str(5000),
  subject: str(100),
  category: str(100),
  resourceType: str(80),
  resourceUrl: { ...url, required: true },
  contributorId: ref("User"),
  tags: [{ ...str(40, false) }],
  reporters: [{ type: Schema.Types.ObjectId, ref: "User", select: false }],
  moderationStatus: choice(moderation, "pending"),
});
export const ResourceBookmark = schema(
  "ResourceBookmark",
  { userId: ref("User"), resourceId: ref("Resource") },
  [{ userId: 1, resourceId: 1 }],
);
export const Assignment = schema("Assignment", {
  userId: ref("User"),
  title: str(160),
  subject: str(100),
  description: str(5000, false),
  deadline: date,
  priority: choice(priorities, "Medium"),
  status: choice(assignments, "Pending"),
});
export const LostFoundReport = schema("LostFoundReport", {
  userId: ref("User"),
  title: str(160),
  description: str(2000),
  category: choice(itemCategories),
  reportType: choice(["lost", "found"]),
  location: str(160),
  incidentDate: date,
  status: choice(["Open", "Claim Pending", "Resolved"], "Open"),
  moderationStatus: choice(moderation, "pending"),
});
export const LostFoundClaim = schema(
  "LostFoundClaim",
  {
    reportId: ref("LostFoundReport"),
    claimantId: ref("User"),
    claimDescription: str(1000),
    status: choice(["pending", "approved", "rejected"], "pending"),
  },
  [{ reportId: 1, claimantId: 1 }],
);
export const Announcement = schema("Announcement", {
  title: str(160),
  content: str(5000),
  category: choice(announcementCategories),
  authorId: ref("User"),
  clubId: ref("Club", false),
  audience: choice(["campus", "students", "coordinators", "club"], "campus"),
  pinned: { type: Boolean, default: false },
  expiresAt: Date,
});
export const Notification = schema(
  "Notification",
  {
    userId: ref("User"),
    type: str(60),
    title: str(160),
    message: str(500),
    relatedEntityId: Schema.Types.ObjectId,
    isRead: { type: Boolean, default: false },
    deleted: { type: Boolean, default: false },
    key: str(200),
  },
  [{ userId: 1, key: 1 }],
);
export const ContactMessage = schema("ContactMessage", {
  name: str(100),
  email: str(254),
  subject: str(160),
  message: str(5000),
  status: choice(["new", "read", "resolved"], "new"),
});
export const RoleLock = schema("RoleLock", {
  name: { ...str(40), unique: true },
  revision: { type: Number, default: 0 },
});
