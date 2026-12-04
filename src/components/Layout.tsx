import { useNotifications } from "../state/useNotifications";
import { useEffect, useRef, useState } from "react";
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
  GripVertical,
  Menu,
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
      { to: "/", label: "Dashboard", icon: LayoutDashboard },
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
  const [dragOffset, setDragOffset] = useState<number>();
  const sidebarDrag = useRef<{ pointerId: number; startX: number } | null>(
    null,
  );
  const [profileOpen, setProfileOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const inbox = useNotifications();
  useEffect(() => {
    function dismiss(event: KeyboardEvent) {
      if (event.key !== "Escape" || document.querySelector("dialog[open]"))
        return;
      setOpen(false);
      setProfileOpen(false);
      setInboxOpen(false);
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
      <aside id="workspace-sidebar" className={`sidebar ${open ? "open" : ""}`}>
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
      <button
        type="button"
        className="sidebar-drag-handle desktop-only"
        aria-label={collapsed ? "Expand sidebar" : "Minimize sidebar"}
        aria-controls="workspace-sidebar"
        aria-expanded={!collapsed}
        title={
          collapsed
            ? "Drag right to expand sidebar"
            : "Drag left to minimize sidebar"
        }
        data-dragging={dragOffset !== undefined}
        style={
          dragOffset === undefined
            ? undefined
            : { translate: `${dragOffset}px 0` }
        }
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          sidebarDrag.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragOffset(0);
        }}
        onPointerMove={(event) => {
          const drag = sidebarDrag.current;
          if (drag?.pointerId !== event.pointerId) return;
          const offset = event.clientX - drag.startX;
          setDragOffset(
            collapsed
              ? Math.max(0, Math.min(96, offset))
              : Math.min(0, Math.max(-96, offset)),
          );
        }}
        onPointerUp={(event) => {
          const drag = sidebarDrag.current;
          if (drag?.pointerId !== event.pointerId) return;
          const distance = event.clientX - drag.startX;
          if (distance <= -36) setCollapsed(true);
          if (distance >= 36) setCollapsed(false);
          sidebarDrag.current = null;
          setDragOffset(undefined);
        }}
        onLostPointerCapture={(event) => {
          if (sidebarDrag.current?.pointerId !== event.pointerId) return;
          sidebarDrag.current = null;
          setDragOffset(undefined);
        }}
        onClick={(event) => {
          if (event.detail === 0) setCollapsed((previous) => !previous);
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          setCollapsed(event.key === "ArrowLeft");
        }}
      >
        <Icon icon={GripVertical} size={17} />
      </button>
      <div className="app-body">
        <header className="topbar">
          <div className="topbar-title">
            <button
              className="icon-btn mobile-only"
              aria-label="Open navigation"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              <Icon icon={Menu} />
            </button>
            <span>{title}</span>
          </div>
          <div className="topbar-actions">
            <div className="profile-menu">
              <button
                className="icon-btn notification-bell"
                aria-label={`Notifications, ${unread} unread`}
                aria-expanded={inboxOpen}
                onClick={() => {
                  setInboxOpen(!inboxOpen);
                  setProfileOpen(false);
                }}
              >
                <Icon icon={Bell} />
                {unread > 0 && <i />}
              </button>
              {inboxOpen && (
                <>
                  <button
                    className="menu-scrim"
                    aria-label="Close notifications"
                    onClick={() => setInboxOpen(false)}
                  />
                  <div className="dropdown inbox-dropdown">
                    <h2>Notifications</h2>
                    {inbox.items.slice(0, 4).map((notice) => (
                      <Link
                        key={notice.id}
                        to={notice.to || "/notifications"}
                        onClick={() => setInboxOpen(false)}
                      >
                        <span>
                          <strong>{notice.title}</strong>
                          <small>{notice.kind}</small>
                        </span>
                        {!notice.read && (
                          <span className="inbox-unread" aria-label="Unread" />
                        )}
                      </Link>
                    ))}
                    {!inbox.items.length && <p>You?re all caught up.</p>}
                    <Link
                      to="/notifications"
                      onClick={() => setInboxOpen(false)}
                    >
                      Open notification center
                    </Link>
                  </div>
                </>
              )}
            </div>
            <div className="profile-menu">
              <button
                className="profile-trigger"
                onClick={() => {
                  setProfileOpen(!profileOpen);
                  setInboxOpen(false);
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
            Dashboard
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
