import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCheck, Bell, Clock3, Users, Megaphone } from "lucide-react";
import { useApp } from "../state/AppContext";
import { Badge, Empty, Icon, PageHeading } from "../components/ui";
export function Notifications() {
  const { data, update, toast } = useApp();
  const [filter, setFilter] = useState("All");
  const items = data.notifications.filter(
    (n) =>
      filter === "All" || (filter === "Unread" && !n.read) || n.kind === filter,
  );
  return (
    <>
      <PageHeading
        title="Notifications"
        description="Your coursework, classmates, and updates. All caught in one place."
      >
        <button
          className="btn"
          disabled={!data.notifications.some((n) => !n.read)}
          onClick={() => {
            update((d) => ({
              ...d,
              notifications: d.notifications.map((n) => ({ ...n, read: true })),
            }));
            toast("All notifications marked as read.");
          }}
        >
          <Icon icon={CheckCheck} />
          Mark all as read
        </button>
      </PageHeading>
      <div className="tabs">
        {[
          "All",
          "Unread",
          "Deadline",
          "Overdue",
          "Announcement",
          "Peer reminder",
          "Membership",
        ].map((f) => (
          <button
            key={f}
            className={filter === f ? "selected" : ""}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>
      <div className="panel notifications-list">
        {items.map((n) => (
          <article className={`notice ${!n.read ? "unread" : ""}`} key={n.id}>
            <span
              className={`notice-icon ${n.kind === "Overdue" ? "rose" : "indigo"}`}
            >
              <Icon
                icon={
                  n.kind === "Announcement"
                    ? Megaphone
                    : n.kind === "Membership"
                      ? Users
                      : n.kind === "Deadline"
                        ? Clock3
                        : Bell
                }
              />
            </span>
            <Link
              to={n.to}
              onClick={() =>
                update((d) => ({
                  ...d,
                  notifications: d.notifications.map((x) =>
                    x.id === n.id ? { ...x, read: true } : x,
                  ),
                }))
              }
            >
              <Badge tone={n.kind === "Overdue" ? "rose" : "neutral"}>
                {n.kind}
              </Badge>
              <h3>{n.title}</h3>
              <p>{n.body}</p>
            </Link>
            <button
              className="icon-btn"
              aria-label={`Mark ${n.title} as ${n.read ? "unread" : "read"}`}
              title={n.read ? "Mark unread" : "Mark read"}
              onClick={() =>
                update((d) => ({
                  ...d,
                  notifications: d.notifications.map((x) =>
                    x.id === n.id ? { ...x, read: !x.read } : x,
                  ),
                }))
              }
            >
              {n.read ? (
                <CheckCheck size={17} />
              ) : (
                <span className="unread-dot" />
              )}
            </button>
          </article>
        ))}
      </div>
      {!items.length && (
        <Empty
          title="You’re all caught up"
          description="New updates will appear here."
        />
      )}
    </>
  );
}
