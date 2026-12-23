import { useEffect, useState } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Bell,
  BookOpen,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  PanelLeftClose,
  PackageSearch,
  Settings,
  Shield,
  Sun,
  Ticket,
  Users,
  X,
} from "lucide-react";
import { Brand, Empty, State } from "./components";
import { useCampus, useQuery } from "./context";

const links = [
  ["Overview", "Dashboard", "/dashboard", LayoutDashboard],
  ["Overview", "Notifications", "/notifications", Bell],
  ["Campus", "Events", "/events", CalendarDays],
  ["Campus", "My registrations", "/my-events", Ticket],
  ["Campus", "Clubs", "/clubs", Users],
  ["Campus", "My clubs", "/my-clubs", GraduationCap],
  ["Campus", "Announcements", "/announcements", Megaphone],
  ["Campus", "Lost and found", "/lost-found", PackageSearch],
  ["Academics", "Resource library", "/resources", BookOpen],
  ["Academics", "Assignment planner", "/assignments", ClipboardList],
  ["Academics", "Academic calendar", "/calendar", CalendarRange],
  [
    "Management",
    "Coordinator dashboard",
    "/coordinator",
    LayoutDashboard,
    "manager",
  ],
  ["Management", "Club management", "/manage/clubs", Users, "manager"],
  ["Management", "Event management", "/manage/events", CalendarDays, "manager"],
  ["Management", "Admin dashboard", "/admin", Shield, "admin"],
  ["Management", "User management", "/admin/users", Users, "admin"],
  [
    "Management",
    "Content moderation",
    "/admin/moderation",
    ClipboardList,
    "admin",
  ],
  [
    "Management",
    "Manage announcements",
    "/manage/announcements",
    Megaphone,
    "manager",
  ],
  ["Account", "Profile settings", "/settings", Settings],
];
export function Guard({ roles }) {
  const { user, loading, error, refresh } = useCampus();
  const location = useLocation();
  if (loading || error)
    return (
      <main className="session-state">
        <Brand />
        <State query={{ loading, error, reload: refresh }} />
      </main>
    );
  if (!user)
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  if (roles && !roles.includes(user.role))
    return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
export function ThemeButton() {
  const { theme, toggleTheme } = useCampus();
  return (
    <button
      className="icon-button"
      onClick={toggleTheme}
      aria-label={theme === "dark" ? "Use light theme" : "Use dark theme"}
    >
      {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}
export function PublicLayout() {
  const { user } = useCampus();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  return (
    <>
      <header className="public-header">
        <div className="public-container public-nav">
          <Brand />
          <button
            className="icon-button public-menu"
            aria-expanded={open}
            aria-label="Toggle navigation"
            onClick={() => setOpen(!open)}
          >
            <Menu size={21} />
          </button>
          <nav
            className={open ? "public-links open" : "public-links"}
            aria-label="Public navigation"
          >
            <NavLink to="/events">Events</NavLink>
            <NavLink to="/clubs">Clubs</NavLink>
            <NavLink to="/about">About</NavLink>
            <NavLink to="/contact">Contact</NavLink>
          </nav>
          <div className="inline public-actions">
            <ThemeButton />
            {user ? (
              <Link className="button primary" to="/dashboard">
                Dashboard
              </Link>
            ) : (
              <>
                <Link className="button bare" to="/login">
                  Sign in
                </Link>
                <Link className="button primary" to="/register">
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main id="main">
        <Outlet />
      </main>
      <footer className="footer">
        <div className="public-container footer-inner">
          <div>
            <Brand />
            <p>Connect. Collaborate. Grow.</p>
          </div>
          <nav aria-label="Footer navigation">
            <Link to="/about">About</Link>
            <Link to="/contact">Contact</Link>
            <Link to="/privacy">Privacy</Link>
          </nav>
          <small>CampusConnect · FSD Training Project</small>
        </div>
      </footer>
    </>
  );
}
export function CampusLayout() {
  const { user, logout } = useCampus();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [show, setShow] = useState(false);
  const { pathname } = useLocation();
  const notices = useQuery("/notifications", { limit: 5 }, true);
  useEffect(() => {
    setOpen(false);
    setShow(false);
  }, [pathname]);
  useEffect(() => {
    function escape(event) {
      if (event.key === "Escape") {
        setOpen(false);
        setShow(false);
      }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  const visible = links.filter(
    ([, , , , access]) =>
      !access ||
      (access === "admin" ? user.role === "admin" : user.role !== "student"),
  );
  const matched = [...visible]
    .reverse()
    .find(([, , path]) => pathname === path || pathname.startsWith(path + "/"));
  return (
    <div className={"workspace " + (collapsed ? "is-collapsed" : "")}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      {open && (
        <button
          className="nav-backdrop"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={"sidebar " + (open ? "open" : "")}>
        <div className="sidebar-brand">
          <Brand />
          <button
            className="icon-button mobile-only"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          >
            <X size={20} />
          </button>
        </div>
        <nav aria-label="Workspace navigation">
          {[...new Set(visible.map((row) => row[0]))].map((group) => (
            <div className="nav-group" key={group}>
              <p>{group}</p>
              {visible
                .filter((row) => row[0] === group)
                .map(([, label, path, Icon]) => (
                  <NavLink
                    key={path}
                    end={["/admin", "/coordinator"].includes(path)}
                    to={path}
                    title={label}
                  >
                    <Icon size={18} />
                    <span>{label}</span>
                  </NavLink>
                ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link to="/settings" className="account">
            <Avatar user={user} />
            <span>
              <strong>{user.name}</strong>
              <small>{user.role}</small>
            </span>
          </Link>
          <button
            className="icon-button"
            onClick={logout}
            aria-label="Sign out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <div className="work-area">
        <header className="workspace-header">
          <div className="inline">
            <button
              className="icon-button desktop-only"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setCollapsed(!collapsed)}
            >
              <PanelLeftClose size={20} />
            </button>
            <button
              className="icon-button mobile-only"
              aria-label="Open navigation"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <Menu size={21} />
            </button>
            <span className="breadcrumb">
              CampusConnect <span>/</span>{" "}
              <strong>{matched?.[1] || "Workspace"}</strong>
            </span>
          </div>
          <div className="inline header-tools">
            <ThemeButton />
            <div className="notification-anchor">
              <button
                className="icon-button notification-button"
                aria-expanded={show}
                aria-label={
                  "Notifications" +
                  (notices.data?.unread
                    ? " (" + notices.data.unread + " unread)"
                    : "")
                }
                onClick={() => setShow(!show)}
              >
                <Bell size={20} />
                {!!notices.data?.unread && <i />}
              </button>
              {show && (
                <section
                  className="notification-popover"
                  aria-label="Recent notifications"
                >
                  <h3>Notifications</h3>
                  <State query={notices}>
                    {(data) =>
                      data.items.length ? (
                        <ul>
                          {data.items.map((item) => (
                            <li key={item._id}>
                              <strong>{item.title}</strong>
                              <p>{item.message}</p>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <Empty title="You’re all caught up" />
                      )
                    }
                  </State>
                  <Link onClick={() => setShow(false)} to="/notifications">
                    View all notifications
                  </Link>
                </section>
              )}
            </div>
            <Link to="/settings" aria-label="Profile settings">
              <Avatar user={user} />
            </Link>
          </div>
        </header>
        <main className="workspace-content" id="main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
export function Avatar({ user }) {
  return (
    <span className="avatar">
      {user.avatar ? (
        <img src={user.avatar} alt="" />
      ) : (
        user.name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((name) => name[0])
          .join("")
          .toUpperCase()
      )}
    </span>
  );
}
export function CampusPublicLayout() {
  const { user } = useCampus();
  return user ? <CampusLayout /> : <PublicLayout />;
}
