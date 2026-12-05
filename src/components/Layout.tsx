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
  Wallet,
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
      { to: "/budget", label: "Student budget", icon: Wallet },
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
  const { data, storageError, online, saving, retrySave, signOut, userId } = useApp();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const shell = useRef<HTMLDivElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const sidebarDrag = useRef<{
    pointerId: number;
    startX: number;
    startWidth: number;
    expandedWidth: number;
    collapsedWidth: number;
  } | null>(null);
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

  function finishSidebarDrag(pointerId: number, distance?: number) {
    if (sidebarDrag.current?.pointerId !== pointerId) return;
    if (distance !== undefined && Math.abs(distance) >= 36)
      setCollapsed(distance < 0);
    sidebarDrag.current = null;
    shell.current?.removeAttribute("data-sidebar-dragging");
    shell.current?.style.removeProperty("--sidebar-live-width");
  }

  return (
    <div
      ref={shell}
      className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}
    >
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
      <aside
        ref={sidebar}
        id="workspace-sidebar"
        className={`sidebar ${open ? "open" : ""}`}
      >
        <div className="sidebar-heading">
          <Link
            to="/"
            className="brand sidebar-brand"
            aria-label="StudyTrack overview"
            onClick={() => setOpen(false)}
          >
            <BrandLogo withMark surface="dark" />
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
        onPointerDown={(event) => {
          if (
            !event.isPrimary ||
            event.button !== 0 ||
            !shell.current ||
            !sidebar.current
          )
            return;
          event.preventDefault();
          event.currentTarget.focus();
          const styles = getComputedStyle(shell.current);
          const startWidth = sidebar.current.getBoundingClientRect().width;
          sidebarDrag.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startWidth,
            expandedWidth: parseFloat(
              styles.getPropertyValue("--sidebar-expanded-width"),
            ),
            collapsedWidth: parseFloat(
              styles.getPropertyValue("--sidebar-collapsed-width"),
            ),
          };
          event.currentTarget.setPointerCapture(event.pointerId);
          shell.current.style.setProperty(
            "--sidebar-live-width",
            `${startWidth}px`,
          );
          shell.current.setAttribute("data-sidebar-dragging", "");
        }}
        onDragStart={(event) => event.preventDefault()}
        onPointerMove={(event) => {
          const drag = sidebarDrag.current;
          if (drag?.pointerId !== event.pointerId) return;
          const width = Math.min(
            drag.expandedWidth,
            Math.max(
              drag.collapsedWidth,
              drag.startWidth + event.clientX - drag.startX,
            ),
          );
          shell.current?.style.setProperty(
            "--sidebar-live-width",
            `${width}px`,
          );
        }}
        onPointerUp={(event) => {
          const drag = sidebarDrag.current;
          if (drag?.pointerId !== event.pointerId) return;
          finishSidebarDrag(event.pointerId, event.clientX - drag.startX);
        }}
        onLostPointerCapture={(event) => finishSidebarDrag(event.pointerId)}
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
          <StudyCompanion key={userId ?? "demo"} />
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
