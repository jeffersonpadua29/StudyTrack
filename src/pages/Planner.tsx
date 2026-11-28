import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useSharedWork } from "../state/useSharedWork";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock3,
  AlertCircle,
} from "lucide-react";
import { useApp } from "../state/AppContext";
import {
  Badge,
  Field,
  Icon,
  Modal,
  PageHeading,
  Subject,
} from "../components/ui";
import { dateKey, monday, parseDate } from "../lib/dates";
import type { StudySession } from "../types";
import { sessionError, saveSession } from "../lib/operations";
export default function Planner() {
  const { data, update, toast, online } = useApp();
  const [params, setParams] = useSearchParams();
  const shared = useSharedWork(online);
  const plannerTasks = [
    ...data.tasks,
    ...shared.map((item) => ({ ...item, subject: item.className })),
  ];
  const [week, setWeek] = useState(0);
  const [editor, setEditor] = useState<StudySession | "new" | null>(null);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const start = monday(week);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return d;
  });
  const current = editor && editor !== "new" ? editor : null;
  const [selectedTask, setSelectedTask] = useState("");
  const requested = shared.find(
    (item) => item.id === params.get("requirement"),
  );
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
  const weekSessions = data.sessions.filter(
    (s) => s.date >= dateKey(days[0]) && s.date <= dateKey(days[6]),
  );
  function open(session: StudySession | "new") {
    setEditor(session);
    setSelectedTask(session === "new" ? "" : session.taskId);
    setError("");
    setConfirm(false);
  }
  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const task = plannerTasks.find((t) => t.id === selectedTask);
    const s: StudySession = {
      id: current?.id || crypto.randomUUID(),
      title: String(f.get("title")).trim(),
      date: String(f.get("date")),
      time: String(f.get("time")),
      hours: Number(f.get("hours")),
      subject: task?.subject || String(f.get("subject")),
      taskId: selectedTask,
    };
    const error = sessionError(data.sessions, s);
    if (error) {
      setError(error);
      return;
    }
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
        <button className="btn primary" onClick={() => open("new")}>
          <Icon icon={Plus} />
          Schedule session
        </button>
      </PageHeading>
      <div className="planner-summary">
        <div>
          <Clock3 size={20} />
          <strong>{weekSessions.reduce((a, s) => a + s.hours, 0)}h</strong>
          <span>planned this week</span>
        </div>
        <div>
          <span>Daily study capacity</span>
          <strong>{data.settings.dailyHours}h</strong>
        </div>
        <Badge tone="indigo">Balance matters</Badge>
      </div>
      <div className="calendar-toolbar">
        <div className="row">
          <button
            className="icon-btn"
            aria-label="Previous week"
            onClick={() => setWeek((w) => w - 1)}
          >
            <Icon icon={ChevronLeft} />
          </button>
          <h2>
            {days[0].toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
            })}{" "}
            –{" "}
            {days[6].toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </h2>
          <button
            className="icon-btn"
            aria-label="Next week"
            onClick={() => setWeek((w) => w + 1)}
          >
            <Icon icon={ChevronRight} />
          </button>
        </div>
        <button className="btn small" onClick={() => setWeek(0)}>
          This week
        </button>
      </div>
      <div className="week-calendar">
        {days.map((day) => {
          const key = dateKey(day);
          const sessions = weekSessions
            .filter((s) => s.date === key)
            .sort((a, b) => a.time.localeCompare(b.time));
          const total = sessions.reduce((a, s) => a + s.hours, 0);
          const overloaded = total > data.settings.dailyHours;
          return (
            <section
              className={`calendar-day ${key === dateKey() ? "is-today" : ""}`}
              key={key}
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
                {!sessions.length && (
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
                  <span>Add session</span>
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
            <Field label="Link a task (optional)">
              <select
                value={selectedTask}
                onChange={(e) => setSelectedTask(e.target.value)}
              >
                <option value="">Independent study</option>
                {plannerTasks
                  .filter(
                    (t) => t.status !== "Completed" || t.id === selectedTask,
                  )
                  .map((t) => (
                    <option value={t.id} key={t.id}>
                      {t.title}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Subject">
              <select
                name="subject"
                disabled={!!selectedTask}
                defaultValue={current?.subject}
              >
                {data.classes.map((c) => (
                  <option key={c.id}>{c.name}</option>
                ))}
                <option>Personal study</option>
              </select>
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
