import { useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  CalendarDays,
  ClipboardList,
  Mail,
  Megaphone,
  PackageSearch,
  Plus,
  Ticket,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  action,
  Badge,
  Confirm,
  Empty,
  Filters,
  Form,
  Heading,
  Modal,
  Pagination,
  prettyDate,
  prettyTime,
  State,
} from "./components";
import { Chart, Metrics } from "./dashboard";
import { clubCategories } from "./campus";
import { announcementCategories } from "./community";
import { useCampus, useQuery } from "./context";
import { mutate } from "./api";

const asOptions = (query, label = "name") =>
  (query.data?.items || []).map((item) => ({
    value: item._id,
    label: item[label],
  }));
const clubFields = [
  { name: "name", max: 120 },
  { name: "description", type: "textarea" },
  { name: "category", options: clubCategories },
  { name: "image", label: "Image URL", type: "url", optional: true },
];
const eventFields = [
  { name: "title", max: 160 },
  { name: "description", type: "textarea" },
  { name: "category", max: 80 },
  { name: "venue", max: 160 },
  { name: "startDate", type: "datetime-local" },
  { name: "endDate", type: "datetime-local" },
  { name: "registrationDeadline", type: "datetime-local" },
  { name: "capacity", type: "number", min: 1, max: 10000 },
  { name: "image", label: "Image URL", type: "url", optional: true },
  {
    name: "registrationOpen",
    label: "Accept registrations",
    type: "checkbox",
    default: true,
  },
];
const noticeFields = [
  { name: "title", max: 160 },
  { name: "content", type: "textarea" },
  { name: "category", options: announcementCategories },
  {
    name: "expiresAt",
    label: "Expires at",
    type: "datetime-local",
    optional: true,
    empty: null,
  },
  { name: "pinned", type: "checkbox", default: false },
];
const configurations = {
  clubs: {
    title: "Club management",
    singular: "club",
    record: "name",
    description: "Manage club details, coordinators, and member rosters.",
    fields: clubFields,
  },
  events: {
    title: "Event management",
    singular: "event",
    record: "title",
    description: "Publish campus activities and manage registrations.",
    fields: eventFields,
  },
  announcements: {
    title: "Announcement management",
    singular: "announcement",
    record: "title",
    description:
      "Publish, update, and pin announcements for the audiences you manage.",
    fields: noticeFields,
  },
};
export function Management({ type }) {
  const { user } = useCampus();
  const isAdmin = user.role === "admin";
  const config = configurations[type];
  const path = "/" + type;
  const [search, setSearch] = useState("");
  const [number, setNumber] = useState(1);
  const [edit, setEdit] = useState(null);
  const [roster, setRoster] = useState(null);
  const [remove, setRemove] = useState(null);
  const query = useQuery(
    path,
    { view: "manage", search, page: number, limit: 15 },
    true,
  );
  const clubs = useQuery(type !== "clubs" && edit ? "/clubs" : null, {
    view: "manage",
    limit: 100,
  });
  const people = useQuery(
    type === "clubs" && isAdmin && edit ? "/admin/users" : null,
    { role: "coordinator", limit: 100 },
  );
  const admins = useQuery(
    type === "clubs" && isAdmin && edit ? "/admin/users" : null,
    { role: "admin", limit: 100 },
  );
  const fields = [...config.fields];
  if (type === "clubs" && isAdmin)
    fields.push(
      {
        name: "coordinatorId",
        label: "Coordinator",
        options: [...asOptions(people), ...asOptions(admins)],
        optional: true,
        empty: null,
      },
      { name: "status", options: ["active", "archived"], default: "active" },
    );
  if (type === "events" && (isAdmin || edit?.create))
    fields.push({
      name: "clubId",
      label: "Associated club",
      options: asOptions(clubs),
      optional: isAdmin,
      empty: null,
    });
  if (type === "announcements")
    fields.push(
      {
        name: "audience",
        options: isAdmin
          ? ["campus", "students", "coordinators", "club"]
          : ["club"],
        default: isAdmin ? "campus" : "club",
      },
      {
        name: "clubId",
        label: "Club (required for club audience)",
        options: asOptions(clubs),
        optional: isAdmin,
        empty: null,
      },
    );
  const removeLabel =
    type === "clubs"
      ? "Archive"
      : type === "events"
        ? "Cancel event"
        : "Delete";
  return (
    <>
      <Heading
        title={config.title}
        description={config.description}
        action={
          (type !== "clubs" || isAdmin) && (
            <button
              className="button primary"
              onClick={() => setEdit({ create: true })}
            >
              <Plus size={18} /> New {config.singular}
            </button>
          )
        }
      />
      <Filters
        search={search}
        setSearch={(value) => {
          setSearch(value);
          setNumber(1);
        }}
        placeholder={"Search " + type}
      />
      <State query={query}>
        {(data) => (
          <>
            {data.items.length ? (
              <div className="stack">
                {data.items.map((item) => (
                  <article className="list-row" key={item._id}>
                    <div className="grow">
                      <h3>{item[config.record]}</h3>
                      <p>
                        {item.category}
                        {item.startDate
                          ? " · " + prettyTime(item.startDate)
                          : ""}
                        {item.audience ? " · " + item.audience : ""}
                      </p>
                    </div>
                    {item.status && <Badge>{item.status}</Badge>}
                    {type === "events" && (
                      <Badge>
                        {item.registeredCount} / {item.capacity} registered
                      </Badge>
                    )}
                    <div className="inline">
                      <button
                        className="button small"
                        onClick={() => setEdit({ item })}
                      >
                        Edit
                      </button>
                      {type !== "announcements" && (
                        <button
                          className="button small"
                          onClick={() => setRoster(item)}
                        >
                          {type === "clubs" ? "Members" : "Participants"}
                        </button>
                      )}
                      {(type !== "clubs" || isAdmin) &&
                        !(type === "clubs" && item.status === "archived") &&
                        item.status !== "cancelled" && (
                          <button
                            className="button small"
                            onClick={() => setRemove(item)}
                          >
                            {removeLabel}
                          </button>
                        )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <Empty title={"No " + type + " found"} />
            )}
            <Pagination data={data} number={number} setNumber={setNumber} />
          </>
        )}
      </State>
      {edit && (
        <Modal
          title={(edit.create ? "New " : "Edit ") + config.singular}
          close={() => setEdit(null)}
        >
          {[clubs, people, admins]
            .filter((query) => query.error)
            .map((query, index) => (
              <State key={index} query={query}>
                {() => null}
              </State>
            ))}
          {clubs.loading || people.loading || admins.loading ? (
            <p role="status">Loading available options…</p>
          ) : (
            <Form
              fields={fields}
              initial={edit.item}
              cancel={() => setEdit(null)}
              label={edit.create ? "Create " + config.singular : "Save changes"}
              submit={async (data) => {
                await mutate(
                  edit.create ? "post" : "patch",
                  path + (edit.create ? "" : "/" + edit.item._id),
                  data,
                );
                toast.success("Changes saved.");
                setEdit(null);
              }}
            />
          )}
        </Modal>
      )}
      {remove && (
        <Confirm
          title={removeLabel + "?"}
          detail={remove[config.record]}
          close={() => setRemove(null)}
          onConfirm={() => action("delete", path + "/" + remove._id)}
        />
      )}
      {roster && (
        <Roster type={type} item={roster} close={() => setRoster(null)} />
      )}
    </>
  );
}
function Roster({ type, item, close }) {
  const label = type === "clubs" ? "Members" : "Participants";
  const path = "/" + type + "/" + item._id + "/" + label.toLowerCase();
  const [number, setNumber] = useState(1);
  const [remove, setRemove] = useState(null);
  const query = useQuery(path, { page: number, limit: 15 }, true);
  return (
    <Modal title={label + " · " + (item.name || item.title)} close={close}>
      <State query={query}>
        {(data) => (
          <>
            {data.items.length ? (
              <div className="stack">
                {data.items
                  .filter((row) => row.userId)
                  .map((row) => (
                    <div className="list-row" key={row._id}>
                      <div className="grow">
                        <h3>{row.userId.name}</h3>
                        <p>
                          {[row.userId.department, row.userId.academicYear]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      <button
                        className="button small"
                        onClick={() => setRemove(row.userId)}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
              </div>
            ) : (
              <Empty title={"No " + label.toLowerCase()} />
            )}
            <Pagination data={data} number={number} setNumber={setNumber} />
          </>
        )}
      </State>
      {remove && (
        <Confirm
          title={"Remove " + remove.name + "?"}
          detail={item.name || item.title}
          close={() => setRemove(null)}
          onConfirm={() => action("delete", path + "/" + remove._id)}
        />
      )}
    </Modal>
  );
}
export function Coordinator() {
  const query = useQuery("/coordinator/stats", {}, true);
  return (
    <>
      <Heading
        title="Coordinator dashboard"
        description="Review club activity and manage the organizations you oversee."
        action={
          <Link className="button primary" to="/manage/events">
            Manage events
          </Link>
        }
      />
      <State query={query}>
        {(data) => (
          <>
            <Metrics
              items={[
                ["Assigned clubs", data.clubs.length, Users, "indigo"],
                ["Active memberships", data.members, Users, "mint"],
                [
                  "Upcoming events shown",
                  data.events.length,
                  CalendarDays,
                  "peach",
                ],
                [
                  "Recent announcements shown",
                  data.announcements.length,
                  Megaphone,
                  "violet",
                ],
              ]}
            />
            <div className="dashboard-grid">
              <Chart title="Event registrations" rows={data.participation} />
              <OverviewList
                title="Assigned clubs"
                items={data.clubs}
                to="/manage/clubs"
              />
              <OverviewList
                title="Upcoming events"
                items={data.events}
                to="/manage/events"
              />
              <OverviewList
                title="Club announcements"
                items={data.announcements}
                to="/manage/announcements"
              />
              <OverviewList
                title="Recent membership activity"
                items={data.activity.map((item) => ({
                  ...item,
                  title:
                    (item.userId?.name || "Member") +
                    " · " +
                    (item.clubId?.name || "Club"),
                }))}
                to="/manage/clubs"
              />
            </div>
          </>
        )}
      </State>
    </>
  );
}
function OverviewList({ title, items, to }) {
  return (
    <article className="panel">
      <div className="section-head">
        <h2>{title}</h2>
        {to && (
          <Link className="text-link" to={to}>
            Manage
          </Link>
        )}
      </div>
      {items.length ? (
        <ul className="linked-list">
          {items.map((item) => (
            <li key={item._id}>
              <strong>{item.title || item.name}</strong>
              <small>
                {item.startDate
                  ? prettyTime(item.startDate)
                  : item.status || item.category}
              </small>
            </li>
          ))}
        </ul>
      ) : (
        <Empty />
      )}
    </article>
  );
}
export function AdminDashboard() {
  const query = useQuery("/admin/stats", {}, true);
  return (
    <>
      <Heading
        title="Administrator dashboard"
        description="Monitor campus adoption, activity, and moderation."
        action={
          <Link className="button primary" to="/admin/moderation">
            Review moderation
          </Link>
        }
      />
      <State query={query}>
        {(data) => (
          <>
            <Metrics
              items={[
                ["Active students", data.students, Users, "indigo"],
                ["Active clubs", data.clubs, Users, "mint"],
                ["Campus events", data.events, CalendarDays, "peach"],
                ["Active registrations", data.registrations, Ticket, "violet"],
                ["Resources", data.resources, BookOpen, "indigo"],
                ["Active item reports", data.lost, PackageSearch, "mint"],
                ["Pending moderation", data.pending, ClipboardList, "peach"],
              ]}
            />
            <div className="dashboard-grid">
              <Chart title="User registration trends" rows={data.trend} />
              <Chart title="Event participation" rows={data.participation} />
              <Chart title="Club memberships" rows={data.membership} />
              <Chart title="Resource categories" rows={data.categories} />
              <OverviewList
                title="Recent event activity"
                items={data.activity}
                to="/manage/events"
              />
            </div>
          </>
        )}
      </State>
    </>
  );
}
export function AdminUsers() {
  const { user } = useCampus();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [number, setNumber] = useState(1);
  const [selected, setSelected] = useState(null);
  const [pending, setPending] = useState(null);
  const query = useQuery(
    "/admin/users",
    { search, role, page: number, limit: 20 },
    true,
  );
  return (
    <>
      <Heading
        title="User management"
        description="Review registered users and manage account access."
      />
      <Filters
        search={search}
        setSearch={(value) => {
          setSearch(value);
          setNumber(1);
        }}
        options={["student", "coordinator", "admin"]}
        value={role}
        setValue={(value) => {
          setRole(value);
          setNumber(1);
        }}
        all="All roles"
        placeholder="Search names or emails"
      />
      <State query={query}>
        {(data) => (
          <>
            {data.items.length ? (
              <div className="stack">
                {data.items.map((item) => (
                  <article className="list-row" key={item._id}>
                    <div className="grow">
                      <h3>{item.name}</h3>
                      <p>
                        {item.email} · {prettyDate(item.createdAt)}
                      </p>
                    </div>
                    <Badge>{item.role}</Badge>
                    <Badge kind={item.disabled ? "rose" : "mint"}>
                      {item.disabled ? "Disabled" : "Active"}
                    </Badge>
                    <button
                      className="button small"
                      disabled={item._id === user._id}
                      onClick={() => setSelected(item)}
                    >
                      Edit access
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <Empty title="No matching users" />
            )}
            <Pagination data={data} number={number} setNumber={setNumber} />
          </>
        )}
      </State>
      {selected && (
        <Modal
          title={"Edit access · " + selected.name}
          close={() => setSelected(null)}
        >
          <Form
            initial={selected}
            fields={[
              { name: "role", options: ["student", "coordinator", "admin"] },
              { name: "disabled", label: "Disable account", type: "checkbox" },
            ]}
            cancel={() => setSelected(null)}
            label="Review changes"
            submit={(data) => setPending(data)}
          />
        </Modal>
      )}
      {pending && (
        <Confirm
          title="Apply these account changes?"
          detail={
            selected.name +
            " · " +
            pending.role +
            " · " +
            (pending.disabled ? "disabled" : "active")
          }
          close={() => setPending(null)}
          onConfirm={async () => {
            const success = await action(
              "patch",
              "/admin/users/" + selected._id,
              pending,
            );
            if (success) setSelected(null);
            return success;
          }}
        />
      )}
    </>
  );
}
export function Moderation() {
  const [tab, setTab] = useState("resources");
  const [number, setNumber] = useState(1);
  const [confirm, setConfirm] = useState(null);
  const queue = useQuery(
    tab === "contact" ? null : "/admin/moderation",
    { page: number, limit: 15 },
    true,
  );
  const inbox = useQuery(
    tab === "contact" ? "/admin/contact" : null,
    { page: number, limit: 15 },
    true,
  );
  return (
    <>
      <Heading
        title="Content moderation"
        description="Review submissions, reports, and contact messages."
      />
      <div className="filters">
        {[
          ["resources", "Resources", BookOpen],
          ["lost", "Lost and found", PackageSearch],
          ["contact", "Contact inbox", Mail],
        ].map(([key, label, Icon]) => (
          <button
            key={key}
            className={"button " + (key === tab ? "primary" : "")}
            aria-pressed={key === tab}
            onClick={() => {
              setTab(key);
              setNumber(1);
            }}
          >
            <Icon size={17} /> {label}
          </button>
        ))}
      </div>
      <State query={tab === "contact" ? inbox : queue}>
        {(result) => {
          const data = tab === "contact" ? result : result[tab];
          return (
            <>
              {data.items.length ? (
                <div className="stack">
                  {data.items.map((item) => (
                    <article key={item._id} className="panel review">
                      <div className="section-head">
                        <div>
                          <Badge>{item.status || item.moderationStatus}</Badge>
                          <h3>{item.title || item.subject}</h3>
                        </div>
                        <div className="inline">
                          {(tab === "contact"
                            ? ["read", "resolved"]
                            : ["approved", "rejected"]
                          ).map((status) => (
                            <button
                              className="button small"
                              key={status}
                              onClick={() =>
                                setConfirm({
                                  path:
                                    "/admin/" +
                                    (tab === "lost" ? "lost-found" : tab) +
                                    "/" +
                                    item._id,
                                  status,
                                  title: item.title || item.subject,
                                })
                              }
                            >
                              {
                                {
                                  read: "Mark read",
                                  resolved: "Resolve",
                                  approved: "Approve",
                                  rejected: "Reject",
                                }[status]
                              }
                            </button>
                          ))}
                        </div>
                      </div>
                      <p>{item.description || item.message}</p>
                      {item.resourceUrl && (
                        <a
                          className="text-link"
                          target="_blank"
                          rel="noreferrer"
                          href={item.resourceUrl}
                        >
                          Open submitted link
                        </a>
                      )}
                      {item.reporters?.length > 0 && (
                        <p>{item.reporters.length} report(s)</p>
                      )}
                      {item.email && (
                        <p>
                          {item.name} · {item.email}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <Empty title="This queue is clear" />
              )}
              <Pagination data={data} number={number} setNumber={setNumber} />
            </>
          );
        }}
      </State>
      {confirm && (
        <Confirm
          title="Apply this decision?"
          detail={confirm.title + " · " + confirm.status}
          close={() => setConfirm(null)}
          onConfirm={() =>
            action("patch", confirm.path, {
              [tab === "contact" ? "status" : "moderationStatus"]:
                confirm.status,
            })
          }
        />
      )}
    </>
  );
}
