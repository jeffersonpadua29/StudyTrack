import { useState } from "react";
import { useSearchParams } from "react-router-dom";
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
  const { data, editTask } = useApp();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const [subject, setSubject] = useState("All subjects");
  const [sort, setSort] = useState("Deadline");
  const [view, setView] = useState("list");
  const status = params.get("status") || "All tasks";
  const filtered = data.tasks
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
        title="My tasks"
        description="Big goals start with small, manageable steps."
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
                  data.tasks.filter(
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
            aria-label="Filter by subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          >
            <option>All subjects</option>
            {[...new Set(data.tasks.map((t) => t.subject))].map((s) => (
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
              {filtered.map((t) => (
                <TaskRow key={t.id} task={t} />
              ))}
            </>
          ) : (
            filtered.map((t) => (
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
            ))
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
