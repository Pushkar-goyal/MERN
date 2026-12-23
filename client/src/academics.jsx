import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Flag,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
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
  prettyTime,
  State,
} from "./components";
import { mutate } from "./api";
import { useCampus, useQuery } from "./context";
import toast from "react-hot-toast";

export const assignmentStatuses = ["Pending", "In Progress", "Completed"];
const assignmentFields = [
  { name: "title", max: 160 },
  { name: "subject", max: 100 },
  { name: "deadline", type: "datetime-local" },
  { name: "priority", options: ["Low", "Medium", "High"], default: "Medium" },
  { name: "status", options: assignmentStatuses, default: "Pending" },
  {
    name: "description",
    label: "Personal notes",
    type: "textarea",
    optional: true,
  },
];
export function Assignments() {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState("");
  const [overdue, setOverdue] = useState(false);
  const [number, setNumber] = useState(1);
  const [editing, setEditing] = useState(null);
  const [remove, setRemove] = useState(null);
  const query = useQuery(
    "/assignments",
    { status, overdue: overdue ? "true" : undefined, page: number, limit: 20 },
    true,
  );
  const id = params.get("item");
  const selected = useQuery(id ? "/assignments/" + id : null, {}, true);
  const create = params.get("new") === "1";
  const current = editing || selected.data;
  function close() {
    setEditing(null);
    setParams({});
  }
  return (
    <>
      <Heading
        title="Assignment planner"
        description="Organize coursework and stay ahead of deadlines."
        action={
          <button
            className="button primary"
            onClick={() => setParams({ new: "1" })}
          >
            <Plus size={18} /> New assignment
          </button>
        }
      />
      <div className="filters">
        <select
          aria-label="Assignment status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setNumber(1);
          }}
        >
          <option value="">All statuses</option>
          {assignmentStatuses.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <label className="inline">
          <input
            type="checkbox"
            checked={overdue}
            onChange={(e) => {
              setOverdue(e.target.checked);
              setNumber(1);
            }}
          />{" "}
          Overdue only
        </label>
        <Link to="/calendar" className="text-link">
          Open calendar
        </Link>
      </div>
      <State query={query}>
        {(data) => (
          <>
            {data.items.length ? (
              <div className="stack">
                {data.items.map((item) => (
                  <article key={item._id} className="list-row">
                    <button
                      className="icon-button"
                      aria-label={
                        (item.status === "Completed"
                          ? "Reopen "
                          : "Complete ") + item.title
                      }
                      onClick={() =>
                        action("patch", "/assignments/" + item._id, {
                          status:
                            item.status === "Completed"
                              ? "Pending"
                              : "Completed",
                        })
                      }
                    >
                      <Check size={20} />
                    </button>
                    <div className="grow">
                      <h3>{item.title}</h3>
                      <p>
                        {item.subject} · {prettyTime(item.deadline)}
                      </p>
                      {item.description && <p>{item.description}</p>}
                    </div>
                    <Badge
                      kind={
                        item.status === "Completed"
                          ? "mint"
                          : new Date(item.deadline) < new Date()
                            ? "rose"
                            : ""
                      }
                    >
                      {item.status !== "Completed" &&
                      new Date(item.deadline) < new Date()
                        ? "Overdue"
                        : item.status}
                    </Badge>
                    <Badge>{item.priority}</Badge>
                    <div className="inline">
                      <button
                        className="icon-button"
                        aria-label={"Edit " + item.title}
                        onClick={() => setEditing(item)}
                      >
                        <Pencil size={17} />
                      </button>
                      <button
                        className="icon-button"
                        aria-label={"Delete " + item.title}
                        onClick={() => setRemove(item)}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <Empty
                title="No assignments found"
                detail="Create a new assignment or change the filters."
              />
            )}
            <Pagination data={data} number={number} setNumber={setNumber} />
          </>
        )}
      </State>
      {id && !current && <State query={selected}>{() => null}</State>}
      {(create || current) && (
        <Modal
          title={create ? "New assignment" : "Edit assignment"}
          close={close}
        >
          <Form
            key={current?._id || "new"}
            fields={assignmentFields}
            initial={current || {}}
            cancel={close}
            label={create ? "Create assignment" : "Save changes"}
            submit={async (data) => {
              await mutate(
                create ? "post" : "patch",
                create ? "/assignments" : "/assignments/" + current._id,
                data,
              );
              toast.success("Assignment saved.");
              close();
            }}
          />
        </Modal>
      )}
      {remove && (
        <Confirm
          title="Delete this assignment?"
          detail={remove.title}
          close={() => setRemove(null)}
          onConfirm={() =>
            action(
              "delete",
              "/assignments/" + remove._id,
              undefined,
              "Assignment deleted.",
            )
          }
        />
      )}
    </>
  );
}
const resourceFields = [
  { name: "title", max: 160 },
  { name: "description", type: "textarea" },
  { name: "subject", max: 100 },
  { name: "category", max: 100 },
  {
    name: "resourceType",
    options: [
      "Educational link",
      "Study notes",
      "Reference material",
      "Practice material",
      "Project resource",
    ],
    default: "Educational link",
  },
  { name: "resourceUrl", label: "Resource URL", type: "url" },
  {
    name: "tags",
    type: "tags",
    optional: true,
    placeholder: "Use commas to separate tags",
  },
];
export function Resources() {
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("");
  const [number, setNumber] = useState(1);
  const [bookmarked, setBookmarked] = useState(false);
  const [show, setShow] = useState(false);
  const query = useQuery(
    "/resources",
    {
      search,
      subject,
      category,
      view: bookmarked ? "bookmarked" : undefined,
      page: number,
      limit: 15,
    },
    true,
  );
  return (
    <>
      <Heading
        title="Academic resource library"
        description="Find study material and share references with your campus."
        action={
          <button className="button primary" onClick={() => setShow(true)}>
            <Plus size={18} /> Submit resource
          </button>
        }
      />
      <div className="filters">
        <Filters
          search={search}
          setSearch={(value) => {
            setSearch(value);
            setNumber(1);
          }}
          placeholder="Search resources"
        />
        <input
          placeholder="Filter by subject"
          aria-label="Filter by subject"
          value={subject}
          onChange={(e) => {
            setSubject(e.target.value);
            setNumber(1);
          }}
        />
        <input
          placeholder="Filter by category"
          aria-label="Filter by category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setNumber(1);
          }}
        />
        <button
          className={"button " + (bookmarked ? "primary" : "")}
          aria-pressed={bookmarked}
          onClick={() => {
            setBookmarked(!bookmarked);
            setNumber(1);
          }}
        >
          <Bookmark size={17} /> Bookmarks
        </button>
      </div>
      <State query={query}>
        {(data) => (
          <>
            {data.items.length ? (
              <div className="tiles">
                {data.items.map((item) => (
                  <article className="panel resource" key={item._id}>
                    <div className="inline">
                      <div className="feature-icon">
                        <BookOpen size={20} />
                      </div>
                      <Badge>{item.subject}</Badge>
                      {item.moderationStatus !== "approved" && (
                        <Badge kind="peach">{item.moderationStatus}</Badge>
                      )}
                    </div>
                    <h3>
                      <Link to={"/resources/" + item._id}>{item.title}</Link>
                    </h3>
                    <p>{item.description}</p>
                    <Link className="text-link" to={"/resources/" + item._id}>
                      View resource <ArrowUpRight size={15} />
                    </Link>
                  </article>
                ))}
              </div>
            ) : (
              <Empty title="No resources found" />
            )}
            <Pagination data={data} number={number} setNumber={setNumber} />
          </>
        )}
      </State>
      {show && (
        <Modal title="Submit a resource" close={() => setShow(false)}>
          <Form
            fields={resourceFields}
            label="Submit for review"
            cancel={() => setShow(false)}
            submit={async (data) => {
              await mutate("post", "/resources", data);
              toast.success("Resource submitted for review.");
              setShow(false);
            }}
          />
        </Modal>
      )}
    </>
  );
}
export function ResourceDetails() {
  const { id } = useParams();
  const { user } = useCampus();
  const [edit, setEdit] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const path = "/resources/" + id;
  const query = useQuery(path, {}, true);
  return (
    <>
      <Link className="text-link back" to="/resources">
        <ArrowLeft size={17} /> Resource library
      </Link>
      <State query={query}>
        {(item) => (
          <>
            <Heading
              title={item.title}
              description={item.subject + " · " + item.resourceType}
            />
            <article className="panel policy">
              <div className="inline">
                <Badge>{item.category}</Badge>
                <Badge>{item.moderationStatus}</Badge>
                {item.tags.map((tag) => (
                  <Badge kind="mint" key={tag}>
                    {tag}
                  </Badge>
                ))}
              </div>
              <p className="long-text">{item.description}</p>
              <div className="inline">
                <a
                  className="button primary"
                  href={item.resourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open material <ArrowUpRight size={17} />
                </a>
                {item.moderationStatus === "approved" && (
                  <>
                    <button
                      className="button"
                      onClick={() =>
                        action(
                          item.bookmarked ? "delete" : "post",
                          path + "/bookmark",
                          undefined,
                          item.bookmarked ? "Bookmark removed." : "Bookmarked.",
                        )
                      }
                    >
                      <Bookmark size={17} />{" "}
                      {item.bookmarked ? "Remove bookmark" : "Bookmark"}
                    </button>
                    <button
                      className="button"
                      onClick={() => setConfirm("report")}
                    >
                      <Flag size={17} /> Report
                    </button>
                  </>
                )}
                {(item.contributorId === user._id || user.role === "admin") && (
                  <>
                    <button className="button" onClick={() => setEdit(true)}>
                      Edit
                    </button>
                    <button
                      className="button"
                      onClick={() => setConfirm("delete")}
                    >
                      Remove
                    </button>
                  </>
                )}
              </div>
            </article>
            {edit && (
              <Modal title="Edit resource" close={() => setEdit(false)}>
                <Form
                  fields={resourceFields}
                  initial={item}
                  cancel={() => setEdit(false)}
                  submit={async (data) => {
                    await mutate("patch", path, data);
                    toast.success("Resource saved for review.");
                    setEdit(false);
                  }}
                />
              </Modal>
            )}
            {confirm && (
              <Confirm
                title={
                  confirm === "report"
                    ? "Report this resource?"
                    : "Remove this resource from the library?"
                }
                detail={item.title}
                close={() => setConfirm(false)}
                onConfirm={() =>
                  action(
                    confirm === "report" ? "post" : "delete",
                    path + (confirm === "report" ? "/report" : ""),
                    undefined,
                    confirm === "report" ? "Report sent." : "Resource removed.",
                  )
                }
              />
            )}
          </>
        )}
      </State>
    </>
  );
}
const entryTone = {
  Assignment: "rose",
  "Registered event": "mint",
  "Campus event": "indigo",
  Announcement: "peach",
};
export function Calendar() {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [mode, setMode] = useState("month");
  const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
  const end = addDays(endOfWeek(endOfMonth(month), { weekStartsOn: 1 }), 1);
  const query = useQuery(
    "/calendar",
    {
      start: (mode === "agenda" ? month : start).toISOString(),
      end: (mode === "agenda" ? addMonths(month, 1) : end).toISOString(),
    },
    true,
  );
  const days = [];
  for (let day = start; day < end; day = addDays(day, 1)) days.push(day);
  return (
    <>
      <Heading
        title="Academic calendar"
        description="See coursework deadlines, events, and academic announcements in local time."
      />
      <article className="panel calendar">
        <div className="section-head">
          <div className="inline">
            <button
              className="icon-button"
              aria-label="Previous month"
              onClick={() => setMonth(addMonths(month, -1))}
            >
              <ChevronLeft size={19} />
            </button>
            <h2>{format(month, "MMMM yyyy")}</h2>
            <button
              className="icon-button"
              aria-label="Next month"
              onClick={() => setMonth(addMonths(month, 1))}
            >
              <ChevronRight size={19} />
            </button>
          </div>
          <div className="inline">
            <button
              className="button small"
              onClick={() => setMonth(startOfMonth(new Date()))}
            >
              Today
            </button>
            <button
              className={"button small " + (mode === "month" ? "primary" : "")}
              aria-pressed={mode === "month"}
              onClick={() => setMode("month")}
            >
              Month
            </button>
            <button
              className={"button small " + (mode === "agenda" ? "primary" : "")}
              aria-pressed={mode === "agenda"}
              onClick={() => setMode("agenda")}
            >
              Agenda
            </button>
          </div>
        </div>
        <div className="inline calendar-legend">
          {Object.entries(entryTone).map(([label, tone]) => (
            <Badge key={label} kind={tone}>
              {label}
            </Badge>
          ))}
        </div>
        <State query={query}>
          {(items) =>
            mode === "agenda" ? (
              items.length ? (
                <ul className="linked-list">
                  {items.map((item) => (
                    <li key={item.type + item.id}>
                      <Badge kind={entryTone[item.type]}>{item.type}</Badge>
                      <Link to={item.path}>{item.title}</Link>
                      <small>{prettyTime(item.date)}</small>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty title="No entries this month" />
              )
            ) : (
              <div className="calendar-scroll">
                <div className="calendar-grid">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
                    (day) => (
                      <strong key={day}>{day}</strong>
                    ),
                  )}
                  {days.map((day) => (
                    <div
                      className={
                        "calendar-cell " +
                        (!isSameMonth(day, month) ? "outside " : "") +
                        (isSameDay(day, new Date()) ? "today" : "")
                      }
                      key={day.toISOString()}
                    >
                      <span>{day.getDate()}</span>
                      {items
                        .filter((item) => isSameDay(day, new Date(item.date)))
                        .map((item) => (
                          <Link
                            title={item.title}
                            key={item.type + item.id}
                            className={"calendar-entry " + entryTone[item.type]}
                            to={item.path}
                          >
                            {item.title}
                          </Link>
                        ))}
                    </div>
                  ))}
                </div>
              </div>
            )
          }
        </State>
      </article>
    </>
  );
}
