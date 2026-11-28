import {
  Bird,
  BookOpen,
  CalendarDays,
  Cat,
  Dog,
  HeartHandshake,
  Search,
  Timer,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useState, type FormEvent } from "react";
import { PageHeading } from "../components/ui";
import { useApp } from "../state/AppContext";
import { dateKey, displayDate, offsetDate } from "../lib/dates";
import { suggestSessions } from "../lib/studyPlan";
import { sessionError } from "../lib/operations";
import type { StudySession } from "../types";
import Tutor from "./Tutor";
import FocusTimer from "../components/FocusTimer";
import { useSharedWork } from "../state/useSharedWork";

const sections = [
  { id: "tutor", label: "Tutor & quizzes", icon: BookOpen },
  { id: "plan", label: "Plan & progress", icon: CalendarDays },
  { id: "focus", label: "Focus timer", icon: Timer },
  { id: "resources", label: "Find resources", icon: Search },
  { id: "wellbeing", label: "Well-being", icon: HeartHandshake },
];
const characters = { owl: Bird, cat: Cat, dog: Dog };

export default function StudentSupport() {
  const [params] = useSearchParams();
  const active =
    sections.find(({ id }) => id === params.get("tool"))?.id ?? "tutor";
  const { data } = useApp();
  const companion = data.companion ?? { name: "Pip", character: "owl" };
  const Character = characters[companion.character];
  return (
    <>
      <PageHeading
        title="Student support"
        description="Get help with a lesson, make a study plan, or find someone to talk to."
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label="Student support tools"
          className="student-nav flex flex-wrap gap-2"
        >
          {sections.map(({ id, label, icon: Icon }) => (
            <Link
              key={id}
              to={`?tool=${id}`}
              aria-current={active === id ? "page" : undefined}
              className={`btn ${active === id ? "active" : "inactive"}`}
            >
              <Icon aria-hidden="true" size={17} /> {label}
            </Link>
          ))}
        </nav>
        <Link className="btn" to="?tool=wellbeing#companion">
          <Character aria-hidden="true" size={18} /> {companion.name}
        </Link>
      </div>
      {active === "tutor" && <Tutor />}
      {active === "plan" && <StudyPlan />}
      {active === "focus" && <FocusTimer />}
      {active === "resources" && <Resources />}
      {active === "wellbeing" && <Wellbeing />}
    </>
  );
}

function StudyPlan() {
  const { data, update, toast, online } = useApp();
  const shared = useSharedWork(online);
  const tasks = [
    ...data.tasks,
    ...shared.map((item) => ({ ...item, subject: item.className })),
  ];
  const [taskId, setTaskId] = useState("");
  const [preview, setPreview] = useState<StudySession[]>([]);
  const [notice, setNotice] = useState("");
  const task = tasks.find((t) => t.id === taskId && t.status !== "Completed");
  const due = task?.due && task.due >= dateKey() ? task.due : offsetDate(6);
  const deadlines = tasks
    .filter((t) => t.status !== "Completed" && t.due)
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 5);

  function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const goal = String(fields.get("goal")).trim();
    const subject = String(fields.get("subject")).trim();
    if (!goal || !subject) {
      setNotice("Enter a study goal and subject.");
      return;
    }
    const count = Number(fields.get("count"));
    const plan = suggestSessions(
      {
        now: new Date(),
        deadline: String(fields.get("deadline")),
        goal,
        subject,
        taskId: task?.id ?? "",
        earliest: String(fields.get("earliest")),
        minutes: Number(fields.get("minutes")),
        count,
        dailyHours: data.settings.dailyHours,
      },
      data.sessions,
    );
    setPreview(plan);
    setNotice(
      !plan.length
        ? "No sessions fit before the deadline. Try a shorter session or a later deadline."
        : plan.length < count
          ? `Only ${plan.length} of ${count} sessions fit before the deadline.`
          : "",
    );
  }

  function save() {
    const unavailable = preview.some((session) => {
      const occupied = data.sessions
        .filter((s) => s.date === session.date)
        .reduce((sum, s) => sum + s.hours, 0);
      return (
        new Date(`${session.date}T${session.time}`) <= new Date() ||
        sessionError(data.sessions, session) ||
        occupied + session.hours > data.settings.dailyHours
      );
    });
    if (unavailable) {
      setNotice("Your availability changed. Preview the plan again.");
      setPreview([]);
      return;
    }
    update((prev) => ({ ...prev, sessions: [...prev.sessions, ...preview] }));
    setPreview([]);
    setNotice("");
    toast("Sessions added to your study planner.");
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <section className="panel student-tool form">
        <h2>Build a study plan</h2>
        <p className="helper">
          We’ll look for one open slot per day over the next 31 days. Sessions
          finish by 10 PM and fit within your daily limit.
        </p>
        <label>
          Plan around a task (optional)
          <select
            value={taskId}
            onChange={(e) => {
              setTaskId(e.target.value);
              setPreview([]);
              setNotice("");
            }}
          >
            <option value="">Choose my own goal</option>
            {tasks
              .filter((t) => t.status !== "Completed")
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
          </select>
        </label>
        <form
          key={taskId}
          className="form"
          onSubmit={generate}
          onChange={() => {
            setPreview([]);
            setNotice("");
          }}
        >
          <label>
            Study goal
            <input
              name="goal"
              maxLength={120}
              required
              defaultValue={task?.title}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Subject
              <input
                name="subject"
                maxLength={60}
                required
                defaultValue={task?.subject}
              />
            </label>
            <label>
              Deadline
              <input
                required
                type="date"
                name="deadline"
                min={dateKey()}
                max={task?.due && task.due >= dateKey() ? task.due : undefined}
                defaultValue={due}
              />
            </label>
            <label>
              Number of sessions
              <select name="count" defaultValue="3">
                {[1, 2, 3, 4, 5, 6, 7].map((count) => (
                  <option key={count}>{count}</option>
                ))}
              </select>
            </label>
            <label>
              Time per session
              <select name="minutes" defaultValue="30">
                {[15, 30, 45, 60, 90, 120].map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes} minutes
                  </option>
                ))}
              </select>
            </label>
            <label>
              Earliest start time
              <input
                required
                type="time"
                name="earliest"
                max="21:45"
                defaultValue="16:00"
              />
            </label>
          </div>
          <button className="btn primary w-fit">Preview plan</button>
        </form>
        {notice && <p role="status">{notice}</p>}
        {preview.length > 0 && (
          <div className="form" aria-label="Proposed sessions">
            <ul className="grid gap-2" aria-live="polite">
              {preview.map((s) => (
                <li key={s.id}>
                  {displayDate(s.date)} at {s.time} · {Math.round(s.hours * 60)}{" "}
                  minutes
                </li>
              ))}
            </ul>
            <button className="btn primary w-fit" onClick={save}>
              Add to planner
            </button>
          </div>
        )}
      </section>
      <div className="grid content-start gap-4">
        <section className="panel student-tool form">
          <h2>Open deadlines</h2>
          {deadlines.length ? (
            <ul className="grid gap-2">
              {deadlines.map((t) => (
                <li key={t.id}>
                  <strong>{t.title}</strong> · {displayDate(t.due)}
                  {t.due < dateKey() && " · Overdue"}
                </li>
              ))}
            </ul>
          ) : (
            <p className="helper">You have no open tasks with deadlines.</p>
          )}
          <Link className="text-link" to="/planner">
            Open study planner
          </Link>
        </section>
        <Progress />
      </div>
    </div>
  );
}

