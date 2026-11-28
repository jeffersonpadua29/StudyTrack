import { dateKey, parseDate } from "./dates";
import type { StudySession } from "../types";

export function suggestSessions(
  input: {
    now: Date;
    deadline: string;
    goal: string;
    subject: string;
    earliest: string;
    taskId: string;
    minutes: number;
    count: number;
    dailyHours: number;
  },
  existing: StudySession[],
): StudySession[] {
  const suggestions: StudySession[] = [];
  const today = dateKey(input.now);
  const day = parseDate(today);
  const [hour, minute] = input.earliest.split(":").map(Number);
  const earliest = hour * 60 + minute;
  for (
    let offset = 0;
    offset < 31 && suggestions.length < input.count;
    offset++, day.setDate(day.getDate() + 1)
  ) {
    const date = dateKey(day);
    if (date > input.deadline) break;
    const sessions = existing.filter((s) => s.date === date);
    const dailyMinutes = sessions.reduce((total, s) => total + s.hours * 60, 0);
    if (dailyMinutes + input.minutes > input.dailyHours * 60) continue;
    const currentMinutes = input.now.getHours() * 60 + input.now.getMinutes();
    const first =
      date === today
        ? Math.max(earliest, Math.ceil((currentMinutes + 1) / 15) * 15)
        : earliest;
    for (let start = first; start + input.minutes <= 22 * 60; start += 15) {
      const overlaps = sessions.some((s) => {
        const [hour, minute] = s.time.split(":").map(Number);
        const from = hour * 60 + minute;
        return from < start + input.minutes && from + s.hours * 60 > start;
      });
      if (overlaps) continue;
      const time = [Math.floor(start / 60), start % 60]
        .map((part) => String(part).padStart(2, "0"))
        .join(":");
      suggestions.push({
        id: crypto.randomUUID(),
        title: input.goal,
        subject: input.subject,
        date,
        time,
        hours: input.minutes / 60,
        taskId: input.taskId,
      });
      break;
    }
  }
  return suggestions;
}
