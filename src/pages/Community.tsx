import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Award,
  CheckCheck,
  Trophy,
  Flame,
  Target,
  Bell,
  Clock3,
  Users,
  Megaphone,
} from "lucide-react";
import { useApp } from "../state/AppContext";
import { Avatar, Badge, Empty, Icon, PageHeading } from "../components/ui";
import { offsetDate } from "../lib/dates";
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
export function Leaderboard() {
  const { data } = useApp();
  const [period, setPeriod] = useState("This week");
  const days = period === "This week" ? 7 : 30;
  const done = data.tasks.filter(
    (t) =>
      t.status === "Completed" &&
      t.completedAt &&
      t.completedAt >= offsetDate(-days + 1),
  );
  const onTime = done.filter((t) => t.completedAt! <= t.due).length;
  const points = done.length * 50 + onTime * 20;
  const members = data.members
    .filter((m) => m.classId === "web")
    .map((m) => ({
      ...m,
      points: period === "This week" ? m.points : m.points * 3,
    }));
  const rows = [
    ...members,
    ...(data.settings.leaderboard
      ? [
          {
            id: "you",
            name: data.profile.name,
            points,
            onTime: Math.round((onTime / Math.max(done.length, 1)) * 100),
            completed: done.length,
          },
        ]
      : []),
  ].sort((a, b) => b.points - a.points);
  const rank = rows.findIndex((r) => r.id === "you") + 1;
  return (
    <>
      <PageHeading
        title="Better, together"
        description="Celebrate the effort. Build the habit. Cheer each other on."
      >
        <select
          aria-label="Leaderboard period"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
        >
          <option>This week</option>
          <option>This month</option>
        </select>
      </PageHeading>
      <div className="leaderboard-banner">
        <div className="trophy-art">
          <Trophy size={56} strokeWidth={1.2} />
        </div>
        <div>
          <Badge tone="indigo">A little friendly motivation</Badge>
          <h2>Every bit of effort counts.</h2>
          <p>
            Earn 50 points per completed task, plus 20 for finishing on time.
          </p>
        </div>
        <div className="your-rank">
          <span>Your rank</span>
          <strong>{rank ? `#${rank}` : "Opted out"}</strong>
          <small>
            {points} points {period.toLowerCase()}
          </small>
        </div>
      </div>
      <div className="two-columns leaderboard-columns">
        <section className="panel">
          <div className="section-heading">
            <h2>{period}’s rankings</h2>
            <Badge>Demo cohort</Badge>
          </div>
          <div className="ranking-head">
            <span>Student</span>
            <span>On time</span>
            <span>Points</span>
          </div>
          {rows.map((r, i) => (
            <div
              key={r.id}
              className={`ranking-row ${r.id === "you" ? "is-you" : ""}`}
            >
              <span className={`rank rank-${i}`}>{i + 1}</span>
              <Avatar name={r.name} />
              <div>
                <strong>
                  {r.name}
                  {r.id === "you" ? " (you)" : ""}
                </strong>
                <small>
                  {r.completed} tasks completed
                  {r.id !== "you" ? " · Sample student" : ""}
                </small>
              </div>
              <span>{r.onTime}%</span>
              <strong>{r.points}</strong>
            </div>
          ))}
        </section>
        <section className="panel panel-padding">
          <h2>Your achievements</h2>
          {[
            {
              title: "First step",
              desc: "Complete your first task",
              icon: Target,
              earned: done.length > 0,
            },
            {
              title: "Finding your rhythm",
              desc: "Complete 5 tasks in this period",
              icon: Flame,
              earned: done.length >= 5,
            },
            {
              title: "Ahead of the curve",
              desc: "Finish 5 tasks on time",
              icon: Award,
              earned: onTime >= 5,
            },
          ].map((a) => (
            <div
              className={`achievement ${a.earned ? "earned" : ""}`}
              key={a.title}
            >
              <span>
                <Icon icon={a.icon} size={24} />
              </span>
              <div>
                <strong>{a.title}</strong>
                <p>{a.desc}</p>
                <small>{a.earned ? "Earned" : "Keep going"}</small>
              </div>
            </div>
          ))}
          <Link className="text-link" to="/settings">
            Manage leaderboard participation
          </Link>
        </section>
      </div>
    </>
  );
}