function Progress() {
  const { data, update } = useApp();
  const attempts = data.quizResults ?? [];
  const bySubject = new Map<
    string,
    { label: string; correct: number; total: number; attempts: number }
  >();
  for (const quiz of attempts) {
    const key = quiz.subject.toLocaleLowerCase();
    const stats = bySubject.get(key) ?? {
      label: quiz.subject,
      correct: 0,
      total: 0,
      attempts: 0,
    };
    stats.correct += quiz.correct;
    stats.total += quiz.total;
    stats.attempts++;
    bySubject.set(key, stats);
  }
  const subjects = [...bySubject.entries()].sort(
    ([, a], [, b]) => a.correct / a.total - b.correct / b.total,
  );
  return (
    <section className="panel student-tool form">
      <h2>Quiz progress</h2>
      <p>
        {data.tasks.filter((t) => t.status === "Completed").length} of{" "}
        {data.tasks.length} tasks completed
      </p>
      {subjects.length ? (
        <p className="helper">
          Topics below 70% after at least two quizzes are marked for review.
        </p>
      ) : (
        <p className="helper">
          Finish a quiz to start tracking topics to revisit.
        </p>
      )}
      {subjects.map(([key, stats]) => {
        const score = Math.round((stats.correct * 100) / stats.total);
        return (
          <div key={key}>
            <strong>
              {stats.label} · {score}%
            </strong>
            <progress
              max={stats.total}
              value={stats.correct}
              aria-label={`${stats.label} quiz accuracy`}
            />
            <p className="helper">
              {stats.attempts} {stats.attempts === 1 ? "quiz" : "quizzes"}
              {stats.attempts >= 2 && stats.correct / stats.total < 0.7
                ? " · Review this topic"
                : ""}
            </p>
          </div>
        );
      })}
      {attempts.length > 0 && (
        <details>
          <summary>Quiz history</summary>
          <ul className="grid gap-2">
            {attempts
              .slice()
              .reverse()
              .map((quiz) => (
                <li
                  key={quiz.id}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <span>
                    {quiz.subject} · {quiz.correct}/{quiz.total} ·{" "}
                    {displayDate(quiz.date)}
                  </span>
                  <button
                    className="btn small"
                    aria-label={`Remove ${quiz.subject} score from ${displayDate(quiz.date)}`}
                    onClick={() =>
                      update((prev) => ({
                        ...prev,
                        quizResults: prev.quizResults?.filter(
                          (item) => item.id !== quiz.id,
                        ),
                      }))
                    }
                  >
                    Remove
                  </button>
                </li>
              ))}
          </ul>
        </details>
      )}
    </section>
  );
}

