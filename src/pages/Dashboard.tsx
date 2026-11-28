import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCheck,
  Clock3,
  Flame,
  GraduationCap,
  Plus,
  ArrowRight,
} from "lucide-react";
import { useApp } from "../state/AppContext";
import {
  AddTaskButton,
  Badge,
  Icon,
  PageHeading,
  SectionHeading,
  Subject,
  TaskRow,
} from "../components/ui";
import { dateKey, displayDate, isOverdue, offsetDate } from "../lib/dates";
export default function Dashboard() {
  const { data } = useApp();
  const completed = data.tasks.filter((t) => t.status === "Completed");
  const pending = data.tasks.filter((t) => t.status !== "Completed");
  const overdue = pending.filter(isOverdue);
  const urgent = [...pending]
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 4);
  const today = data.sessions
    .filter((s) => s.date === dateKey())
    .sort((a, b) => a.time.localeCompare(b.time));
  const percent = Math.round(
    (completed.length / Math.max(data.tasks.length, 1)) * 100,
  );
  const days = Array.from({ length: 7 }, (_, i) => offsetDate(i - 6));
  const values = days.map(
    (day) => completed.filter((t) => t.completedAt === day).length,
  );
  const max = Math.max(...values, 3);
  return (
    <>
      <PageHeading
        title={`A little focus. A lot of progress.`}
        description={`Welcome back, ${data.profile.name.split(" ")[0]}. Let’s make today a good study day.`}
      >
        <span className="date-label">
          <Icon icon={CalendarDays} size={16} />
          {new Date().toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
          })}
        </span>
        <Link className="btn" to="/support">
          Student support
        </Link>
        <AddTaskButton />
      </PageHeading>
      <div className="dashboard-overview">
        <section className="progress-banner">
          <div className="progress-banner-copy">
            <span className="banner-caption">
              <span className="live-dot" />
              Your academic momentum
            </span>
            <h2>
              You’re moving
              <br />
              in the right direction.
            </h2>
            <p>
              {completed.length} tasks behind you. One clear next step ahead.
            </p>
            <Link to="/tasks">
              Keep the momentum going <ArrowRight size={17} />
            </Link>
          </div>
          <div
            className="completion-ring"
            style={{ "--progress": `${percent}%` } as React.CSSProperties}
          >
            <div>
              <strong>
                {percent}
                <span>%</span>
              </strong>
              <small>completed</small>
            </div>
          </div>
          <div className="banner-grid" aria-hidden="true" />
        </section>
        <section className="stats-panel">
          <div className="stat">
            <span className="stat-icon teal">
              <CheckCheck size={18} />
            </span>
            <div>
              <span>Completed tasks</span>
              <strong>
                {completed.length}
                <small> / {data.tasks.length}</small>
              </strong>
            </div>
            <Badge tone="teal">Nice work</Badge>
          </div>
          <div className="stat">
            <span className="stat-icon indigo">
              <Clock3 size={18} />
            </span>
            <div>
              <span>In progress</span>
              <strong>
                {data.tasks.filter((t) => t.status === "In Progress").length}
                <small> tasks</small>
              </strong>
            </div>
          </div>
          <div className="stat">
            <span className="stat-icon rose">
              <CalendarDays size={18} />
            </span>
            <div>
              <span>Overdue tasks</span>
              <strong>
                {overdue.length}
                <small> needs attention</small>
              </strong>
            </div>
            <Link
              to="/tasks?status=Overdue"
              aria-label="Review overdue tasks"
              className="icon-btn"
            >
              <ArrowUpRight size={18} />
            </Link>
          </div>
        </section>
      </div>
      <div className="dashboard-columns">
        <div className="dashboard-primary">
          <section className="panel attention-panel">
            <SectionHeading title="Up next" to="/tasks" />
            <div className="panel-subheading">
              <p>A clear view of what needs your attention.</p>
              <Badge>{pending.length} remaining</Badge>
            </div>
            {urgent.length ? (
              urgent.map((t) => <TaskRow key={t.id} task={t} compact />)
            ) : (
              <p className="panel-padding">
                You’re all caught up. Enjoy a little breathing room.
              </p>
            )}
            <Link className="panel-bottom-link" to="/tasks">
              <Plus size={16} />
              Plan your next task
            </Link>
          </section>
          <section className="panel">
            <SectionHeading
              title="Your week, in progress"
              to="/tasks?status=Completed"
              action="See completed"
            />
            <div className="chart-summary">
              <strong>
                {values.reduce((a, b) => a + b, 0)}
                <span>tasks completed</span>
              </strong>
              <span className="chart-legend">
                <i />
                Completed tasks
              </span>
            </div>
            <div
              className="bar-chart"
              role="img"
              aria-label={`Tasks completed over the last seven days: ${days.map((d, i) => `${displayDate(d)}: ${values[i]}`).join(", ")}`}
            >
              <div className="chart-grid">
                <span>{max}</span>
                <span>{Math.round(max / 2)}</span>
                <span>0</span>
              </div>
              {days.map((day, i) => (
                <div className="bar-column" key={day}>
                  <div className="bar-track">
                    <div
                      className={`bar ${i === 6 ? "current" : ""}`}
                      style={{ height: `${(values[i] / max) * 100}%` }}
                      title={`${values[i]} tasks`}
                    >
                      <span>{values[i] > 0 ? values[i] : ""}</span>
                    </div>
                  </div>
                  <span className={i === 6 ? "today-label" : ""}>
                    {new Date(day + "T12:00:00").toLocaleDateString("en-US", {
                      weekday: "short",
                    })}
                  </span>
                </div>
              ))}
            </div>
            <div className="chart-foot">
              <Check size={15} />
              <span>Small steps add up. Keep showing up for yourself.</span>
            </div>
          </section>
        </div>
        <div className="dashboard-secondary">
          <section className="panel schedule-panel">
            <SectionHeading
              title="Today’s study plan"
              to="/planner"
              action="Open planner"
            />
            <div className="schedule-meta">
              <span>{today.length} sessions planned</span>
              <span>
                <Clock3 size={13} />
                {today.reduce((a, s) => a + s.hours, 0)}h total
              </span>
            </div>
            <div className="timeline">
              {today.length ? (
                today.map((s, i) => (
                  <Link className="timeline-session" key={s.id} to="/planner">
                    <div className="timeline-time">
                      {s.time}
                      <span>{s.hours}h</span>
                    </div>
                    <div
                      className={`timeline-marker ${i === 0 ? "active" : ""}`}
                    />
                    <div>
                      <strong>{s.title}</strong>
                      <Subject name={s.subject} />
                      <span className="session-label">Focused study</span>
                    </div>
                  </Link>
                ))
              ) : (
                <p className="helper">A little space to plan your day.</p>
              )}
            </div>
            <Link className="btn full" to="/planner">
              <Plus size={16} />
              Schedule a session
            </Link>
          </section>
          <section className="exam-panel">
            <span className="exam-icon">
              <GraduationCap size={22} />
            </span>
            <div>
              <span className="muted">Next examination</span>
              {pending
                .filter((t) => t.type === "Examination")
                .sort((a, b) => a.due.localeCompare(b.due))
                .slice(0, 1)
                .map((t) => (
                  <div key={t.id}>
                    <h3>{t.title}</h3>
                    <p>
                      {displayDate(t.due)} <span>·</span> {t.subject}
                    </p>
                    <Link to="/planner">
                      Make time to prepare
                      <ArrowUpRight size={14} />
                    </Link>
                  </div>
                ))}
              {!pending.some((t) => t.type === "Examination") && (
                <p>No upcoming examinations.</p>
              )}
            </div>
          </section>
          <section className="panel announcements-preview">
            <SectionHeading title="Around your classes" to="/classes" />
            <div>
              {data.announcements.slice(0, 2).map((a) => (
                <Link
                  className="announcement-preview"
                  to={`/classes/${a.classId}/announcements`}
                  key={a.id}
                >
                  <span className="announcement-mark">
                    <BookIcon />
                  </span>
                  <div>
                    <span className="muted">
                      {data.classes.find((c) => c.id === a.classId)?.name}
                    </span>
                    <strong>{a.title}</strong>
                    <small>{displayDate(a.date)}</small>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>
      <section className="classes-strip">
        <SectionHeading title="Your classes" to="/classes" />
        <div className="class-shortcuts">
          {data.classes.map((c) => (
            <Link key={c.id} to={`/classes/${c.id}`}>
              <span className={`class-symbol ${c.color}`}>
                <GraduationCap size={20} />
              </span>
              <div>
                <strong>{c.name}</strong>
                <small>
                  {c.code} · {c.members} members
                </small>
              </div>
              <ArrowUpRight size={16} />
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
function BookIcon() {
  return <Flame size={17} strokeWidth={1.6} />;
}
