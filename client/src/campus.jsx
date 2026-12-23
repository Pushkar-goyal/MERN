import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  MapPin,
  Users,
} from "lucide-react";
import {
  action,
  Badge,
  Confirm,
  Empty,
  Filters,
  Heading,
  NoticeList,
  Pagination,
  prettyTime,
  State,
  Tile,
} from "./components";
import { useCampus, useQuery } from "./context";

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
export const eventCategories = [
  "Academic",
  "Campus",
  "Workshop",
  "Career",
  ...clubCategories,
];
export function CampusDirectory({ kind, joined = false }) {
  const isClub = kind === "club";
  const path = isClub ? "/clubs" : "/events";
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [number, setNumber] = useState(1);
  const { user } = useCampus();
  const query = useQuery(
    path,
    {
      search,
      category,
      view: joined ? "joined" : undefined,
      page: number,
      limit: 12,
    },
    true,
  );
  const title = isClub
    ? joined
      ? "My clubs"
      : "Clubs directory"
    : "Campus events";
  return (
    <section className={"view " + (!user ? "public-container" : "")}>
      <Heading
        title={title}
        description={
          joined
            ? "Clubs you’ve joined."
            : isClub
              ? "Explore student organizations and find a community."
              : "Discover workshops, meetups, and upcoming campus activities."
        }
        action={
          user && (
            <Link
              className="button"
              to={isClub ? (joined ? "/clubs" : "/my-clubs") : "/my-events"}
            >
              {isClub
                ? joined
                  ? "Browse clubs"
                  : "My clubs"
                : "My registrations"}
              <ArrowRight size={16} />
            </Link>
          )
        }
      />
      <Filters
        search={search}
        setSearch={(value) => {
          setSearch(value);
          setNumber(1);
        }}
        options={isClub ? clubCategories : eventCategories}
        value={category}
        setValue={(value) => {
          setCategory(value);
          setNumber(1);
        }}
        placeholder={isClub ? "Search clubs" : "Search events"}
      />
      <State query={query}>
        {(data) => (
          <>
            {data.items.length ? (
              <div className="tiles">
                {data.items.map((item, index) => (
                  <Tile
                    key={item._id}
                    item={item}
                    kind={kind}
                    index={index}
                    to={path + "/" + item._id}
                  />
                ))}
              </div>
            ) : (
              <Empty
                title={isClub ? "No clubs found" : "No events found"}
                detail="Try adjusting the search or category filter."
              />
            )}
            <Pagination data={data} number={number} setNumber={setNumber} />
          </>
        )}
      </State>
    </section>
  );
}
export function CampusDetails({ kind }) {
  const { id } = useParams();
  const { user } = useCampus();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const isClub = kind === "club";
  const path = (isClub ? "/clubs/" : "/events/") + id;
  const query = useQuery(path, {}, true);
  async function join() {
    setBusy(true);
    try {
      await action(
        "post",
        path + (isClub ? "/join" : "/register"),
        undefined,
        isClub ? "You joined the club." : "Your registration is confirmed.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={"view " + (!user ? "public-container" : "")}>
      <Link className="text-link back" to={isClub ? "/clubs" : "/events"}>
        <ArrowLeft size={17} /> {isClub ? "All clubs" : "All events"}
      </Link>
      <State query={query}>
        {(item) => {
          const active = isClub ? item.joined : item.registered;
          const closed =
            !isClub &&
            (item.status !== "active" ||
              !item.registrationOpen ||
              new Date(item.registrationDeadline) <= new Date() ||
              item.capacity <= item.registeredCount);
          const title = item.name || item.title;
          return (
            <>
              <div className="detail-hero">
                <div>
                  <Badge>{item.category}</Badge>
                  <h1>{title}</h1>
                  <p>
                    {isClub ? (
                      <>
                        <Users size={19} /> {item.memberCount} members
                      </>
                    ) : (
                      <>
                        <CalendarDays size={19} /> {prettyTime(item.startDate)}{" "}
                        <MapPin size={18} /> {item.venue}
                      </>
                    )}
                  </p>
                </div>
                {item.image && <img src={item.image} alt="" />}
              </div>
              <div className="detail-grid">
                <article className="panel">
                  <h2>About this {kind}</h2>
                  <p className="long-text">{item.description}</p>
                  {isClub && (
                    <>
                      <h3>Upcoming events</h3>
                      {item.events.length ? (
                        <ul className="linked-list">
                          {item.events.map((event) => (
                            <li key={event._id}>
                              <Link to={"/events/" + event._id}>
                                {event.title}
                              </Link>
                              <small>{prettyTime(event.startDate)}</small>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <Empty title="No upcoming club events" />
                      )}
                      <h3>Club announcements</h3>
                      <NoticeList items={item.announcements} />
                    </>
                  )}
                </article>
                <aside className="panel detail-side">
                  <h2>{isClub ? "Membership" : "Registration"}</h2>
                  {isClub ? (
                    <p>
                      Coordinator{" "}
                      <strong>
                        {item.coordinatorId?.name || "Unassigned"}
                      </strong>
                    </p>
                  ) : (
                    <>
                      <p>
                        Organizer <strong>{item.organizerId?.name}</strong>
                      </p>
                      <p>
                        Ends <strong>{prettyTime(item.endDate)}</strong>
                      </p>
                      <p>
                        Registration closes{" "}
                        <strong>{prettyTime(item.registrationDeadline)}</strong>
                      </p>
                      <p>
                        Remaining spots{" "}
                        <strong>
                          {Math.max(0, item.capacity - item.registeredCount)} /{" "}
                          {item.capacity}
                        </strong>
                      </p>
                    </>
                  )}
                  {!user ? (
                    <Link
                      className="button primary"
                      to="/login"
                      state={{ from: path }}
                    >
                      Sign in to {isClub ? "join" : "register"}
                    </Link>
                  ) : active ? (
                    <>
                      <Badge kind="mint">
                        {isClub ? "Member" : "Registered"}
                      </Badge>
                      <button
                        className="button"
                        onClick={() => setConfirm(true)}
                      >
                        {isClub ? "Leave club" : "Cancel registration"}
                      </button>
                    </>
                  ) : (
                    <button
                      className="button primary"
                      disabled={closed || busy}
                      onClick={join}
                    >
                      {closed
                        ? "Registration closed"
                        : isClub
                          ? "Join club"
                          : "Register for event"}
                    </button>
                  )}
                </aside>
              </div>
              {confirm && (
                <Confirm
                  title={
                    isClub ? "Leave this club?" : "Cancel your registration?"
                  }
                  detail={title}
                  close={() => setConfirm(false)}
                  onConfirm={() =>
                    action(
                      "delete",
                      path + (isClub ? "/membership" : "/registration"),
                      undefined,
                      isClub ? "You left the club." : "Registration cancelled.",
                    )
                  }
                />
              )}
            </>
          );
        }}
      </State>
    </section>
  );
}
export function MyEvents() {
  const [number, setNumber] = useState(1);
  const query = useQuery("/users/me/events", { page: number, limit: 12 }, true);
  return (
    <>
      <Heading
        title="My event registrations"
        description="View your active registrations and event updates."
        action={
          <Link className="button primary" to="/events">
            Browse events <ArrowRight size={17} />
          </Link>
        }
      />
      <State query={query}>
        {(data) => (
          <>
            {data.items.length ? (
              <div className="stack">
                {data.items
                  .filter((item) => item.eventId)
                  .map(({ _id, eventId: event }) => (
                    <article className="list-row" key={_id}>
                      <div className="feature-icon">
                        <CalendarDays size={19} />
                      </div>
                      <div className="grow">
                        <h3>
                          <Link to={"/events/" + event._id}>{event.title}</Link>
                        </h3>
                        <p>
                          {prettyTime(event.startDate)} · {event.venue}
                        </p>
                      </div>
                      <Badge
                        kind={event.status === "cancelled" ? "rose" : "mint"}
                      >
                        {event.status === "cancelled"
                          ? "Event cancelled"
                          : "Registered"}
                      </Badge>
                      <Link
                        className="icon-button"
                        aria-label={"View " + event.title}
                        to={"/events/" + event._id}
                      >
                        <ArrowRight size={18} />
                      </Link>
                    </article>
                  ))}
              </div>
            ) : (
              <Empty
                title="No registrations yet"
                detail="Register for an event to see it here."
              />
            )}
            <Pagination data={data} number={number} setNumber={setNumber} />
          </>
        )}
      </State>
    </>
  );
}
