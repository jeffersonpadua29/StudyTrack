import {
  BookOpen,
  CalendarDays,
  HeartHandshake,
  Search,
  Timer,
} from "lucide-react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useEffect, useState, type FormEvent } from "react";
import { PageHeading } from "../components/ui";
import { useApp } from "../state/AppContext";
import { dateKey, displayDate, offsetDate } from "../lib/dates";
import { suggestSessions } from "../lib/studyPlan";
import { quizStats } from "../lib/studyRecommendation";
import { sessionError } from "../lib/operations";
import type { StudySession } from "../types";
import Tutor from "./Tutor";
import FocusTimer from "../components/FocusTimer";
import CompanionAvatar from "../components/CompanionAvatar";
import { species } from "../lib/petPocket";
import { useSharedWork } from "../state/useSharedWork";

const sections = [
  { id: "tutor", label: "Tutor & quizzes", icon: BookOpen },
  { id: "plan", label: "Plan & progress", icon: CalendarDays },
  { id: "focus", label: "Focus timer", icon: Timer },
  { id: "resources", label: "Find resources", icon: Search },
  { id: "wellbeing", label: "Well-being", icon: HeartHandshake },
];

export default function StudentSupport() {
  const [params] = useSearchParams();
  const { hash } = useLocation();
  const practice = params.get("practice")?.trim() ?? "";
  const active =
    sections.find(({ id }) => id === params.get("tool"))?.id ?? "tutor";
  const customizing = active === "wellbeing" && hash === "#companion";
  useEffect(() => {
    if (customizing) {
      document.getElementById("companion")?.scrollIntoView({ block: "start" });
    }
  }, [customizing]);
  const { data } = useApp();
  const companion = data.companion ?? { name: "Pip", character: "owl" };
  return (
    <>
      <PageHeading
        title="Student support"
        description="Choose what you need for your next study session."
      />
      <nav
        aria-label="Student support tools"
        className="student-nav support-tools"
      >
        {sections.map(({ id, label, icon: Icon }) => (
          <Link
            key={id}
            to={`?tool=${id}`}
            aria-current={active === id ? "page" : undefined}
            className="btn"
          >
            <Icon aria-hidden="true" size={17} />{" "}
            {id === "wellbeing" ? `Well-being & ${companion.name}` : label}
          </Link>
        ))}
      </nav>
      {active === "tutor" && <Tutor key={practice} practice={practice} />}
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
  const [taskName, setTaskName] = useState("");
  const [preview, setPreview] = useState<StudySession[]>([]);
  const [notice, setNotice] = useState("");
  const openTasks = tasks.filter((task) => task.status !== "Completed");
  function taskLabel(task: (typeof tasks)[number]) {
    return `${task.title} (${task.subject})`;
  }
  const matchingTasks = openTasks.filter(
    (task) => taskLabel(task) === taskName,
  );
  const task = matchingTasks.length === 1 ? matchingTasks[0] : undefined;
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
          <input
            list="study-plan-tasks"
            value={taskName}
            onChange={(event) => {
              setTaskName(event.currentTarget.value);
              setPreview([]);
              setNotice("");
            }}
            placeholder="Type a task title or leave blank"
          />
          <datalist id="study-plan-tasks">
            {openTasks.map((item) => (
              <option key={item.id} value={taskLabel(item)} />
            ))}
          </datalist>
        </label>
        <form
          key={task?.id ?? ""}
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
  const subjects = [...quizStats(attempts)].sort(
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
    name: "TUP Manila Career Guidance and Counseling",
    category: "Mental health",
    desc: "Find individual and group counseling, academic guidance, and consultation through the Manila campus.",
    url: "https://www.tup.edu.ph/pages/students/office-of-student-affairs",
  },
  {
    name: "TUP Manila Office of Student Affairs",
    category: "Student services",
    desc: "Find Manila campus student welfare, financial aid, health services, and campus support.",
    url: "https://www.tup.edu.ph/pages/students/office-of-student-affairs",
  },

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
    category: "Mental health",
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
  {
    name: "OWWA scholarship programs",
    category: "Scholarships",
    desc: "Check education assistance for eligible dependents of overseas Filipino workers.",
    url: "https://scholarship.owwa.gov.ph/",
  },
  {
    name: "CHED merit scholarship guidelines",
    category: "Scholarships",
    desc: "Review eligibility and application requirements for the merit scholarship.",
    url: "https://ched.gov.ph/wp-content/uploads/CMO-No.-13-S.-2025-Revised-CMSP-guidelines.pdf",
  },
  {
    name: "University of the Philippines",
    category: "Admissions",
    desc: "Check UPCAT announcements, requirements, and application dates.",
    url: "https://upcat.up.edu.ph/",
  },
  {
    name: "Polytechnic University of the Philippines",
    category: "Admissions",
    desc: "Find application schedules and entrance exam information by campus.",
    url: "https://www.pup.edu.ph/iapply/",
  },
  {
    name: "Ateneo undergraduate admissions",
    category: "Admissions",
    desc: "Review freshman application steps and admissions updates.",
    url: "https://ateneo.admissions.ph/",
  },
  {
    name: "UP College of Education student support",
    category: "Student services",
    desc: "Find student helpdesk and academic support resources.",
    url: "https://educ.upd.edu.ph/student-support/",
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
    <section className="panel student-tool form resource-directory">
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
      <ul className="resource-grid">
        {matches.map((item) => (
          <li
            className="resource-card"
            data-category={item.category}
            key={item.name}
          >
            <span className="resource-category">{item.category}</span>
            <h3>{item.name}</h3>
            <p>{item.desc}</p>
            {item.url && (
              <a
                className="text-link"
                href={item.url}
                target="_blank"
                rel="noreferrer"
              >
                Visit official site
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
    actions: [
      { label: "Start a focus session", to: "?tool=focus" },
      { label: "Plan a study block", to: "?tool=plan" },
    ],
    suggestBreathing: false,
  },
  tired: {
    label: "Low energy or tired",
    response:
      "Keep things light today. Drink some water, take a short timed break, and focus on just one priority task instead of everything at once.",
    actions: [
      { label: "Take a 5-min break", to: "?tool=focus" },
      { label: "Review study plan", to: "?tool=plan" },
    ],
    suggestBreathing: false,
  },
  stressed: {
    label: "Stressed or overwhelmed",
    response:
      "Choose one task you can pause or ask for help with. A trusted classmate, instructor, or school guidance counselor can help you work through academic pressure.",
    actions: [
      { label: "Take a short break", to: "?tool=focus" },
      { label: "Find student support", to: "?tool=resources" },
    ],
    suggestBreathing: true,
  },
  support: {
    label: "I’d like support",
    response:
      "Reach out to your campus guidance counselor, campus clinic, or someone you trust. You can start by saying, “I’m having a hard time and could use someone to talk to.”",
    actions: [{ label: "Find student support services", to: "?tool=resources" }],
    suggestBreathing: true,
  },
};

const breathingPhases = [
  { label: "Inhale slowly", seconds: 4 },
  { label: "Hold gently", seconds: 4 },
  { label: "Exhale slowly", seconds: 4 },
] as const;

function Wellbeing() {
  const { data, update, toast } = useApp();
  const companion = data.companion ?? { name: "Pip", character: "owl" };
  const [mood, setMood] = useState<keyof typeof checkIns | "">("");
  const [breather, setBreather] = useState<{
    step: number;
    seconds: number;
    cycles: number;
  } | null>(null);
  const [name, setName] = useState(companion.name);
  const [character, setCharacter] = useState(
    companion.character === "owl" ? "sprout" : companion.character,
  );
  const breathingActive = breather !== null;

  useEffect(() => {
    if (!breathingActive) return;
    const timer = window.setInterval(() => {
      setBreather((current) => {
        if (!current) return null;
        if (current.seconds > 1) {
          return { ...current, seconds: current.seconds - 1 };
        }
        const nextStep = (current.step + 1) % breathingPhases.length;
        const nextCycles = nextStep === 0 ? current.cycles - 1 : current.cycles;
        if (nextCycles <= 0) return null;
        return {
          step: nextStep,
          seconds: breathingPhases[nextStep].seconds,
          cycles: nextCycles,
        };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [breathingActive]);

  function startBreathing() {
    setBreather({
      step: 0,
      seconds: breathingPhases[0].seconds,
      cycles: 4,
    });
  }

  function selectMood(next: keyof typeof checkIns | "") {
    setMood(next);
    if (!next) setBreather(null);
  }

  const selected = mood ? checkIns[mood] : undefined;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="panel student-tool form">
        <h2>Well-being check-in</h2>
        <p className="helper">
          Your answer stays on this screen and is cleared when you leave it.
        </p>
        <div
          className="wellbeing-moods"
          role="group"
          aria-label="How are you feeling today?"
        >
          {Object.entries(checkIns).map(([key, value]) => (
            <button
              key={key}
              type="button"
              className={mood === key ? "btn primary small" : "btn small"}
              aria-pressed={mood === key}
              onClick={() =>
                selectMood(mood === key ? "" : (key as keyof typeof checkIns))
              }
            >
              {value.label}
            </button>
          ))}
        </div>
        <label>
          Or choose from the list
          <select
            value={mood}
            onChange={(e) => selectMood(e.target.value as typeof mood)}
          >
            <option value="">Choose how you feel</option>
            {Object.entries(checkIns).map(([key, value]) => (
              <option key={key} value={key}>
                {value.label}
              </option>
            ))}
          </select>
        </label>
        {selected && (
          <div className="wellbeing-response" role="status">
            <p>{selected.response}</p>
            <div className="wellbeing-actions">
              {selected.actions.map((action) => (
                <Link key={action.to} className="btn small" to={action.to}>
                  {action.label}
                </Link>
              ))}
              {selected.suggestBreathing && !breather && (
                <button
                  type="button"
                  className="btn primary small"
                  onClick={startBreathing}
                >
                  Start 1-minute breathing reset
                </button>
              )}
              <button
                type="button"
                className="btn small"
                onClick={() => selectMood("")}
              >
                Clear check-in
              </button>
            </div>
          </div>
        )}
        <div className="wellbeing-breather">
          {breather ? (
            <div className="wellbeing-breather-active" role="status">
              <div>
                <strong>{breathingPhases[breather.step].label}</strong>
                <span className="helper">
                  {" "}
                  · {breather.seconds}s ({breather.cycles}{" "}
                  {breather.cycles === 1 ? "round" : "rounds"} left)
                </span>
              </div>
              <button
                type="button"
                className="btn small"
                onClick={() => setBreather(null)}
              >
                Stop reset
              </button>
            </div>
          ) : (
            !selected?.suggestBreathing && (
              <button
                type="button"
                className="btn small w-fit"
                onClick={startBreathing}
              >
                Take a 1-minute breathing reset
              </button>
            )
          )}
        </div>
        <Link className="text-link" to="?tool=resources">
          Find student support services
        </Link>
        <p className="helper">
          If you’re in immediate danger or can’t stay safe, contact local
          emergency services or go to the nearest emergency department.
        </p>
      </section>
      <section id="companion" className="panel student-tool form">
        <header className="companion-customize-preview">
          <span>
            <CompanionAvatar character={character} size={68} />
          </span>
          <div>
            <h2>Customize your study pet</h2>
            <p>
              <strong>{name.trim() || "Your companion"}</strong>
            </p>
          </div>
        </header>
        <p className="helper">
          Choose a character and name. Your companion can remind you what’s due
          and help you plan your study time.
        </p>
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim()) return toast("Enter a companion name.");
            if (!window.confirm("Apply changes to your study companion?"))
              return;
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
              {Object.entries(species).map(([key, pet]) => (
                <option key={key} value={key}>{pet.label}</option>
              ))}
            </select>
          </label>
          <button className="btn primary w-fit">Save companion</button>
        </form>
      </section>
    </div>
  );
}
