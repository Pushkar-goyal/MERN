import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Inbox,
  Search,
  X,
} from "lucide-react";
import { format } from "date-fns";
import { useForm } from "react-hook-form";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import { message, mutate } from "./api";

export const prettyDate = (value) =>
  value ? format(new Date(value), "MMM d, yyyy") : "";
export const prettyTime = (value) =>
  value ? format(new Date(value), "MMM d · h:mm a") : "";
export const labelFor = (key) =>
  key.replace(/([A-Z])/g, " $1").replace(/^./, (char) => char.toUpperCase());
export function Brand() {
  return (
    <Link className="brand" to="/">
      <img src="/logo.svg" alt="" width="38" height="38" />
      <span>
        Campus<span>Connect</span>
      </span>
    </Link>
  );
}
export function Heading({ eyebrow, title, description, action }) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}
export function Empty({
  title = "Nothing here yet",
  detail = "New items will appear here when available.",
}) {
  return (
    <div className="empty">
      <Inbox size={27} />
      <h3>{title}</h3>
      <p>{detail}</p>
    </div>
  );
}
export function State({ query, children }) {
  if (query.error)
    return (
      <div className="problem" role="alert">
        <CircleAlert size={22} />
        <div>
          <strong>Unable to load this view</strong>
          <p>{query.error}</p>
          <button className="button small" onClick={query.reload}>
            Try again
          </button>
        </div>
      </div>
    );
  if (query.loading)
    return (
      <div className="skeleton-grid" role="status" aria-label="Loading">
        <div />
        <div />
        <div />
      </div>
    );
  return query.data ? children(query.data) : null;
}
export function Badge({ children, kind = "" }) {
  return <span className={"badge " + kind}>{children}</span>;
}
export function NoticeList({ items }) {
  if (!items.length) return <Empty title="No announcements" />;
  return (
    <div className="stack">
      {items.map((item) => (
        <article className="notice" key={item._id}>
          <div className="inline">
            {item.pinned && <Badge kind="mint">Pinned</Badge>}
            <Badge>{item.category}</Badge>
            <small>{prettyDate(item.createdAt)}</small>
          </div>
          <h3>{item.title}</h3>
          <p>{item.content}</p>
        </article>
      ))}
    </div>
  );
}
export function Tile({ item, to, kind = "event", index = 0 }) {
  const tones = ["indigo", "mint", "peach", "rose", "blue", "violet"];
  const name = item.title || item.name;
  return (
    <motion.article
      className="tile"
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
    >
      <Link
        to={to}
        className={"tile-art " + tones[index % tones.length]}
        tabIndex={-1}
        aria-hidden="true"
      >
        {item.image ? (
          <img src={item.image} alt="" loading="lazy" />
        ) : (
          <>
            <span className="art-orbit" />
            <span className="art-dot" />
            <span className="art-letter">{name.slice(0, 1)}</span>
          </>
        )}
        {kind === "event" && (
          <span className="date-chip">
            {format(new Date(item.startDate), "MMM")}
            <strong>{format(new Date(item.startDate), "d")}</strong>
          </span>
        )}
      </Link>
      <div className="tile-body">
        <Badge>{item.category}</Badge>
        <h3>
          <Link to={to}>{name}</Link>
        </h3>
        <p className="tile-description">{item.description}</p>
        <div className="tile-meta">
          <span>
            {kind === "event" ? (
              <>
                <CalendarDays size={15} />
                {item.venue}
              </>
            ) : (
              item.memberCount + " members"
            )}
          </span>
          <Link to={to} aria-label={"View " + name}>
            <ArrowRight size={18} />
          </Link>
        </div>
      </div>
    </motion.article>
  );
}
export function Filters({
  search,
  setSearch,
  options = [],
  value,
  setValue,
  all = "All categories",
  placeholder = "Search",
}) {
  return (
    <div className="filters">
      <label className="search">
        <Search size={18} />
        <input
          aria-label={placeholder}
          placeholder={placeholder}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {!!options.length && (
        <select
          aria-label={all}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        >
          <option value="">{all}</option>
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      )}
    </div>
  );
}
export function Pagination({ data, number, setNumber }) {
  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  return pages > 1 || number > 1 ? (
    <div className="pagination">
      <button
        className="icon-button"
        aria-label="Previous page"
        disabled={number <= 1}
        onClick={() => setNumber(number - 1)}
      >
        <ChevronLeft />
      </button>
      <span>
        Page {number} of {pages}
      </span>
      <button
        className="icon-button"
        aria-label="Next page"
        disabled={number >= pages}
        onClick={() => setNumber(number + 1)}
      >
        <ChevronRight />
      </button>
    </div>
  ) : null;
}
export function Modal({ title, close, children }) {
  const dialog = useRef();
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => {
      if (node.open) node.close();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="dialog-title"
    >
      <div className="dialog-head">
        <h2 id="dialog-title">{title}</h2>
        <button
          type="button"
          className="icon-button"
          onClick={close}
          aria-label="Close dialog"
        >
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Confirm({ title, detail, close, onConfirm }) {
  const [busy, setBusy] = useState(false);
  async function confirm() {
    setBusy(true);
    try {
      if ((await onConfirm()) !== null) close();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={title} close={close}>
      <p className="muted">{detail}</p>
      <div className="form-actions">
        <button className="button" onClick={close} disabled={busy}>
          Go back
        </button>
        <button className="button danger" onClick={confirm} disabled={busy}>
          {busy ? "Working…" : "Confirm"}
        </button>
      </div>
    </Modal>
  );
}
function fieldValue(value, type) {
  if (!value) return value ?? "";
  if (type === "datetime-local")
    return format(new Date(value), "yyyy-MM-dd'T'HH:mm");
  if (type === "date") return format(new Date(value), "yyyy-MM-dd");
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "object") return value._id || "";
  return value;
}
export function Form({
  fields,
  initial = {},
  submit,
  label = "Save changes",
  cancel,
}) {
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { isSubmitting, errors },
  } = useForm({
    defaultValues: Object.fromEntries(
      fields.map((field) => [
        field.name,
        fieldValue(initial[field.name] ?? field.default, field.type),
      ]),
    ),
  });
  async function save(values) {
    setError("");
    const data = {};
    for (const field of fields) {
      const value = values[field.name];
      if (field.type === "checkbox") data[field.name] = Boolean(value);
      else if (!value && field.optional) data[field.name] = field.empty ?? "";
      else if (field.type === "datetime-local" || field.type === "date")
        data[field.name] = new Date(
          field.type === "date" ? value + "T12:00" : value,
        ).toISOString();
      else if (field.type === "number") data[field.name] = Number(value);
      else if (field.type === "tags")
        data[field.name] = value
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
      else data[field.name] = value;
    }
    try {
      await submit(data);
    } catch (error) {
      setError(message(error));
    }
  }
  return (
    <form onSubmit={handleSubmit(save)} className="form stack">
      {fields.map((field) => {
        const name = field.label || labelFor(field.name);
        const props = {
          id: "field-" + field.name,
          ...register(field.name, {
            required:
              !field.optional && field.type !== "checkbox"
                ? name + " is required."
                : false,
          }),
          "aria-invalid": Boolean(errors[field.name]),
          placeholder: field.placeholder,
          autoComplete: field.autoComplete,
        };
        return (
          <div
            className={"field " + (field.type === "checkbox" ? "check" : "")}
            key={field.name}
          >
            <label htmlFor={props.id}>
              {name}
              {field.optional && field.type !== "checkbox" && (
                <small>Optional</small>
              )}
            </label>
            {field.type === "textarea" ? (
              <textarea {...props} rows="4" maxLength={field.max || 5000} />
            ) : field.options ? (
              <select {...props}>
                <option value="">Select {name.toLowerCase()}</option>
                {field.options.map((option) => (
                  <option
                    key={option.value ?? option}
                    value={option.value ?? option}
                  >
                    {option.label ?? option}
                  </option>
                ))}
              </select>
            ) : (
              <input
                {...props}
                type={field.type === "tags" ? "text" : field.type || "text"}
                maxLength={field.max}
                min={field.min}
                max={field.type === "number" ? field.max : undefined}
              />
            )}
            {errors[field.name] && (
              <span className="field-error">{errors[field.name].message}</span>
            )}
          </div>
        );
      })}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        {cancel && (
          <button type="button" className="button" onClick={cancel}>
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="button primary"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Saving…" : label}
        </button>
      </div>
    </form>
  );
}
export async function action(method, path, data, success = "Changes saved.") {
  try {
    const item = await mutate(method, path, data);
    toast.success(success);
    return item === null ? true : item;
  } catch (error) {
    toast.error(message(error));
    return null;
  }
}
