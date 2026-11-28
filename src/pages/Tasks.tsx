import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useSharedWork } from "../state/useSharedWork";
import type { Task } from "../types";
import { LayoutGrid, List, SlidersHorizontal } from "lucide-react";
import { useApp } from "../state/AppContext";
import {
  AddTaskButton,
  Badge,
  Empty,
  Icon,
  PageHeading,
  SearchInput,
  Subject,
  TaskRow,
} from "../components/ui";
import { isOverdue, dueLabel } from "../lib/dates";
export default function Tasks() {
  const { data, editTask, online } = useApp();
  const shared = useSharedWork(online);
  const work: (Task & { shared?: boolean })[] = [
    ...data.tasks,
    ...shared.map((item) => ({
      ...item,
      subject: item.className,
      priority: item.priority ?? "Medium",
      type: item.kind,
      hours: 0,
      subtasks: [],
      shared: true,
    })),
  ];
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const [subject, setSubject] = useState("All subjects");
  const [sort, setSort] = useState("Deadline");
  const [view, setView] = useState("list");
  const [space, setSpace] = useState("all");
  const status = params.get("status") || "All tasks";
  const scoped = work.filter(
    (item) =>
      space === "all" ||
      (space === "personal" ? !item.classId : space === item.classId),
  );
  const filtered = scoped
    .filter(
      (t) =>
        (!q ||
          `${t.title} ${t.description} ${t.subject}`
            .toLowerCase()
            .includes(q.toLowerCase())) &&
        (subject === "All subjects" || t.subject === subject) &&
        (status === "All tasks" ||
          (status === "Overdue" ? isOverdue(t) : t.status === status)),
    )
    .sort((a, b) =>
      sort === "Title"
        ? a.title.localeCompare(b.title)
        : sort === "Priority"
          ? ["High", "Medium", "Low"].indexOf(a.priority) -
            ["High", "Medium", "Low"].indexOf(b.priority)
          : a.due.localeCompare(b.due),
    );
  return (
    <>
      <PageHeading
        title="My Work"
        description="Big goals start with small steps. See your personal tasks and class requirements together."
      >
        <AddTaskButton />
      </PageHeading>
      <div className="tabs" role="tablist" aria-label="Task status">
        {["All tasks", "Pending", "In Progress", "Completed", "Overdue"].map(
          (s) => (
            <button
              role="tab"
              aria-selected={status === s}
              key={s}
              className={status === s ? "selected" : ""}
              onClick={() =>
                setParams((p) => {
                  p.set("status", s);
                  return p;
                })
              }
            >
              {s}
              <span>
                {
                  scoped.filter(
                    (t) =>
                      s === "All tasks" ||
                      (s === "Overdue" ? isOverdue(t) : t.status === s),
                  ).length
                }
              </span>
            </button>
          ),
        )}
      </div>
      <div className="toolbar">
        <SearchInput
          value={q}
          onChange={(v) => {
            setParams(
              (p) => {
                if (v) p.set("q", v);
                else p.delete("q");
                return p;
              },
              { replace: true },
            );
          }}
          placeholder="Search tasks..."
        />
        <div className="toolbar-right">
          <select
            aria-label="Filter by class or personal work"
            value={space}
            onChange={(e) => setSpace(e.target.value)}
          >
            <option value="all">All workspaces</option>
            <option value="personal">Personal tasks</option>
            {[
              ...new Map(
                work.flatMap((item) =>
                  item.classId ? [[item.classId, item.subject] as const] : [],
                ),
              ),
            ].map(([id, label]) => (
              <option value={id} key={id}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          >
            <option>All subjects</option>
            {[...new Set(work.map((t) => t.subject))].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <label className="sort-select">
            <Icon icon={SlidersHorizontal} size={15} />
            <select
              aria-label="Sort tasks"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option>Deadline</option>
              <option>Priority</option>
              <option>Title</option>
            </select>
          </label>
          <div className="segmented">
            <button
              aria-label="List view"
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
              className={view === "list" ? "selected" : ""}
            >
              <Icon icon={List} />
            </button>
            <button
              aria-label="Card view"
              aria-pressed={view === "cards"}
              onClick={() => setView("cards")}
              className={view === "cards" ? "selected" : ""}
            >
              <Icon icon={LayoutGrid} />
            </button>
          </div>
        </div>
      </div>
      {filtered.length ? (
        <div className={view === "list" ? "panel task-list" : "task-cards"}>
          {view === "list" ? (
            <>
              <div className="task-list-head">
                <span>Task / subject</span>
                <span>Priority</span>
                <span>Due date</span>
                <span>Estimate</span>
              </div>
              {filtered.map((t) =>
                t.shared ? (
                  <SharedTaskLink key={t.id} task={t} />
                ) : (
                  <TaskRow key={t.id} task={t} />
                ),
              )}
            </>
          ) : (
            filtered.map((t) =>
              t.shared ? (
                <SharedTaskLink key={t.id} task={t} card />
              ) : (
                <button
                  className="task-card"
                  key={t.id}
                  onClick={() => editTask(t)}
                >
                  <div>
                    <Badge tone={t.priority === "High" ? "rose" : "neutral"}>
                      {t.priority} priority
                    </Badge>
                    <Badge
                      tone={
                        t.status === "Completed"
                          ? "teal"
                          : isOverdue(t)
                            ? "rose"
                            : "indigo"
                      }
                    >
                      {isOverdue(t) ? "Overdue" : t.status}
                    </Badge>
                  </div>
                  <h3>{t.title}</h3>
                  <Subject name={t.subject} />
                  <p>{t.description}</p>
                  <footer>
                    <span>{dueLabel(t.due)}</span>
                    <span>{t.hours}h estimated</span>
                  </footer>
                </button>
              ),
            )
          )}
        </div>
      ) : (
        <Empty
          title="No tasks here"
          description="Try a different filter or add something you’d like to work on."
        >
          <AddTaskButton />
        </Empty>
      )}
      <p className="results-count">
        {filtered.length} {filtered.length === 1 ? "task" : "tasks"} shown
      </p>
    </>
  );
}

function SharedTaskLink({
  task,
  card = false,
}: {
  task: Task;
  card?: boolean;
}) {
  return (
    <Link
      className={card ? "task-card shared-work-card" : "shared-work-row"}
      to={`/classes/${task.classId}/shared-tasks#requirement-${task.id}`}
    >
      <span>
        <strong>{task.title}</strong>
        <small>{task.subject} · Shared task</small>
      </span>
      <Badge tone={isOverdue(task) ? "rose" : "indigo"}>
        {isOverdue(task) ? "Overdue" : task.status}
      </Badge>
      <span>{dueLabel(task.due)}</span>
    </Link>
  );
}
