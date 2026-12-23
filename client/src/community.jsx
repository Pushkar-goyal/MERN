import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, PackageSearch, Plus, Trash2 } from "lucide-react";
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
  NoticeList,
  Pagination,
  prettyDate,
  State,
} from "./components";
import { useCampus, useQuery } from "./context";
import { mutate } from "./api";
import { Avatar, ThemeButton } from "./layout";

export const announcementCategories = [
  "Academic",
  "Campus Events",
  "Club Activities",
  "General",
  "Important Updates",
];
const itemCategories = [
  "Electronics",
  "Books",
  "Stationery",
  "Bags",
  "Accessories",
  "Other",
];
const reportFields = [
  { name: "title", max: 160 },
  { name: "description", type: "textarea", max: 2000 },
  { name: "reportType", label: "Report type", options: ["lost", "found"] },
  { name: "category", options: itemCategories },
  { name: "location", label: "Approximate campus location", max: 160 },
  { name: "incidentDate", type: "date" },
];
export function LostForm() {
  const navigate = useNavigate();
  return (
    <>
      <Heading
        title="Report a lost or found item"
        description="Describe the item and its approximate campus location. Keep contact and identity document details private."
      />
      <article className="panel form-panel">
        <Form
          fields={reportFields}
          label="Submit report"
          cancel={() => navigate("/lost-found")}
          submit={async (data) => {
            await mutate("post", "/lost-found", data);
            toast.success("Report submitted for moderation.");
            navigate("/lost-found?mine=1");
          }}
        />
      </article>
    </>
  );
}
export function LostFound() {
  const [params, setParams] = useSearchParams();
  const [number, setNumber] = useState(1);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [reportType, setType] = useState("");
  const [status, setStatus] = useState("");
  const mine = params.get("mine") === "1";
  const id = params.get("item");
  const query = useQuery(
    "/lost-found",
    {
      search,
      category,
      reportType,
      status,
      view: mine ? "mine" : undefined,
      page: number,
      limit: 15,
    },
    true,
  );
  function details(item) {
    setParams({ ...Object.fromEntries(params), item: item._id });
  }
  function close() {
    const next = new URLSearchParams(params);
    next.delete("item");
    setParams(next);
  }
  return (
    <>
      <Heading
        title="Lost and found"
        description="Help reunite campus belongings with their owners."
        action={
          <Link className="button primary" to="/lost-found/new">
            <Plus size={18} /> Report an item
          </Link>
        }
      />
      <div className="filters">
        <Filters
          search={search}
          setSearch={(value) => {
            setSearch(value);
            setNumber(1);
          }}
          options={itemCategories}
          value={category}
          setValue={(value) => {
            setCategory(value);
            setNumber(1);
          }}
          placeholder="Search items"
        />
        <select
          value={reportType}
          aria-label="Report type"
          onChange={(e) => {
            setType(e.target.value);
            setNumber(1);
          }}
        >
          <option value="">All report types</option>
          <option value="lost">Lost</option>
          <option value="found">Found</option>
        </select>
        <select
          value={status}
          aria-label="Report status"
          onChange={(e) => {
            setStatus(e.target.value);
            setNumber(1);
          }}
        >
          <option value="">All statuses</option>
          {["Open", "Claim Pending", "Resolved"].map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
        <button
          className={"button " + (mine ? "primary" : "")}
          aria-pressed={mine}
          onClick={() => {
            setParams(mine ? {} : { mine: "1" });
            setNumber(1);
          }}
        >
          My reports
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
                        <PackageSearch size={21} />
                      </div>
                      <Badge
                        kind={item.reportType === "found" ? "mint" : "rose"}
                      >
                        {item.reportType}
                      </Badge>
                      <Badge>{item.status}</Badge>
                    </div>
                    <h3>{item.title}</h3>
                    <p>
                      {item.location} · {prettyDate(item.incidentDate)}
                    </p>
                    <p>{item.description}</p>
                    {item.moderationStatus !== "approved" && (
                      <Badge kind="peach">{item.moderationStatus}</Badge>
                    )}
                    <button className="text-link" onClick={() => details(item)}>
                      View report
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <Empty title="No matching reports" />
            )}
            <Pagination data={data} number={number} setNumber={setNumber} />
          </>
        )}
      </State>
      {id && <ReportDetails key={id} id={id} close={close} />}
    </>
  );
}
function ReportDetails({ id, close }) {
  const { user } = useCampus();
  const path = "/lost-found/" + id;
  const query = useQuery(path, {}, true);
  const [mode, setMode] = useState("");
  const [confirm, setConfirm] = useState(null);
  return (
    <Modal title={query.data?.title || "Item report"} close={close}>
      <State query={query}>
        {(item) => (
          <div className="stack">
            <div className="inline">
              <Badge>{item.reportType}</Badge>
              <Badge>{item.status}</Badge>
              <Badge>{item.category}</Badge>
            </div>
            <p>
              {item.location} · {prettyDate(item.incidentDate)}
            </p>
            <p className="long-text">{item.description}</p>
            {item.owner && item.status !== "Resolved" && (
              <div className="inline">
                {item.status === "Open" && (
                  <button
                    className="button"
                    onClick={() => setMode(mode === "edit" ? "" : "edit")}
                  >
                    Edit report
                  </button>
                )}
                <button
                  className="button"
                  onClick={() =>
                    setConfirm({
                      title: "Resolve this report?",
                      path,
                      method: "patch",
                      data: { status: "Resolved" },
                    })
                  }
                >
                  Resolve report
                </button>
              </div>
            )}
            {mode === "edit" && (
              <Form
                fields={reportFields}
                initial={item}
                cancel={() => setMode("")}
                submit={async (data) => {
                  await mutate("patch", path, data);
                  toast.success("Report updated and sent for review.");
                  setMode("");
                }}
              />
            )}
            {!item.owner &&
              item.reportType === "found" &&
              item.status !== "Resolved" &&
              item.moderationStatus === "approved" &&
              !item.claims.length &&
              (mode === "claim" ? (
                <Form
                  fields={[
                    {
                      name: "claimDescription",
                      label: "Private description of how to identify your item",
                      type: "textarea",
                      max: 1000,
                    },
                  ]}
                  label="Submit claim"
                  cancel={() => setMode("")}
                  submit={async (data) => {
                    await mutate("post", path + "/claims", data);
                    toast.success("Claim submitted.");
                    setMode("");
                  }}
                />
              ) : (
                <button
                  className="button primary"
                  onClick={() => setMode("claim")}
                >
                  Submit ownership claim
                </button>
              ))}
            {!!item.claims.length && (
              <div className="stack">
                <h3>Ownership claims</h3>
                {item.claims.map((claim) => (
                  <article className="notice" key={claim._id}>
                    <Badge>{claim.status}</Badge>
                    <p>{claim.claimDescription}</p>
                    {(item.owner || user.role === "admin") &&
                      claim.status === "pending" && (
                        <div className="inline">
                          {["approved", "rejected"].map((status) => (
                            <button
                              key={status}
                              className="button small"
                              onClick={() =>
                                setConfirm({
                                  title:
                                    status === "approved"
                                      ? "Approve this claim?"
                                      : "Reject this claim?",
                                  path: "/lost-found/claims/" + claim._id,
                                  method: "patch",
                                  data: { status },
                                })
                              }
                            >
                              {status === "approved" ? "Approve" : "Reject"}
                            </button>
                          ))}
                        </div>
                      )}
                  </article>
                ))}
              </div>
            )}
            {confirm && (
              <Confirm
                title={confirm.title}
                detail={item.title}
                close={() => setConfirm(null)}
                onConfirm={() =>
                  action(confirm.method, confirm.path, confirm.data)
                }
              />
            )}
          </div>
        )}
      </State>
    </Modal>
  );
}
export function Announcements() {
  const [params] = useSearchParams();
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [number, setNumber] = useState(1);
  const selected = params.get("item");
  const query = useQuery(
    "/announcements",
    { search, category, page: number, limit: 15 },
    true,
  );
  const detail = useQuery(selected ? "/announcements/" + selected : null);
  return (
    <>
      <Heading
        title="Campus announcements"
        description="Updates from across campus and the clubs you follow."
      />
      <Filters
        search={search}
        setSearch={(value) => {
          setSearch(value);
          setNumber(1);
        }}
        options={announcementCategories}
        value={category}
        setValue={(value) => {
          setCategory(value);
          setNumber(1);
        }}
        placeholder="Search announcements"
      />
      {selected && (
        <State query={detail}>
          {(item) => (
            <div className="selected-notice">
              <NoticeList items={[item]} />
            </div>
          )}
        </State>
      )}
      <State query={query}>
        {(data) => (
          <>
            <NoticeList
              items={data.items.filter((item) => item._id !== selected)}
            />
            <Pagination data={data} number={number} setNumber={setNumber} />
          </>
        )}
      </State>
    </>
  );
}
export function Notifications() {
  const [number, setNumber] = useState(1);
  const query = useQuery("/notifications", { page: number, limit: 20 }, true);
  return (
    <>
      <Heading
        title="Notifications"
        description={
          query.data
            ? query.data.unread + " unread notifications"
            : "Campus and personal activity updates."
        }
        action={
          <button
            className="button"
            disabled={!query.data?.unread}
            onClick={() =>
              action(
                "patch",
                "/notifications/read-all",
                undefined,
                "All notifications marked as read.",
              )
            }
          >
            <Check size={17} /> Mark all as read
          </button>
        }
      />
      <State query={query}>
        {(data) => (
          <>
            {data.items.length ? (
              <div className="stack">
                {data.items.map((item) => (
                  <article
                    className={"list-row " + (!item.isRead ? "unread" : "")}
                    key={item._id}
                  >
                    <Badge>{item.type}</Badge>
                    <div className="grow">
                      <h3>{item.title}</h3>
                      <p>
                        {item.message} · {prettyDate(item.createdAt)}
                      </p>
                    </div>
                    {!item.isRead && (
                      <button
                        className="icon-button"
                        aria-label={"Mark " + item.title + " as read"}
                        onClick={() =>
                          action(
                            "patch",
                            "/notifications/" + item._id + "/read",
                          )
                        }
                      >
                        <Check size={18} />
                      </button>
                    )}
                    <button
                      className="icon-button"
                      aria-label={"Delete notification " + item.title}
                      onClick={() =>
                        action(
                          "delete",
                          "/notifications/" + item._id,
                          undefined,
                          "Notification deleted.",
                        )
                      }
                    >
                      <Trash2 size={17} />
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <Empty title="You’re all caught up" />
            )}
            <Pagination data={data} number={number} setNumber={setNumber} />
          </>
        )}
      </State>
    </>
  );
}
export function Profile() {
  const { user, setUser, theme } = useCampus();
  const fields = [
    { name: "name", max: 100 },
    { name: "department", optional: true, max: 100 },
    { name: "academicYear", optional: true, max: 30 },
    { name: "avatar", label: "Avatar URL", type: "url", optional: true },
  ];
  return (
    <>
      <Heading
        title="Profile settings"
        description="Update your account details and appearance."
      />
      <div className="detail-grid">
        <article className="panel">
          <div className="profile-card inline">
            <Avatar user={user} />
            <div>
              <h2>{user.name}</h2>
              <p>{user.email}</p>
            </div>
            <Badge>{user.role}</Badge>
          </div>
          <Form
            fields={fields}
            initial={user}
            submit={async (data) => {
              setUser(await mutate("patch", "/users/me", data));
              toast.success("Profile updated.");
            }}
          />
        </article>
        <aside className="panel">
          <h2>Appearance</h2>
          <div className="inline">
            <span>{theme === "dark" ? "Dark theme" : "Light theme"}</span>
            <ThemeButton />
          </div>
        </aside>
      </div>
    </>
  );
}
