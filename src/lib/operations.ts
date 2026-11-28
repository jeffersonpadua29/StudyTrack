import type { Task, StudySession } from "../types";
import { dateKey } from "./dates";

/** A prefilled editor draft is not necessarily a persisted task. */
export function saveTask(tasks: Task[], draft: Task): Task[] {
  const task = {
    ...draft,
    title: draft.title.trim(),
    completedAt:
      draft.status === "Completed" ? draft.completedAt || dateKey() : undefined,
  };
  if (!task.title) throw new Error("Enter a task title.");
  return tasks.some((t) => t.id === task.id)
    ? tasks.map((t) => (t.id === task.id ? task : t))
    : [...tasks, task];
}

export function sessionError(
  sessions: StudySession[],
  draft: StudySession,
): string {
  if (!draft.title.trim()) return "Enter a session title.";
  const minutes = (time: string) =>
    Number(time.split(":")[0]) * 60 + Number(time.split(":")[1]);
  const start = minutes(draft.time);
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(draft.hours) ||
    draft.hours <= 0
  )
    return "Enter a valid time and duration.";
  if (start + draft.hours * 60 > 1440)
    return "The session must finish before midnight. Choose an earlier start or shorter duration.";
  if (
    sessions.some(
      (s) =>
        s.id !== draft.id &&
        s.date === draft.date &&
        start < minutes(s.time) + s.hours * 60 &&
        minutes(s.time) < start + draft.hours * 60,
    )
  )
    return "This overlaps another session. Choose a different time.";
  return "";
}

export function saveSession(
  sessions: StudySession[],
  draft: StudySession,
): StudySession[] {
  const error = sessionError(sessions, draft);
  if (error) throw new Error(error);
  return sessions.some((s) => s.id === draft.id)
    ? sessions.map((s) => (s.id === draft.id ? draft : s))
    : [...sessions, draft];
}
