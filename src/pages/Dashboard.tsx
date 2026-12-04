import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  classAction,
  type ClassDetails,
  type ClassDirectory,
} from "../services/classes";
import { useLiveUpdates } from "../lib/liveUpdates";
import { useSharedWork } from "../state/useSharedWork";
import { recommendStudy } from "../lib/studyRecommendation";
import { sessionError } from "../lib/operations";
import {
  ArrowUpRight,
  CalendarDays,
  Clock3,
  CheckCircle2,
  ListTodo,
  Timer,
  GraduationCap,
  Megaphone,
  NotebookPen,
  Sparkles,
  BookOpenCheck,
  BookOpen,
  Flame,
  Trophy,
  UsersRound,
} from "lucide-react";
import ClassCard from "../components/ClassCard";
import CompanionAvatar from "../components/CompanionAvatar";
import { BudgetSummary } from "../components/StudentBudget";
import { useApp } from "../state/AppContext";
import {
  AddTaskButton,
  Empty,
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
  const { data, online, update, toast } = useApp();
  const [savedStudyId, setSavedStudyId] = useState("");
  const shared = useSharedWork(online);
  const [sharedClasses, setSharedClasses] =
    useState<ClassDirectory["classes"]>();
  const [sharedAnnouncements, setSharedAnnouncements] = useState<
    {
      id: string;
      classId: string;
      className: string;
      title: string;
      date: string;
    }[]
  >([]);
  const [classesError, setClassesError] = useState(false);

  async function loadClasses(active = () => true) {
    try {
      const { classes } = await classAction<ClassDirectory>("list");
      if (!active()) return;
      setSharedClasses(classes);
      setClassesError(false);
      const details = await Promise.allSettled(
        classes.map(async (classroom) => {
          const detail = await classAction<ClassDetails>("detail", {
            classId: classroom.id,
          });
          return (detail.posts ?? [])
            .filter((post) => post.kind === "announcement")
            .map((post) => ({
              id: post.id,
              classId: classroom.id,
              className: classroom.name,
              title: post.title,
              date: post.date,
            }));
        }),
      );
      if (!active()) return;
      setSharedAnnouncements((previous) =>
        details.flatMap((result, index) =>
          result.status === "fulfilled"
            ? result.value
            : previous.filter((post) => post.classId === classes[index].id),
        ),
      );
    } catch {
      if (active()) setClassesError(true);
    }
  }

  useEffect(() => {
    if (!online) return;
    let active = true;
    void loadClasses(() => active);
    return () => {
      active = false;
    };
  }, [online]);
  useLiveUpdates(loadClasses, online);

  const classCards = [
    ...(sharedClasses ?? []).map((item) => ({
      ...item,
      color: "indigo",
      code: item.role === "Owner" ? "Admin" : item.role,
    })),
    ...(online ? [] : data.classes).map((item) => {
      const requirements = data.tasks.filter(
        (task) => task.classId === item.id,
      );
      return {
        ...item,
        requirements: requirements.length,
        completed: requirements.filter((task) => task.status === "Completed")
          .length,
      };
    }),
  ];
  const now = new Date();
  const today = dateKey(now);
  const upcomingShared = shared
    .filter((item) => item.status !== "Completed" && item.due)
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 3);
  const completed = data.tasks.filter((task) => task.status === "Completed");
  const pending = data.tasks.filter((task) => task.status !== "Completed");
  const overdue = pending.filter((task) => task.due && isOverdue(task)).length;
  const ordered = pending
    .filter((task) => task.due)
    .sort((a, b) => a.due.localeCompare(b.due));
  const exams = [
    ...ordered.filter((task) => task.type === "Examination"),
    ...shared
      .filter(
        (task) =>
          task.status !== "Completed" && /^exam(ination)?$/i.test(task.kind),
      )
      .map((task) => ({ ...task, subject: task.className })),
  ]
    .filter((task) => task.due >= today)
    .sort((a, b) => a.due.localeCompare(b.due));
  const nextExam = exams[0];
  const studyDeadlines = [
    ...ordered,
    ...shared
      .filter((task) => task.status !== "Completed")
      .map((task) => ({ ...task, subject: task.className })),
  ]
    .filter((task) => task.due >= today)
    .sort((a, b) => a.due.localeCompare(b.due));
  const recommendation = recommendStudy(now, data, exams, studyDeadlines);
  const savedStudy = data.sessions.find(
    (session) => session.id === savedStudyId,
  );

  function addRecommendedStudy() {
    if (!recommendation) return;
    const { session } = recommendation;
    if (
      `${session.date}T${session.time}` <=
      `${dateKey()}T${new Date().toTimeString().slice(0, 5)}`
    ) {
      setSavedStudyId(session.id);
      toast("That time has passed. Choose the updated suggestion.");
      return;
    }
    update((previous) => {
      const dailyHours = previous.sessions
        .filter((item) => item.date === session.date)
        .reduce((hours, item) => hours + item.hours, session.hours);
      if (
        dailyHours > previous.settings.dailyHours ||
        previous.sessions.some((item) => item.id === session.id) ||
        sessionError(previous.sessions, session)
      )
        return previous;
      return { ...previous, sessions: [...previous.sessions, session] };
    });
    setSavedStudyId(session.id);
  }
  const examDays = nextExam
    ? Math.round(
        (parseDate(nextExam.due).getTime() - parseDate(today).getTime()) /
          86_400_000,
      )
    : 0;
  const sessions = data.sessions
    .filter((session) => session.date === today)
    .sort((a, b) => a.time.localeCompare(b.time));
  const announcements = [
    ...sharedAnnouncements,
    ...data.announcements.flatMap((item) => {
      const classroom = data.classes.find(
        (classroom) => classroom.id === item.classId,
      );
      return classroom ? [{ ...item, className: classroom.name }] : [];
    }),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);
  const stats = [
    {
      icon: CheckCircle2,
      label: "Completed tasks",
      value: completed.length,
      to: "/tasks?status=Completed",
    },
    {
      icon: ListTodo,
      label: "Pending tasks",
      value: pending.length,
      to: "/tasks",
    },
    {
      icon: CalendarDays,
      label: "Today's sessions",
      value: sessions.length,
      to: "/planner",
    },
    {
      icon: Timer,
      label: "Focus timer",
      value: "Start",
      to: "/support?tool=focus",
    },
  ];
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
  const achievements = [
    {
      title: "Coursework finisher",
      description: "Complete 10 personal tasks.",
      icon: BookOpenCheck,
      tone: "violet",
      value: completed.filter((task) => !task.classId).length,
      goal: 10,
    },
    {
      title: "Study architect",
      description: "Schedule 5 study sessions.",
      icon: CalendarDays,
      tone: "mint",
      value: data.sessions.length,
      goal: 5,
    },
    {
      title: "Class contributor",
      description: "Complete 5 class requirements.",
      icon: UsersRound,
      tone: "blue",
      value: classCards.reduce((sum, item) => sum + item.completed, 0),
      goal: 5,
    },
    {
      title: "Weekly momentum",
      description: "Finish tasks on 3 days in the last week.",
      icon: Flame,
      tone: "orange",
      value: week.filter(({ count }) => count > 0).length,
      goal: 3,
    },
  ];

  return (
    <div className="overview-workspace">
      <header className="overview-heading">
        <div className="overview-hero-copy">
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
            <span>Welcome,</span>{" "}
            <span>{data.profile.name.trim().split(/\s+/)[0] || "student"}</span>
          </h1>
          <p>
            See what’s due, plan your study time, and pick up with your classes.
          </p>
          <AddTaskButton />
        </div>
        <div className="overview-hero-art" aria-hidden="true">
          <span className="overview-hero-notebook">
            <BookOpen size={34} />
          </span>
          <span className="overview-hero-mascot">
            <CompanionAvatar character={data.companion?.character} size={155} />
          </span>
          <span className="overview-hero-sparkle">
            <Sparkles size={35} />
          </span>
        </div>
      </header>

      <div className="overview-content dashboard-primary">
        <section className="panel overview-panel dashboard-deadlines">
          <SectionHeading
            title="Upcoming deadlines"
            to="/tasks"
            action="View all tasks"
          />
          {ordered.length ? (
            ordered
              .slice(0, 4)
              .map((task) => (
                <TaskRow key={task.id} task={task} compact showPriority />
              ))
          ) : (
            <Empty
              title="You're all caught up!"
              description="Enjoy some free time or plan your next task."
            />
          )}
        </section>
        <section className="panel overview-panel dashboard-agenda">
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
            <Empty
              title="Your study schedule is clear."
              description="Add a session in the planner to make time for your next subject."
            />
          )}
        </section>
      </div>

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

      <nav className="overview-stats" aria-label="Productivity insights">
        {stats.map(({ icon, label, value, to }) => (
          <Link to={to} className="panel overview-stat" key={label}>
            <span className="overview-icon">
              <Icon icon={icon} />
            </span>
            <span>
              <small>{label}</small>
              <strong>{value}</strong>
            </span>
            <Icon icon={ArrowUpRight} size={15} />
          </Link>
        ))}
      </nav>

      <BudgetSummary />

      <section
        className="panel overview-panel dashboard-study-next"
        aria-labelledby="study-next-heading"
      >
        <div className="dashboard-study-next-copy">
          <h2 id="study-next-heading">What should I study next?</h2>
          {savedStudy || recommendation ? (
            <>
              <strong>{(savedStudy ?? recommendation?.session)?.title}</strong>
              <p role="status">
                {savedStudy
                  ? `Added to planner for ${displayDate(savedStudy.date)} at ${savedStudy.time}.`
                  : recommendation?.reason}
              </p>
            </>
          ) : (
            <p>
              No new session to suggest. Check your planner for booked sessions,
              or take practice quizzes to identify topics to review.
            </p>
          )}
        </div>
        {savedStudy ? (
          <Link
            className="btn primary"
            to={`/planner?session=${savedStudy.id}`}
          >
            View session
          </Link>
        ) : (
          recommendation && (
            <div className="dashboard-study-next-actions">
              <span>
                {displayDate(recommendation.session.date)} at{" "}
                {recommendation.session.time} · 30 min
              </span>
              <button
                className="btn primary"
                type="button"
                onClick={addRecommendedStudy}
              >
                Add to planner
              </button>
            </div>
          )
        )}
      </section>
      <section
        className="panel academic-achievements"
        aria-labelledby="achievements-heading"
      >
        <header>
          <span className="overview-icon sand">
            <Trophy size={20} aria-hidden="true" />
          </span>
          <h2 id="achievements-heading">Study achievements</h2>
        </header>
        <ul>
          {achievements.map(
            ({ title, description, icon, tone, value, goal }) => (
              <li key={title} data-tone={tone} data-earned={value >= goal}>
                <span className="achievement-medallion">
                  <Icon icon={icon} size={23} />
                </span>
                <div className="achievement-content">
                  <h3>{title}</h3>
                  <p>{description}</p>
                  <div className="achievement-progress">
                    <progress
                      aria-label={`${title} progress`}
                      max={goal}
                      value={Math.min(value, goal)}
                    />
                    <span>
                      {value >= goal ? "Earned" : `${value} / ${goal}`}
                    </span>
                  </div>
                </div>
              </li>
            ),
          )}
        </ul>
      </section>

      <div className="overview-content dashboard-secondary">
        {upcomingShared.length > 0 && (
          <section className="panel overview-panel dashboard-shared">
            <SectionHeading
              title="Class work due"
              to="/tasks"
              action="Open My Work"
            />
            {upcomingShared.map((item) => (
              <Link
                className="shared-work-row"
                key={item.id}
                to={`/classes/${item.classId}/shared-tasks#requirement-${item.id}`}
              >
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.className}</small>
                </span>
                <time dateTime={item.due}>
                  {displayDate(item.due)}
                  {isOverdue(item) ? " · Overdue" : ""}
                </time>
              </Link>
            ))}
          </section>
        )}
        <section className="panel overview-classes dashboard-classes">
          <SectionHeading
            title="Your classes"
            to="/classes"
            action="View classes"
          />
          {online && !sharedClasses && !classesError ? (
            <div
              role="status"
              className="study-skeleton"
              aria-label="Loading classes"
            />
          ) : classesError && !classCards.length ? (
            <p className="panel overview-empty">
              Classes are temporarily unavailable.{" "}
              <Link className="text-link" to="/classes">
                Open My classes
              </Link>
            </p>
          ) : classCards.length > 0 ? (
            <div className="overview-class-list">
              {classCards.map((classroom) => (
                <ClassCard
                  key={classroom.id}
                  id={classroom.id}
                  name={classroom.name}
                  role={classroom.role}
                  description=""
                  members={classroom.members}
                  complete={classroom.completed}
                  total={classroom.requirements}
                />
              ))}
            </div>
          ) : (
            <p className="panel overview-empty">
              <Link className="text-link" to="/classes">
                Open My classes
              </Link>{" "}
              to create a class or request to join one.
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
                <span className="exam-countdown">
                  {examDays === 0
                    ? "Today"
                    : `${examDays} ${examDays === 1 ? "day" : "days"} away`}
                </span>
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
        <section className="panel overview-panel dashboard-week">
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
                <li key={day} className={day === today ? "current" : undefined}>
                  <span className="sr-only">
                    {displayDate(day)}: {count} completed
                  </span>
                  <span aria-hidden="true" className="overview-week-track">
                    <i
                      title={`${count} completed`}
                      style={{
                        height: count ? `${(count / chartMax) * 100}%` : "3px",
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
        <section className="panel overview-panel dashboard-news">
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
                      <small>{item.className}</small>
                    </div>
                    <time dateTime={item.date}>
                      {displayDate(item.date.slice(0, 10))}
                    </time>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty
              title="Nothing new for now."
              description="Your class updates will appear here."
            />
          )}
        </section>
      </div>
    </div>
  );
}
