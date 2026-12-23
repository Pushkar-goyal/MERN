import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { config, connect } from "../src/config.js";
import {
  User,
  Club,
  ClubMembership,
  Event,
  Resource,
  Announcement,
  LostFoundReport,
  Assignment,
  clubCategories,
  announcementCategories,
  itemCategories,
} from "../src/models.js";
import { registration, notify } from "../src/services.js";

const uri = URL.canParse(config.mongo || "") ? new URL(config.mongo) : null;
if (
  config.production ||
  !uri ||
  uri.protocol !== "mongodb:" ||
  !["127.0.0.1", "localhost"].includes(uri.hostname) ||
  uri.username ||
  uri.password ||
  !["/campusconnect_dev", "/campusconnect_test"].includes(uri.pathname)
) {
  throw new Error(
    "Seeding requires an isolated loopback CampusConnect development or test database.",
  );
}
const password = process.env.DEMO_PASSWORD;
if (!password || password.length < 12 || Buffer.byteLength(password) > 72)
  throw new Error("Set a development DEMO_PASSWORD of 12 to 72 bytes.");
const day = 86400000;
const start = new Date();
start.setHours(10, 0, 0, 0);
const when = (days, hours = 0) =>
  new Date(+start + days * day + hours * 3600000);
async function insert(Model, key, data) {
  return Model.findOneAndUpdate(
    key,
    { $setOnInsert: { ...key, ...data } },
    { upsert: true, returnDocument: "after", runValidators: true },
  );
}
try {
  await connect();
  await Promise.all(
    Object.values(mongoose.models).map((Model) => Model.init()),
  );
  const passwordHash = await bcrypt.hash(password, 12);
  const [student, coordinator, admin] = await Promise.all(
    [
      ["student", "Avery Patel"],
      ["coordinator", "Morgan Lee"],
      ["admin", "Jordan Rivera"],
    ].map(([role, name]) =>
      insert(
        User,
        { email: role + "@demo.campusconnect.test" },
        {
          name,
          passwordHash,
          role,
          department: "Computer Science",
          academicYear: "Year 2",
        },
      ),
    ),
  );
  const clubNames = [
    "Code Collective",
    "Robotics Guild",
    "Motorsport Lab",
    "Through the Lens",
    "Campus Sound",
    "Founders Circle",
    "Campus Athletics",
    "The Reading Room",
    "Design Assembly",
    "Green Campus",
  ];
  const descriptions = [
    "Build software with other students and get feedback on your projects.",
    "Design, prototype, and test robots alongside curious builders.",
    "Explore vehicle engineering and practical design challenges.",
    "Practice photography through walks, critiques, and shared projects.",
    "Find collaborators, rehearse, and perform on campus.",
    "Develop ideas, meet founders, and practice pitching.",
    "Find training partners and try recreational sports.",
    "Discuss books, write together, and share original work.",
    "Explore visual design through studio sessions and peer critique.",
    "Plan student-led sustainability projects across campus.",
  ];
  const topics = [
    [
      "Git and GitHub",
      "Software Development",
      "https://docs.github.com/en/get-started",
    ],
    [
      "JavaScript",
      "Software Development",
      "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide",
    ],
    [
      "Web accessibility",
      "Design",
      "https://www.w3.org/WAI/fundamentals/accessibility-intro/",
    ],
    ["React", "Software Development", "https://react.dev/learn"],
    ["Python", "Programming", "https://docs.python.org/3/tutorial/"],
    [
      "Data modeling",
      "Databases",
      "https://www.mongodb.com/docs/manual/data-modeling/",
    ],
    ["Node.js", "Software Development", "https://nodejs.org/en/learn"],
    [
      "Web standards",
      "Design",
      "https://developer.mozilla.org/en-US/docs/Learn_web_development",
    ],
    ["Statistics", "Mathematics", "https://www.openintro.org/book/os/"],
    [
      "Creative Commons",
      "Research",
      "https://creativecommons.org/share-your-work/cclicenses/",
    ],
  ];
  for (let index = 0; index < clubNames.length; index++) {
    const name = clubNames[index];
    const club = await insert(
      Club,
      { slug: "demo-" + (index + 1) },
      {
        name,
        description: descriptions[index],
        category: clubCategories[index],
        coordinatorId: index < 3 ? coordinator._id : admin._id,
      },
    );
    if (index < 3)
      await insert(
        ClubMembership,
        { userId: student._id, clubId: club._id },
        { status: "active" },
      );
    for (const [offset, suffix] of [
      "Open House",
      "Hands-on Workshop",
    ].entries()) {
      const title = name + " " + suffix;
      const days = 2 + index * 2 + offset;
      const event = await insert(
        Event,
        { title, clubId: club._id },
        {
          description:
            descriptions[index] +
            " This session is part of the fictional demonstration campus program.",
          organizerId: club.coordinatorId,
          category: clubCategories[index],
          venue: ["Innovation Studio", "Student Commons", "Library Forum"][
            index % 3
          ],
          startDate: when(days),
          endDate: when(days, 2),
          registrationDeadline: when(days - 1, 8),
          capacity: 25 + index * 5,
        },
      );
      if (
        index === 0 &&
        !(await mongoose.models.EventRegistration.exists({
          eventId: event._id,
          userId: student._id,
        }))
      )
        await registration(event._id, student._id, true);
    }
    const [topic, subject, resourceUrl] = topics[index];
    for (const [label, action] of [
      [
        "Guide",
        "Read the introduction and write a short list of concepts you already know.",
      ],
      [
        "Practice plan",
        "Choose a small exercise, complete it independently, and record what you learned.",
      ],
      [
        "Review checklist",
        "Revisit your notes and explain a central concept to a peer.",
      ],
    ])
      await insert(
        Resource,
        { title: topic + " " + label, contributorId: student._id },
        {
          description:
            action +
            " The link points to the original public learning material.",
          subject,
          category: label,
          resourceType: "Educational link",
          resourceUrl,
          tags: [topic],
          moderationStatus: "approved",
        },
      );
    await insert(
      LostFoundReport,
      {
        title: [
          "Earbud case",
          "Blue notebook",
          "Graphing ruler",
          "Canvas backpack",
          "Silver keyring",
          "Water bottle",
          "Charging cable",
          "Physics textbook",
          "Pen pouch",
          "Sports bag",
        ][index],
        userId: student._id,
      },
      {
        description:
          "Fictional sample item. Use a distinguishing detail when submitting a claim.",
        category: itemCategories[index % itemCategories.length],
        reportType: index % 2 ? "lost" : "found",
        location: ["Library entrance", "Student commons", "Sports pavilion"][
          index % 3
        ],
        incidentDate: when(-index - 1),
        moderationStatus: "approved",
      },
    );
  }
  const headlines = [
    "Library study sessions",
    "Campus welcome week",
    "Club showcase signups",
    "Volunteer orientation",
    "Career center appointments",
    "Peer tutoring registration",
    "Student project showcase",
    "Club room bookings",
    "Campus shuttle schedule",
    "Workshop safety orientation",
    "Academic advising slots",
    "Skill-building week",
    "Student council open forum",
    "Wellness activity calendar",
    "Campus facilities hours",
  ];
  for (const [index, title] of headlines.entries())
    await insert(
      Announcement,
      { title, authorId: admin._id },
      {
        content:
          "Demonstration campus notice. Review the campus calendar and relevant club pages for related activities.",
        category: announcementCategories[index % announcementCategories.length],
        pinned: index === 0,
        expiresAt: when(90),
      },
    );
  for (const [index, title] of [
    "Submit database ER diagram",
    "Review arrays and objects",
    "Prepare capstone presentation",
    "Complete lab reflection",
  ].entries()) {
    await insert(
      Assignment,
      { title, userId: student._id },
      {
        subject: ["Databases", "JavaScript", "Capstone", "Programming Lab"][
          index
        ],
        description: "Demonstration assignment.",
        deadline: when(index - 1, 7),
        priority: index % 2 ? "Medium" : "High",
        status: ["Pending", "In Progress", "Pending", "Completed"][index],
      },
    );
  }
  await notify(
    student._id,
    "announcement",
    "Welcome to CampusConnect",
    "Your demo workspace is ready.",
    null,
    "demo-welcome",
  );
  console.log("CampusConnect demonstration data is ready.");
} finally {
  await mongoose.disconnect();
}
