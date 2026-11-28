import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  GraduationCap,
  Megaphone,
  NotebookPen,
  Sparkles,
} from "lucide-react";
import { useApp } from "../state/AppContext";
import {
  AddTaskButton,
  Icon,
  SectionHeading,
  Subject,
  TaskRow,
} from "../components/ui";
import {
  dateKey,
  displayDate,
  isOverdue,
  offsetDate,
  parseDate,
} from "../lib/dates";

const shortcuts = [
  {
    to: "/planner",
    title: "Plan your week",
    description: "Schedule study time",
    icon: CalendarDays,
    tone: "mint",
  },
  {
    to: "/notes",
    title: "Class notes",
    description: "Review notes and links",
    icon: NotebookPen,
    tone: "sand",
  },
  {
    to: "/support",
    title: "Student support",
    description: "Get lesson or study help",
    icon: Sparkles,
    tone: "lilac",
  },
];

export default function Dashboard() {
  const { data } = useApp();
  const now = new Date();
  const today = dateKey(now);
  const completed = data.tasks.filter((task) => task.status === "Completed");
  const pending = data.tasks.filter((task) => task.status !== "Completed");
  const overdue = pending.filter(isOverdue).length;
  const ordered = pending
    .filter((task) => task.due)
    .sort((a, b) => a.due.localeCompare(b.due));
  const nextExam = ordered.find(
    (task) => task.type === "Examination" && task.due >= today,
  );
  const sessions = data.sessions
    .filter((session) => session.date === today)
    .sort((a, b) => a.time.localeCompare(b.time));
  const announcements = data.announcements
    .filter((item) =>
      data.classes.some((classroom) => classroom.id === item.classId),
    )
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 2);
  const percent = data.tasks.length
    ? Math.round((completed.length / data.tasks.length) * 100)
    : 0;
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = offsetDate(i - 6);
    return {
      day,
      count: completed.filter((task) => task.completedAt === day).length,
    };
  });
  const chartMax = Math.max(1, ...week.map(({ count }) => count));

  return (
    <div className="overview-workspace">
      <header className="overview-heading">
        <div>
          <p className="overview-date">
            <Icon icon={CalendarDays} size={15} />
            <time dateTime={today}>
              {now.toLocaleDateString("en", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </time>
          </p>
          <h1>
            Welcome, {data.profile.name.trim().split(/\s+/)[0] || "student"}
          </h1>
          <p>
            See what’s due, plan your study time, and pick up with your classes.
          </p>
        </div>
        <AddTaskButton />
      </header>

      <div className="overview-lead">
        <section className="overview-focus" aria-labelledby="focus-heading">
          <div>
            <h2 id="focus-heading">Task progress</h2>
            <p>
              <strong>{completed.length}</strong> of {data.tasks.length} tasks
              completed
            </p>
            <Link
              to={overdue ? "/tasks?status=Overdue" : "/tasks"}
              className="overview-focus-action"
            >
              {overdue
                ? `Review ${overdue} overdue ${overdue === 1 ? "task" : "tasks"}`
                : "Open my tasks"}{" "}
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <div className="overview-meter">
            <span className="overview-meter-number">
              {percent}
              <small>%</small>
            </span>
            <progress
              aria-label="Overall task completion"
              max={100}
              value={percent}
            >
              {percent}%
            </progress>
          </div>
        </section>
        <nav className="overview-shortcuts" aria-label="Study shortcuts">
          {shortcuts.map(({ to, title, description, icon, tone }) => (
            <Link to={to} key={to} className="overview-shortcut">
              <span className={`overview-icon ${tone}`}>
                <Icon icon={icon} size={20} />
              </span>
              <span>
                <strong>{title}</strong>
                <small>{description}</small>
              </span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          ))}
        </nav>
      </div>

      <div className="overview-content">
        <div className="overview-column">
          <section className="panel overview-panel">
            <SectionHeading
              title="Upcoming deadlines"
              to="/tasks"
              action="View tasks"
            />
            {ordered.length ? (
              ordered
                .slice(0, 4)
                .map((task) => <TaskRow key={task.id} task={task} compact />)
            ) : (
              <p className="overview-empty">No open tasks with deadlines.</p>
            )}
          </section>
          <section className="overview-classes">
            <SectionHeading
              title="Your classes"
              to="/classes"
              action="View classes"
            />
            {data.classes.length > 0 ? (
              <div className="overview-class-list">
                {data.classes.map((classroom) => {
                  const requirements = data.tasks.filter(
                    (task) => task.classId === classroom.id,
                  );
                  const done = requirements.filter(
                    (task) => task.status === "Completed",
                  ).length;
                  return (
                    <Link
                      to={`/classes/${classroom.id}`}
                      key={classroom.id}
                      className="overview-class"
                    >
                      <div
                        className={`overview-class-cover ${classroom.color}`}
                      >
                        <span>
                          <Icon icon={BookOpen} size={23} />
                        </span>
                        <span className="overview-class-code">
                          {classroom.code}
                        </span>
                        <ArrowUpRight size={17} aria-hidden="true" />
                      </div>
                      <div className="overview-class-body">
                        <h3>{classroom.name}</h3>
                        <p>
                          {requirements.length
                            ? `${done} of ${requirements.length} requirements done`
                            : "No requirements yet"}
                        </p>
                        {requirements.length > 0 && (
                          <progress
                            max={requirements.length}
                            value={done}
                            aria-label={`${classroom.name} progress`}
                          />
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="panel overview-empty">
                Create a class to see its requirements and your progress here.
              </p>
            )}
          </section>
          <section className="panel overview-panel">
            <SectionHeading
              title="Weekly activity"
              to="/tasks?status=Completed"
              action="Completed tasks"
            />
            <div className="overview-week">
              <p>
                <strong>
                  {week.reduce((total, { count }) => total + count, 0)}
                </strong>{" "}
                tasks completed in the last seven days
              </p>
              <ul aria-label="Task completions by day">
                {week.map(({ day, count }) => (
                  <li
                    key={day}
                    className={day === today ? "current" : undefined}
                  >
                    <span className="sr-only">
                      {displayDate(day)}: {count} completed
                    </span>
                    <span aria-hidden="true" className="overview-week-track">
                      <i
                        style={{
                          height: count
                            ? `${(count / chartMax) * 100}%`
                            : "3px",
                        }}
                      />
                    </span>
                    <span aria-hidden="true">
                      {parseDate(day).toLocaleDateString("en", {
                        weekday: "short",
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        <div className="overview-column">
          <section className="panel overview-panel">
            <SectionHeading
              title="Today’s study plan"
              to="/planner"
              action="Open planner"
            />
            {sessions.length ? (
              <ul className="overview-agenda">
                {sessions.map((session) => (
                  <li key={session.id}>
                    <time dateTime={`${session.date}T${session.time}`}>
                      {session.time}
                    </time>
                    <div>
                      <strong>{session.title}</strong>
                      <Subject name={session.subject} />
                    </div>
                    <span className="overview-duration">
                      <Icon icon={Clock3} size={14} />
                      {Math.round(session.hours * 60)}m
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="overview-empty">
                No study sessions scheduled today.
              </p>
            )}
          </section>
          <section className="panel overview-panel overview-exam">
            <span className="overview-icon sand">
              <Icon icon={GraduationCap} size={22} />
            </span>
            <div>
              <h2>Next exam</h2>
              {nextExam ? (
                <>
                  <strong>{nextExam.title}</strong>
                  <p>
                    <time dateTime={nextExam.due}>
                      {displayDate(nextExam.due)}
                    </time>{" "}
                    · {nextExam.subject}
                  </p>
                </>
              ) : (
                <p>No upcoming exams.</p>
              )}
            </div>
          </section>
          <section className="panel overview-panel">
            <SectionHeading
              title="Class announcements"
              to="/classes"
              action="View classes"
            />
            {announcements.length > 0 ? (
              <ul className="overview-announcements">
                {announcements.map((item) => (
                  <li key={item.id}>
                    <Link to={`/classes/${item.classId}/announcements`}>
                      <span className="overview-icon mint">
                        <Icon icon={Megaphone} size={17} />
                      </span>
                      <div>
                        <strong>{item.title}</strong>
                        <small>
                          {
                            data.classes.find(
                              (classroom) => classroom.id === item.classId,
                            )?.name
                          }
                        </small>
                      </div>
                      <time dateTime={item.date}>{displayDate(item.date)}</time>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="overview-empty">No announcements yet.</p>
            )}
          </section>
          {data.settings.leaderboard && (
            <Link className="overview-ranking" to="/leaderboard">
              <span className="overview-icon lilac">
                <Icon icon={CheckCircle2} size={20} />
              </span>
              <span>
                <strong>Leaderboard</strong>
                <small>View weekly participation</small>
              </span>
              <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
