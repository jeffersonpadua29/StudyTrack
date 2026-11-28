import type { ReactNode } from "react";
import { Check, Pencil } from "lucide-react";
import { Badge, Modal } from "./ui";
import { displayDate, isOverdue } from "../lib/dates";
import { useApp, useTaskActions } from "../state/AppContext";
import type { Task } from "../types";

export function TaskDetails({
  task,
  close,
  onStatus,
  edit,
  busy,
  children,
  plan,
  error,
}: {
  task: Pick<
    Task,
    "title" | "description" | "due" | "priority" | "status" | "subject" | "type"
  > & { hours?: number };
  close: () => void;
  onStatus: (status: Task["status"]) => void;
  edit?: () => void;
  busy?: boolean;
  children?: ReactNode;
  plan?: ReactNode;
  error?: string;
}) {
  const completed = task.status === "Completed";
  return (
    <Modal title="Task details" onClose={close}>
      <div className="form task-detail">
        <div className="task-detail-heading">
          <h3>{task.title}</h3>
          <Badge tone={completed ? "teal" : "indigo"}>{task.status}</Badge>
        </div>
        <dl className="task-detail-meta">
          <div>
            <dt>Subject</dt>
            <dd>{task.subject}</dd>
          </div>
          <div>
            <dt>Deadline</dt>
            <dd>
              {task.due ? (
                <time dateTime={task.due}>{displayDate(task.due)}</time>
              ) : (
                "No deadline"
              )}
              {task.due && isOverdue(task) ? " · Overdue" : ""}
            </dd>
          </div>
          <div>
            <dt>Priority</dt>
            <dd>{task.priority}</dd>
          </div>
          <div>
            <dt>Type</dt>
            <dd>{task.type}</dd>
          </div>
          {task.hours !== undefined && (
            <div>
              <dt>Estimated time</dt>
              <dd>{task.hours} h</dd>
            </div>
          )}
        </dl>
        <section>
          <h3>Description</h3>
          <p className="student-output">
            {task.description.trim() || "No description."}
          </p>
        </section>
        {children}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="task-detail-actions">
          <button
            className="btn primary"
            disabled={busy}
            onClick={() => onStatus(completed ? "Pending" : "Completed")}
          >
            <Check size={16} aria-hidden="true" />{" "}
            {completed ? "Reopen task" : "Mark complete"}
          </button>
          {task.status === "Pending" && (
            <button
              className="btn"
              disabled={busy}
              onClick={() => onStatus("In Progress")}
            >
              Start task
            </button>
          )}
          {task.status === "In Progress" && (
            <button
              className="btn"
              disabled={busy}
              onClick={() => onStatus("Pending")}
            >
              Mark pending
            </button>
          )}
          {edit && (
            <button className="btn" disabled={busy} onClick={edit}>
              <Pencil size={15} aria-hidden="true" /> Edit task
            </button>
          )}
          {plan}
        </div>
      </div>
    </Modal>
  );
}

export function PersonalTaskDetails() {
  const { data, taskDetailsId, viewTask, editTask, update } = useApp();
  const { setStatus } = useTaskActions();
  const task = data.tasks.find((item) => item.id === taskDetailsId);
  if (!task) return null;
  const canEdit =
    !task.classId ||
    data.classes.find((item) => item.id === task.classId)?.role !== "Member";
  return (
    <TaskDetails
      task={task}
      close={() => viewTask(null)}
      onStatus={(status) => setStatus(task.id, status)}
      edit={
        canEdit
          ? () => {
              viewTask(null);
              editTask(task);
            }
          : undefined
      }
    >
      {task.subtasks.length > 0 && (
        <section className="task-detail-checklist">
          <h3>Checklist</h3>
          {task.subtasks.map((item) => (
            <label key={item.id}>
              <input
                type="checkbox"
                checked={item.done}
                onChange={(event) => {
                  const done = event.currentTarget.checked;
                  update((previous) => ({
                    ...previous,
                    tasks: previous.tasks.map((current) =>
                      current.id === task.id
                        ? {
                            ...current,
                            subtasks: current.subtasks.map((subtask) =>
                              subtask.id === item.id
                                ? { ...subtask, done }
                                : subtask,
                            ),
                          }
                        : current,
                    ),
                  }));
                }}
              />
              <span>{item.title}</span>
            </label>
          ))}
        </section>
      )}
    </TaskDetails>
  );
}
