import { useEffect, useRef, type ReactNode } from "react";
import {
  X,
  Search,
  BookOpen,
  Plus,
  Check,
  Circle,
  ArrowUpRight,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useApp, useTaskActions } from "../state/AppContext";
import type { Task } from "../types";
import { dueLabel, isOverdue } from "../lib/dates";
export function Icon({
  icon: IconComponent,
  ...props
}: {
  icon: typeof X;
  size?: number;
  className?: string;
}) {
  return (
    <IconComponent size={18} strokeWidth={1.8} aria-hidden="true" {...props} />
  );
}
export function PageHeading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="heading-actions">{children}</div>
    </div>
  );
}
export function Empty({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <BookOpen size={28} aria-hidden="true" />
      <h3>{title}</h3>
      <p>{description}</p>
      {children}
    </div>
  );
}
export function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement;
    ref.current?.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = old;
      prev?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? "wide" : ""}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
      }}
      aria-labelledby="dialog-title"
    >
      <div className="modal-head">
        <h2 id="dialog-title">{title}</h2>
        <button
          className="icon-btn"
          onClick={onClose}
          aria-label="Close dialog"
        >
          <Icon icon={X} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function SearchInput({
  value,
  onChange,
  placeholder = "Search...",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="search-input">
      <Icon icon={Search} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function Avatar({
  name,
  image,
  size = "",
}: {
  name: string;
  image?: string;
  size?: string;
}) {
  return image ? (
    <img className={`avatar ${size}`} src={image} alt={name} />
  ) : (
    <span className={`avatar ${size}`} aria-label={name}>
      {name
        .split(" ")
        .map((x) => x[0])
        .slice(0, 2)
        .join("")}
    </span>
  );
}
export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
export function Subject({ name }: { name: string }) {
  const { data } = useApp();
  const cls = data.classes.find((c) => c.name === name);
  return (
    <span className={`subject ${cls?.color || "indigo"}`}>
      <span />
      {name}
    </span>
  );
}
export function SectionHeading({
  title,
  to,
  action = "View all",
  children,
}: {
  title: string;
  to?: string;
  action?: string;
  children?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <h2>{title}</h2>
      {to ? (
        <Link className="text-link" to={to}>
          {action}
          <Icon icon={ArrowUpRight} size={15} />
        </Link>
      ) : (
        children
      )}
    </div>
  );
}
export function TaskRow({
  task,
  compact = false,
  showPriority = !compact,
}: {
  task: Task;
  compact?: boolean;
  showPriority?: boolean;
}) {
  const { viewTask } = useApp();
  const { toggle } = useTaskActions();
  const overdue = isOverdue(task);
  return (
    <div
      className={`task-row ${task.status === "Completed" ? "completed" : ""}`}
    >
      <button
        className={`task-check ${task.status === "Completed" ? "checked" : ""}`}
        aria-label={`${task.status === "Completed" ? "Reopen" : "Complete"} ${task.title}`}
        aria-pressed={task.status === "Completed"}
        onClick={() => toggle(task)}
      >
        {task.status === "Completed" ? (
          <Check size={14} aria-hidden="true" />
        ) : task.status === "In Progress" ? (
          <Circle size={10} />
        ) : null}
      </button>
      <button className="task-info" onClick={() => viewTask(task.id)}>
        <strong>{task.title}</strong>
        <Subject name={task.subject} />
      </button>
      {showPriority && (
        <Badge
          tone={
            task.priority === "High"
              ? "rose"
              : task.priority === "Medium"
                ? "amber"
                : "neutral"
          }
        >
          {task.priority}
        </Badge>
      )}
      <span className={`task-due ${overdue ? "danger-text" : ""}`}>
        {overdue ? "Overdue" : dueLabel(task.due)}
      </span>
      {!compact && <span className="task-hours">{task.hours}h</span>}
    </div>
  );
}
export function AddTaskButton() {
  const { editTask } = useApp();
  return (
    <button className="btn primary" onClick={() => editTask("new")}>
      <Icon icon={Plus} />
      Add task
    </button>
  );
}
