import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useApp } from "../state/AppContext";
import { Modal, Field, Icon } from "./ui";
import { dateKey } from "../lib/dates";
import type { Task } from "../types";
import { saveTask } from "../lib/operations";
export default function TaskEditor() {
  const { data, update, toast, taskEditor, editTask } = useApp();
  const draft = taskEditor !== "new" ? taskEditor : null;
  const existing =
    draft && data.tasks.some((t) => t.id === draft.id) ? draft : null;
  const [task, setTask] = useState<Task>(
    draft || {
      id: crypto.randomUUID(),
      title: "",
      description: "",
      subject: data.classes[0]?.name || "Personal study",
      due: dateKey(),
      priority: "Medium",
      hours: 1,
      status: "Pending",
      type: "Assignment",
      subtasks: [],
    },
  );
  const [sub, setSub] = useState("");
  const [confirm, setConfirm] = useState(false);
  const canManage =
    !task.classId ||
    data.classes.find((c) => c.id === task.classId)?.role !== "Member";
  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!task.title.trim()) return;
    if (existing && !window.confirm("Apply changes to this task?")) return;
    update((d) => {
      const latest = d.tasks.find((item) => item.id === task.id);
      if (existing && !latest) return d;
      const next = latest
        ? {
            ...task,
            status: latest.status,
            completedAt: latest.completedAt,
            subtasks: task.subtasks.map((item) => ({
              ...item,
              done:
                latest.subtasks.find((previous) => previous.id === item.id)
                  ?.done ?? item.done,
            })),
          }
        : task;
      return { ...d, tasks: saveTask(d.tasks, next) };
    });
    toast(existing ? "Task updated." : "Task created.");
    editTask(null);
  }
  return (
    <Modal
      title={existing ? "Edit task" : "Create a task"}
      onClose={() => editTask(null)}
    >
      <form onSubmit={save} className="form">
        <Field label="Task title">
          <input
            autoFocus
            required
            maxLength={120}
            value={task.title}
            disabled={!canManage}
            onChange={(e) => setTask({ ...task, title: e.target.value })}
            placeholder="What do you need to work on?"
          />
        </Field>
        <Field label="Description">
          <textarea
            rows={3}
            value={task.description}
            disabled={!canManage}
            onChange={(e) => setTask({ ...task, description: e.target.value })}
          />
        </Field>
        <div className="form-grid">
          <Field label="Subject">
            <select
              value={task.subject}
              disabled={!canManage || !!task.classId}
              onChange={(e) => setTask({ ...task, subject: e.target.value })}
            >
              {[
                ...new Set([
                  ...data.classes.map((c) => c.name),
                  task.subject,
                  "Personal study",
                ]),
              ].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Deadline">
            <input
              type="date"
              required
              value={task.due}
              disabled={!canManage}
              onChange={(e) => setTask({ ...task, due: e.target.value })}
            />
          </Field>
          <Field label="Priority">
            <select
              value={task.priority}
              disabled={!canManage}
              onChange={(e) =>
                setTask({
                  ...task,
                  priority: e.target.value as Task["priority"],
                })
              }
            >
              {["Low", "Medium", "High"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Estimated hours">
            <input
              type="number"
              min="0.25"
              max="200"
              step="0.25"
              required
              disabled={!canManage}
              value={task.hours}
              onChange={(e) =>
                setTask({ ...task, hours: Number(e.target.value) })
              }
            />
          </Field>
          {!existing && (
            <Field label="Initial status">
              <select
                value={task.status}
                onChange={(e) =>
                  setTask({ ...task, status: e.target.value as Task["status"] })
                }
              >
                {["Pending", "In Progress", "Completed"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Requirement type">
            <select
              value={task.type}
              disabled={!canManage}
              onChange={(e) => setTask({ ...task, type: e.target.value })}
            >
              {["Assignment", "Quiz", "Examination", "Project", "Other"].map(
                (s) => (
                  <option key={s}>{s}</option>
                ),
              )}
            </select>
          </Field>
        </div>
        {!existing && (
          <Field label="Share with class">
            <select
              value={task.classId || ""}
              onChange={(e) => {
                const c = data.classes.find((c) => c.id === e.target.value);
                setTask({
                  ...task,
                  classId: c?.id,
                  subject: c?.name || task.subject,
                  postedBy: data.profile.name,
                });
              }}
            >
              <option value="">Personal task</option>
              {data.classes
                .filter((c) => c.role !== "Member")
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </Field>
        )}
        {task.classId && (
          <p className="helper">
            Shared requirement · Your status and subtasks are personal.
          </p>
        )}
        <div className="subtasks">
          <h3>Your subtasks</h3>
          {task.subtasks.map((s) => (
            <div className="subtask" key={s.id}>
              {existing ? (
                <span>{s.title}</span>
              ) : (
                <label>
                  <input
                    type="checkbox"
                    checked={s.done}
                    onChange={() =>
                      setTask({
                        ...task,
                        subtasks: task.subtasks.map((x) =>
                          x.id === s.id ? { ...x, done: !x.done } : x,
                        ),
                      })
                    }
                  />
                  {s.title}
                </label>
              )}
              <button
                type="button"
                className="icon-btn"
                aria-label={`Remove ${s.title}`}
                onClick={() =>
                  setTask({
                    ...task,
                    subtasks: task.subtasks.filter((x) => x.id !== s.id),
                  })
                }
              >
                <Icon icon={Trash2} size={15} />
              </button>
            </div>
          ))}
          <div className="inline-form">
            <input
              aria-label="New subtask"
              placeholder="Break it into a smaller step"
              value={sub}
              onChange={(e) => setSub(e.target.value)}
            />
            <button
              type="button"
              className="btn"
              disabled={!sub.trim()}
              onClick={() => {
                setTask({
                  ...task,
                  subtasks: [
                    ...task.subtasks,
                    { id: crypto.randomUUID(), title: sub.trim(), done: false },
                  ],
                });
                setSub("");
              }}
            >
              <Icon icon={Plus} />
              Add
            </button>
          </div>
        </div>
        {confirm && (
          <div className="error" role="alert">
            Delete this task and its subtasks?{" "}
            <button
              type="button"
              className="text-link danger-text"
              onClick={() => {
                update((d) => ({
                  ...d,
                  tasks: d.tasks.filter((t) => t.id !== task.id),
                  sessions: d.sessions.map((s) =>
                    s.taskId === task.id ? { ...s, taskId: "" } : s,
                  ),
                }));
                toast("Task deleted.");
                editTask(null);
              }}
            >
              Yes, delete task
            </button>
          </div>
        )}
        <div className="modal-actions">
          {existing && canManage && (
            <button
              type="button"
              className="btn danger"
              onClick={() => setConfirm(!confirm)}
            >
              Delete task
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn" onClick={() => editTask(null)}>
            Cancel
          </button>
          <button className="btn primary">
            {existing ? "Save changes" : "Create task"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
