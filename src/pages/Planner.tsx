import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useSharedWork } from "../state/useSharedWork";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock3,
  AlertCircle,
  Timer,
} from "lucide-react";
import { useApp } from "../state/AppContext";
import { Field, Icon, Modal, PageHeading } from "../components/ui";
import { dateKey, monday, parseDate } from "../lib/dates";
import type { StudySession } from "../types";
import { sessionError, saveSession } from "../lib/operations";
import { practiceQuizLink } from "../lib/studyRecommendation";
export default function Planner() {
  const { data, update, toast, online } = useApp();
  const [params, setParams] = useSearchParams();
  const shared = useSharedWork(online);
  const plannerTasks = [
    ...data.tasks,
    ...shared.map((item) => ({ ...item, subject: item.className })),
  ];
  const [view, setView] = useState<"week" | "month">("week");
  const [week, setWeek] = useState(0);
  const [month, setMonth] = useState(0);
  const [editor, setEditor] = useState<StudySession | "new" | null>(null);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const start = monday(week);
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth() + month, 1);
  const monthLength = new Date(
    monthStart.getFullYear(),
    monthStart.getMonth() + 1,
    0,
  ).getDate();
  const days = Array.from(
    { length: view === "week" ? 7 : monthLength },
    (_, i) => {
      const d = new Date(view === "week" ? start : monthStart);
      d.setDate(d.getDate() + i);
      return d;
    },
  );
  const current = editor && editor !== "new" ? editor : null;
  const requested = shared.find(
    (item) => item.id === params.get("requirement"),
  );
  const requestedSession = data.sessions.find(
    (session) => session.id === params.get("session"),
  );
  useEffect(() => {
    if (!requestedSession) return;
    const offset = Math.floor(
      Math.round(
        (parseDate(requestedSession.date).getTime() -
          parseDate(dateKey(monday())).getTime()) /
          86_400_000,
      ) / 7,
    );
    setWeek(offset);
    setView("week");
    open(requestedSession);
    setParams(
      (previous) => {
        previous.delete("session");
        return previous;
      },
      { replace: true },
    );
  }, [requestedSession, setParams]);
  useEffect(() => {
    if (!requested) return;
    open({
      id: "",
      taskId: requested.id,
      title: `Study for ${requested.title}`,
      subject: requested.className,
      date: dateKey(),
      time: "16:00",
      hours: 0.5,
    });
    setParams(
      (previous) => {
        previous.delete("requirement");
        return previous;
      },
      { replace: true },
    );
  }, [requested, setParams]);
  const visibleSessions = data.sessions.filter(
    (s) =>
      s.date >= dateKey(days[0]) && s.date <= dateKey(days[days.length - 1]),
  );
  function open(session: StudySession | "new") {
    setEditor(session);
    setError("");
    setConfirm(false);
  }
  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);

    const s: StudySession = {
      id: current?.id || crypto.randomUUID(),
      title: String(f.get("title")).trim(),
      date: String(f.get("date")),
      time: String(f.get("time")),
      hours: Number(f.get("hours")),
      subject: String(f.get("subject")).trim(),
      taskId: current?.taskId ?? "",
    };
    if (!s.subject) {
      setError("Enter a subject for this study session.");
      return;
    }
    const error = sessionError(data.sessions, s);
    if (error) {
      setError(error);
      return;
    }
    if (current?.id && !window.confirm("Apply changes to this study session?"))
      return;
    update((d) => ({ ...d, sessions: saveSession(d.sessions, s) }));
    toast(current?.id ? "Study session updated." : "Study session scheduled.");
    setEditor(null);
  }
  return (
    <div className="planner-page">
      <PageHeading
        title="Study planner"
        description="Schedule study sessions and track your available time."
      >
        <Link className="btn" to="/support?tool=focus">
          <Icon icon={Timer} /> Focus timer
        </Link>
        <button className="btn primary" onClick={() => open("new")}>
          <Icon icon={Plus} />
          Schedule session
        </button>
      </PageHeading>
      <div className="planner-summary">
        <div>
          <Clock3 size={20} />
          <strong>{visibleSessions.reduce((a, s) => a + s.hours, 0)}h</strong>
          <span>planned this {view}</span>
        </div>
        <div>
          <span>Daily study capacity</span>
          <strong>{data.settings.dailyHours}h</strong>
        </div>
      </div>
      <div className="calendar-toolbar">
        <div className="row">
          <button
            className="icon-btn"
            aria-label={`Previous ${view}`}
            onClick={() =>
              view === "week" ? setWeek(week - 1) : setMonth(month - 1)
            }
          >
            <Icon icon={ChevronLeft} />
          </button>
          <h2>
            {view === "month" ? (
              monthStart.toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
              })
            ) : (
              <>
                {days[0].toLocaleDateString("en-US", {
                  month: "long",
                  day: "numeric",
                })}
                {" to "}
                {days[6].toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </>
            )}
          </h2>
          <button
            className="icon-btn"
            aria-label={`Next ${view}`}
            onClick={() =>
              view === "week" ? setWeek(week + 1) : setMonth(month + 1)
            }
          >
            <Icon icon={ChevronRight} />
          </button>
        </div>
        <div className="calendar-actions">
          <div className="view-switch" role="group" aria-label="Calendar view">
            <button
              className="btn small"
              aria-pressed={view === "week"}
              onClick={() => setView("week")}
            >
              Week
            </button>
            <button
              className="btn small"
              aria-pressed={view === "month"}
              onClick={() => setView("month")}
            >
              Month
            </button>
          </div>
          <button
            className="btn small"
            onClick={() => (view === "week" ? setWeek(0) : setMonth(0))}
          >
            This {view}
          </button>
        </div>
      </div>
      <div
        className={`week-calendar ${view === "month" ? "month-calendar" : ""}`}
        key={dateKey(days[0]) + view}
      >
        {days.map((day) => {
          const key = dateKey(day);
          const sessions = visibleSessions
            .filter((s) => s.date === key)
            .sort((a, b) => a.time.localeCompare(b.time));
          const total = sessions.reduce((a, s) => a + s.hours, 0);
          const overloaded = total > data.settings.dailyHours;
          return (
            <section
              className={`calendar-day ${key === dateKey() ? "is-today" : ""}`}
              key={key}
              style={
                view === "month" && day.getDate() === 1
                  ? ({
                      "--month-start": ((day.getDay() + 6) % 7) + 1,
                    } as React.CSSProperties)
                  : undefined
              }
            >
              <header>
                <span>
                  {day.toLocaleDateString("en-US", { weekday: "short" })}
                </span>
                <strong>{day.getDate()}</strong>
                <small className={overloaded ? "danger-text" : ""}>
                  {total}h / {data.settings.dailyHours}h
                </small>
              </header>
              <div className="calendar-day-body">
                {sessions.map((s) => (
                  <button
                    key={s.id}
                    className={`session-card ${data.classes.find((c) => c.name === s.subject)?.color || "indigo"}`}
                    onClick={() => open(s)}
                  >
                    <span>
                      {s.time} for {s.hours}h
                    </span>
                    <strong>{s.title}</strong>
                    <small>
                      {data.classes.find((c) => c.name === s.subject)?.code ||
                        s.subject}
                    </small>
                    {s.taskId && (
                      <small>
                        {plannerTasks.find((t) => t.id === s.taskId)?.classId
                          ? "Shared requirement"
                          : "Personal task"}
                      </small>
                    )}
                  </button>
                ))}
                {!sessions.length && view === "week" && (
                  <span className="free-day">No sessions scheduled</span>
                )}
                <button
                  className="add-session"
                  aria-label={`Add session on ${key}`}
                  onClick={() =>
                    open({
                      id: "",
                      title: "",
                      subject: data.classes[0]?.name || "Personal study",
                      date: key,
                      time: "09:00",
                      hours: 1,
                      taskId: "",
                    })
                  }
                >
                  <Plus size={16} />
                  {view === "week" && <span>Add session</span>}
                </button>
                {overloaded && (
                  <p className="overload">
                    <AlertCircle size={14} />
                    Over capacity by {total - data.settings.dailyHours}h
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>
      <p className="helper space-top">
        Leave room for breaks. Select any session to edit its time, workload, or
        linked task.
      </p>
      {editor && (
        <Modal
          title={
            current?.id ? "Edit study session" : "Schedule a study session"
          }
          onClose={() => setEditor(null)}
        >
          <form className="form" onSubmit={save}>
            <Field label="Session title">
              <input
                autoFocus
                name="title"
                required
                defaultValue={current?.title}
                placeholder="What will you focus on?"
              />
            </Field>
            <Field label="Subject">
              <input
                name="subject"
                required
                defaultValue={current?.subject || ""}
                placeholder="e.g. Web development"
              />
            </Field>
            <div className="form-grid">
              <Field label="Date">
                <input
                  type="date"
                  name="date"
                  required
                  defaultValue={current?.date || dateKey()}
                />
              </Field>
              <Field label="Start time">
                <input
                  type="time"
                  name="time"
                  required
                  defaultValue={current?.time || "09:00"}
                />
              </Field>
              <Field label="Duration (hours)">
                <input
                  type="number"
                  name="hours"
                  min="0.25"
                  max="12"
                  step="0.25"
                  required
                  defaultValue={current?.hours || 1}
                />
              </Field>
            </div>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {confirm && (
              <div className="error">
                Remove this study session?{" "}
                <button
                  className="text-link danger-text"
                  type="button"
                  onClick={() => {
                    update((d) => ({
                      ...d,
                      sessions: d.sessions.filter((s) => s.id !== current?.id),
                    }));
                    setEditor(null);
                    toast("Session removed.");
                  }}
                >
                  Yes, remove session
                </button>
              </div>
            )}
            <div className="modal-actions">
              {current?.id && (
                <Link className="btn" to={practiceQuizLink(current.subject)}>
                  Practice quiz
                </Link>
              )}
              {current?.id && (
                <button
                  type="button"
                  className="btn danger"
                  onClick={() => setConfirm(true)}
                >
                  Remove
                </button>
              )}
              <button
                type="button"
                className="btn"
                onClick={() => setEditor(null)}
              >
                Cancel
              </button>
              <button className="btn primary">Save session</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
