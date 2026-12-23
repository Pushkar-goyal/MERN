import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Plus,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { format } from "date-fns";
import { Badge, Empty, Heading, prettyTime, State } from "./components";
import { useCampus, useQuery } from "./context";

export function Metrics({ items }) {
  return (
    <div className="metrics">
      {items.map(([label, value, Icon, tone]) => (
        <article className="metric" key={label}>
          <span className={"metric-icon " + (tone || "indigo")}>
            {Icon && <Icon size={19} />}
          </span>
          <div>
            <p>{label}</p>
            <strong>{value}</strong>
          </div>
        </article>
      ))}
    </div>
  );
}
export function Chart({ title, rows }) {
  return (
    <article className="panel chart">
      <h2>{title}</h2>
      {rows.some((row) => row.value > 0) ? (
        <div
          role="img"
          aria-label={rows.map((row) => row._id + ": " + row.value).join(", ")}
          className="chart-area"
        >
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            minHeight={0}
            initialDimension={{ width: 360, height: 200 }}
          >
            <BarChart
              data={rows}
              margin={{ top: 12, right: 10, left: -20, bottom: 4 }}
            >
              <CartesianGrid
                vertical={false}
                stroke="var(--line)"
                strokeDasharray="4 4"
              />
              <XAxis
                dataKey="_id"
                tick={{ fill: "var(--muted)", fontSize: 11 }}
                tickFormatter={(name) =>
                  String(name).length > 16
                    ? String(name).slice(0, 14) + "…"
                    : name
                }
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: "var(--muted)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  background: "var(--surface)",
                  color: "var(--text)",
                  borderColor: "var(--line)",
                  borderRadius: 10,
                }}
              />
              <Bar
                dataKey="value"
                name="Count"
                fill="#7774ed"
                radius={[6, 6, 0, 0]}
                maxBarSize={42}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <Empty title="No data to chart yet" />
      )}
    </article>
  );
}
function Section({ title, to, children }) {
  return (
    <article className="panel dashboard-panel">
      <div className="section-head">
        <h2>{title}</h2>
        {to && (
          <Link to={to} className="text-link">
            View all <ArrowRight size={15} />
          </Link>
        )}
      </div>
      {children}
    </article>
  );
}
export function Dashboard() {
  const { user } = useCampus();
  const query = useQuery("/dashboard", {}, true);
  return (
    <>
      <Heading
        eyebrow={format(new Date(), "EEEE, MMMM d")}
        title={"Welcome back, " + user.name.split(" ")[0] + "."}
        description="Here’s what’s happening across your campus."
        action={
          <Link className="button primary" to="/assignments?new=1">
            <Plus size={17} /> New assignment
          </Link>
        }
      />
      <div className="dashboard-banner">
        <div>
          <p className="eyebrow">Campus events</p>
          <h2>See what’s happening next</h2>
          <p>Explore upcoming workshops, meetups, and student activities.</p>
          <Link className="button banner-button" to="/events">
            Explore events <ArrowRight size={16} />
          </Link>
        </div>
        <div className="banner-art" aria-hidden="true">
          <CalendarDays size={75} strokeWidth={1.2} />
        </div>
      </div>
      <State query={query}>
        {(data) => (
          <>
            <Metrics
              items={[
                [
                  "Upcoming registrations",
                  data.events.length,
                  CalendarDays,
                  "indigo",
                ],
                [
                  "Assignments shown",
                  data.assignments.length,
                  ClipboardList,
                  "peach",
                ],
                ["Joined clubs", data.clubs.length, Users, "mint"],
                ["Unread notifications", data.unread, Bell, "violet"],
              ]}
            />
            <div className="dashboard-grid">
              <Section title="Upcoming events" to="/my-events">
                {data.events.length ? (
                  <ul className="linked-list">
                    {data.events.map((item) => (
                      <li key={item._id}>
                        <span className="metric-icon indigo">
                          <CalendarDays size={17} />
                        </span>
                        <div>
                          <Link to={"/events/" + item._id}>{item.title}</Link>
                          <small>
                            {prettyTime(item.startDate)} · {item.venue}
                          </small>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty title="No upcoming registrations" />
                )}
              </Section>
              <Section title="Assignment deadlines" to="/assignments">
                {data.assignments.length ? (
                  <ul className="linked-list">
                    {data.assignments.map((item) => (
                      <li key={item._id}>
                        <div className="grow">
                          <Link to={"/assignments?item=" + item._id}>
                            {item.title}
                          </Link>
                          <small>
                            {prettyTime(item.deadline)} · {item.subject}
                          </small>
                        </div>
                        <Badge
                          kind={
                            new Date(item.deadline) < new Date()
                              ? "rose"
                              : "mint"
                          }
                        >
                          {new Date(item.deadline) < new Date()
                            ? "Overdue"
                            : item.priority}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty title="No pending assignments" />
                )}
              </Section>
              <Chart title="Assignment progress" rows={data.progress} />
              <Section title="Recent announcements" to="/announcements">
                {data.announcements.length ? (
                  <ul className="linked-list">
                    {data.announcements.map((item) => (
                      <li key={item._id}>
                        <div>
                          <Link to={"/announcements?item=" + item._id}>
                            {item.title}
                          </Link>
                          <small>{item.category}</small>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty title="No recent announcements" />
                )}
              </Section>
              <Section title="Your clubs" to="/my-clubs">
                {data.clubs.length ? (
                  <ul className="linked-list">
                    {data.clubs.map((item) => (
                      <li key={item._id}>
                        <Link to={"/clubs/" + item._id}>{item.name}</Link>
                        <Badge>{item.category}</Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty title="You haven’t joined a club yet" />
                )}
              </Section>
              <Section title="Recommended resources" to="/resources">
                {data.resources.length ? (
                  <ul className="linked-list">
                    {data.resources.map((item) => (
                      <li key={item._id}>
                        <BookOpen size={18} />
                        <div>
                          <Link to={"/resources/" + item._id}>
                            {item.title}
                          </Link>
                          <small>{item.subject}</small>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty title="No recommended resources" />
                )}
              </Section>
              <Section title="Recent activity" to="/notifications">
                {data.activity.length ? (
                  <ul className="linked-list">
                    {data.activity.map((item) => (
                      <li key={item._id}>
                        <div>
                          <strong>{item.title}</strong>
                          <small>{item.message}</small>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty title="No recent activity" />
                )}
              </Section>
            </div>
          </>
        )}
      </State>
    </>
  );
}
