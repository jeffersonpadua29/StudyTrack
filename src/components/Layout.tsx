import { useState } from "react";
import {
  NavLink,
  Link,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  BookOpen,
  LayoutDashboard,
  CheckSquare,
  CalendarDays,
  Users,
  NotebookPen,
  Bell,
  Trophy,
  Settings,
  UserRound,
  PanelLeftClose,
  Menu,
  Search,
  ChevronDown,
  ArrowUpRight,
  LogOut,
  X,
  GraduationCap,
} from "lucide-react";
import { useApp } from "../state/AppContext";
import { Avatar, Icon } from "./ui";
const groups = [
  { label: "", items: [{ to: "/", label: "Overview", icon: LayoutDashboard }] },
  {
    label: "My workspace",
    items: [
      { to: "/tasks", label: "My tasks", icon: CheckSquare },
      { to: "/planner", label: "Study planner", icon: CalendarDays },
      { to: "/support", label: "Student support", icon: GraduationCap },
      { to: "/classes", label: "My classes", icon: Users },
    ],
  },
  {
    label: "Together",
    items: [
      { to: "/notes", label: "Shared notes", icon: NotebookPen },
      { to: "/notifications", label: "Notifications", icon: Bell },
      { to: "/leaderboard", label: "Leaderboard", icon: Trophy },
    ],
  },
];
export default function Layout() {
  const { data, storageError, online, saving, retrySave, signOut } = useApp();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const unread = data.notifications.filter((n) => !n.read).length;
  const title = location.pathname.startsWith("/classes/")
    ? "Class workspace"
    : groups.flatMap((g) => g.items).find((i) => i.to === location.pathname)
        ?.label || (/profile/.test(location.pathname) ? "Profile" : "Settings");
  return (
    <div className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      {open && (
        <button
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
        />
      )}
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <Link to="/" className="brand" onClick={() => setOpen(false)}>
          <span className="brand-icon">
            <BookOpen size={22} />
          </span>
          <span>
            studytrack<span className="brand-dot">.</span>
          </span>
        </Link>
        <div className="workspace-label">
          <span className="workspace-avatar">W</span>
          <div>
            <strong>My workspace</strong>
            <small>Personal account</small>
          </div>
          <button
            className="icon-btn mobile-only"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          >
            <Icon icon={X} />
          </button>
        </div>
        <nav>
          {groups.map((g) => (
            <div className="nav-group" key={g.label}>
              {g.label && <p className="nav-label">{g.label}</p>}
              {g.items.map((i) => (
                <NavLink
                  key={i.to}
                  to={i.to}
                  end={i.to === "/"}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `nav-item ${isActive ? "active" : ""}`
                  }
                >
                  <Icon icon={i.icon} />
                  <span>{i.label}</span>
                  {i.to === "/notifications" && unread > 0 && (
                    <span className="nav-count">{unread}</span>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="semester">
            <span className="semester-dot" />
            <span>Make room for progress.</span>
            <small>One study session at a time.</small>
          </div>
          <NavLink
            className="nav-item"
            to="/settings"
            onClick={() => setOpen(false)}
          >
            <Icon icon={Settings} />
            <span>Settings</span>
          </NavLink>
          <Link
            className="sidebar-user"
            to="/profile"
            onClick={() => setOpen(false)}
          >
            <Avatar name={data.profile.name} image={data.profile.avatar} />
            <div>
              <strong>{data.profile.name}</strong>
              <small>Student account</small>
            </div>
            <Icon icon={ChevronDown} size={16} />
          </Link>
        </div>
      </aside>
      <div className="app-body">
        <header className="topbar">
          <div className="topbar-title">
            <button
              className="icon-btn desktop-only"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setCollapsed(!collapsed)}
            >
              <Icon icon={PanelLeftClose} />
            </button>
            <button
              className="icon-btn mobile-only"
              aria-label="Open navigation"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <Icon icon={Menu} />
            </button>
            <span className="topbar-divider" />
            <span>{title}</span>
          </div>
          <div className="topbar-actions">
            <form
              className="global-search"
              onSubmit={(e) => {
                e.preventDefault();
                navigate(`/tasks?q=${encodeURIComponent(q)}`);
                setQ("");
              }}
            >
              <Icon icon={Search} size={16} />
              <input
                aria-label="Search tasks"
                placeholder="Search anything..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <span className="key-hint">Enter</span>
            </form>
            <Link
              className="icon-btn notification-bell"
              to="/notifications"
              aria-label={`Notifications, ${unread} unread`}
            >
              <Icon icon={Bell} />
              {unread > 0 && <i />}
            </Link>
            <div className="profile-menu">
              <button
                className="profile-trigger"
                onClick={() => setProfileOpen(!profileOpen)}
                aria-label="Account menu"
                aria-expanded={profileOpen}
              >
                <Avatar name={data.profile.name} image={data.profile.avatar} />
              </button>
              {profileOpen && (
                <>
                  <button
                    className="menu-scrim"
                    aria-label="Close account menu"
                    onClick={() => setProfileOpen(false)}
                  />
                  <div className="dropdown">
                    <Link to="/profile" onClick={() => setProfileOpen(false)}>
                      <Icon icon={UserRound} />
                      Your profile
                    </Link>
                    <Link to="/settings" onClick={() => setProfileOpen(false)}>
                      <Icon icon={Settings} />
                      Settings
                    </Link>
                    <button
                      onClick={async () => {
                        if (!(await signOut())) return;
                        setProfileOpen(false);
                        navigate("/login");
                      }}
                    >
                      <Icon icon={LogOut} />
                      {online ? "Sign out" : "Leave demo"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {storageError && (
            <div className="error" role="alert">
              {storageError}
              {online && (
                <button className="btn small ml-2" onClick={retrySave}>
                  Retry sync
                </button>
              )}
            </div>
          )}
          <Outlet />
        </main>
        <footer className="app-footer">
          <span role="status">
            <span className="demo-dot" />
            {online
              ? storageError
                ? "Online workspace · Unsaved changes"
                : saving
                  ? "Syncing changes…"
                  : "Online workspace · Synced"
              : "Demo workspace · Saved on this browser"}
          </span>
          <Link to="/settings">
            Manage preferences
            <Icon icon={ArrowUpRight} size={13} />
          </Link>
        </footer>
      </div>
    </div>
  );
}
