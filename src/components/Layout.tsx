import { useNotifications } from "../state/useNotifications";
import { useEffect, useState } from "react";
import {
  NavLink,
  Link,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  LayoutDashboard,
  CheckSquare,
  CalendarDays,
  Users,
  NotebookPen,
  Bell,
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
import BrandLogo from "./BrandLogo";
const groups = [
  {
    label: "Personal Space",
    items: [
      { to: "/", label: "Today", icon: LayoutDashboard },
      { to: "/tasks", label: "My Work", icon: CheckSquare },
      { to: "/planner", label: "Study planner", icon: CalendarDays },
      { to: "/notes", label: "My Notes", icon: NotebookPen },
    ],
  },
  {
    label: "Shared Space",
    items: [{ to: "/classes", label: "My classes", icon: Users }],
  },
  {
    label: "Study & activity",
    items: [
      { to: "/support", label: "Student support", icon: GraduationCap },
      { to: "/notifications", label: "Notifications", icon: Bell },
    ],
  },
];
export default function Layout() {
  const { data, storageError, online, saving, retrySave, signOut } = useApp();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const inbox = useNotifications();
  useEffect(() => {
    function dismiss(event: KeyboardEvent) {
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
      setOpen(false);
      setProfileOpen(false);
      setInboxOpen(false);
      setSearchOpen(false);
    }
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, []);
  const unread = inbox.items.filter((n) => !n.read).length;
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
        <div className="sidebar-heading">
          <Link
            to="/"
            className="brand sidebar-brand"
            aria-label="StudyTrack overview"
            onClick={() => setOpen(false)}
          >
            <BrandLogo />
          </Link>
          <button
            className="icon-btn mobile-only"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          >
            <Icon icon={X} />
          </button>
        </div>
        <nav aria-label="Workspace">
          {groups.map((g) => (
            <div className="nav-group" key={g.label}>
              {g.label && <p className="nav-label">{g.label}</p>}
              {g.items.map((i) => (
                <NavLink
                  key={i.to}
                  to={i.to}
                  end={i.to === "/"}
                  title={collapsed ? i.label : undefined}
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
          <NavLink
            className="nav-item"
            to="/settings"
            title={collapsed ? "Settings" : undefined}
            onClick={() => setOpen(false)}
          >
            <Icon icon={Settings} />
            <span>Settings</span>
          </NavLink>
          <Link
            className="sidebar-user"
            title={collapsed ? "Your profile" : undefined}
            aria-label="Your profile"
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
              className={`global-search ${searchOpen ? "search-open" : ""}`}
              onSubmit={(e) => {
                e.preventDefault();
                navigate(`/tasks?q=${encodeURIComponent(q)}`);
                setQ("");
                setSearchOpen(false);
              }}
            >
              <Icon icon={Search} size={16} />
              <input
                autoFocus={searchOpen}
                aria-label="Search tasks"
                placeholder="Search tasks"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </form>
            <button className="icon-btn compact-search" aria-label="Search tasks"
              aria-expanded={searchOpen} onClick={() => {
                setSearchOpen(!searchOpen);
                setInboxOpen(false);
                setProfileOpen(false);
              }}>
              <Icon icon={Search} />
            </button>
            <div className="profile-menu">
              <button className="icon-btn notification-bell"
                aria-label={`Notifications, ${unread} unread`}
                aria-expanded={inboxOpen}
                onClick={() => {
                  setInboxOpen(!inboxOpen);
                  setSearchOpen(false);
                  setProfileOpen(false);
                }}>
                <Icon icon={Bell} />
                {unread > 0 && <i />}
              </button>
              {inboxOpen && <>
                <button className="menu-scrim" aria-label="Close notifications" onClick={() => setInboxOpen(false)} />
                <div className="dropdown inbox-dropdown">
                  <h2>Notifications</h2>
                  {inbox.items.slice(0, 4).map((notice) => (
                    <Link key={notice.id} to={notice.to || "/notifications"} onClick={() => setInboxOpen(false)}>
                      <span><strong>{notice.title}</strong><small>{notice.kind}</small></span>
                      {!notice.read && <span className="inbox-unread" aria-label="Unread" />}
                    </Link>
                  ))}
                  {!inbox.items.length && <p>You?re all caught up.</p>}
                  <Link to="/notifications" onClick={() => setInboxOpen(false)}>Open notification center</Link>
                </div>
              </>}
            </div>
            <div className="profile-menu">
              <button
                className="profile-trigger"
                onClick={() => {
                  setProfileOpen(!profileOpen);
                  setInboxOpen(false);
                  setSearchOpen(false);
                }}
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
          <div className="route-content" key={location.pathname}>
            <Outlet context={inbox} />
          </div>
          <StudyCompanion />
        </main>
        <footer className="app-footer">
          <span role="status">
            <span className="demo-dot" />
            {online
              ? storageError
                ? "Changes haven’t synced"
                : saving
                  ? "Syncing changes…"
                  : "Online workspace synced"
              : "Demo changes saved in this browser"}
          </span>
          <Link to="/settings">
            Manage preferences
            <Icon icon={ArrowUpRight} size={13} />
          </Link>
        </footer>
        <nav className="mobile-workspaces" aria-label="Main workspaces">
          <NavLink to="/" end>
            <Icon icon={LayoutDashboard} />
            Personal
          </NavLink>
          <NavLink to="/classes">
            <Icon icon={Users} />
            Classes
          </NavLink>
          <NavLink to="/support">
            <Icon icon={GraduationCap} />
            Support
          </NavLink>
        </nav>
      </div>
    </div>
  );
}
import StudyCompanion from "./StudyCompanion";