const directory = [
  {
    name: "Bagong Pilipinas Merit Scholarship",
    category: "Scholarships",
    desc: "CHED scholarship information for eligible students entering priority programs.",
    url: "https://bpms.ched.gov.ph/",
  },
  {
    name: "DOST Science Education Institute",
    category: "Scholarships",
    desc: "Science and technology scholarship application help and announcements.",
    url: "https://helpdesk.sei.dost.gov.ph/",
  },
  {
    name: "TESDA Online Program",
    category: "Free learning",
    desc: "Online technical and vocational courses.",
    url: "https://e-tesda.gov.ph/",
  },
  {
    name: "Khan Academy",
    category: "Free learning",
    desc: "Self-paced lessons and practice in math, science, computing, and more.",
    url: "https://www.khanacademy.org/",
  },
  {
    name: "OpenStax",
    category: "Free learning",
    desc: "Open college textbooks in subjects such as biology, statistics, and economics.",
    url: "https://openstax.org/higher-education",
  },
  {
    name: "Campus guidance office",
    category: "Student services",
    desc: "Look up your school’s guidance office on its campus website for counseling or referrals.",
  },
  {
    name: "Campus student affairs office",
    category: "Student services",
    desc: "Ask your student affairs office about grants, peer tutoring, and campus services.",
  },
  {
    name: "Campus clinic or local health center",
    category: "Student services",
    desc: "Contact your campus clinic or local health center for help finding in-person care.",
  },
];
function Resources() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const matches = directory.filter(
    (item) =>
      (!category || item.category === category) &&
      `${item.name} ${item.category} ${item.desc}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <section className="panel student-tool form">
      <h2>Student resources</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          Search resources
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label>
          Category
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">All categories</option>
            {[...new Set(directory.map((item) => item.category))].map(
              (item) => (
                <option key={item}>{item}</option>
              ),
            )}
          </select>
        </label>
      </div>
      <p className="helper" role="status">
        {matches.length} {matches.length === 1 ? "resource" : "resources"}{" "}
        found. Check each provider for current availability.
      </p>
      <ul className="grid gap-4 sm:grid-cols-2">
        {matches.map((item) => (
          <li className="panel student-tool form" key={item.name}>
            <h3>{item.name}</h3>
            <p className="helper">{item.category}</p>
            <p>{item.desc}</p>
            {item.url && (
              <a
                className="text-link"
                href={item.url}
                target="_blank"
                rel="noreferrer"
              >
                Visit {item.name} (opens in a new tab)
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

const checkIns = {
  okay: {
    label: "Doing okay",
    response:
      "Take a moment to notice what helped today. If you’re ready to study, pick one small goal and leave time for a break.",
  },
  stressed: {
    label: "Stressed or overwhelmed",
    response:
      "Choose one task you can pause or ask for help with. A trusted classmate, instructor, or school guidance counselor can help you work through academic pressure.",
  },
  support: {
    label: "I’d like support",
    response:
      "Reach out to your campus guidance counselor, campus clinic, or someone you trust. You can start by saying, “I’m having a hard time and could use someone to talk to.”",
  },
};
function Wellbeing() {
  const { data, update, toast } = useApp();
  const companion = data.companion ?? { name: "Pip", character: "owl" };
  const [mood, setMood] = useState<keyof typeof checkIns | "">("");
  const [name, setName] = useState(companion.name);
  const [character, setCharacter] = useState(companion.character);
  const Character = characters[character];
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="panel student-tool form">
        <h2>Well-being check-in</h2>
        <p className="helper">
          Your answer stays on this screen and is cleared when you leave it.
        </p>
        <label>
          How are you feeling today?
          <select
            value={mood}
            onChange={(e) => setMood(e.target.value as typeof mood)}
          >
            <option value="">Choose how you feel</option>
            {Object.entries(checkIns).map(([key, value]) => (
              <option key={key} value={key}>
                {value.label}
              </option>
            ))}
          </select>
        </label>
        <div role="status">{mood && checkIns[mood].response}</div>
        <Link className="text-link" to="?tool=resources">
          Find student support services
        </Link>
        <p className="helper">
          If you’re in immediate danger or can’t stay safe, contact local
          emergency services or go to the nearest emergency department.
        </p>
      </section>
      <section id="companion" className="panel student-tool form">
        <h2>Study companion</h2>
        <div className="row">
          <Character aria-hidden="true" size={32} />
          <strong>{name || "Your companion"}</strong>
        </div>
        <p className="helper">
          Give your companion a name and choose who will join you in Student
          Support.
        </p>
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim()) return toast("Enter a companion name.");
            update((prev) => ({
              ...prev,
              companion: { name: name.trim(), character },
            }));
            toast("Study companion saved.");
          }}
        >
          <label>
            Name
            <input
              required
              maxLength={32}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            Character
            <select
              value={character}
              onChange={(e) => setCharacter(e.target.value as typeof character)}
            >
              <option value="owl">Owl</option>
              <option value="cat">Cat</option>
              <option value="dog">Dog</option>
            </select>
          </label>
          <button className="btn primary w-fit">Save companion</button>
        </form>
      </section>
    </div>
  );
}
