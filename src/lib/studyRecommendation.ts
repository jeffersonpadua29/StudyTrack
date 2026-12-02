import type { AppData } from "../types";
import { dateKey, displayDate } from "./dates";
import { suggestSessions } from "./studyPlan";

type Deadline = { id: string; title: string; subject: string; due: string };

export function quizStats(attempts: NonNullable<AppData["quizResults"]>) {
  const subjects = new Map<
    string,
    { label: string; correct: number; total: number; attempts: number }
  >();
  for (const quiz of attempts) {
    const key = quiz.subject.trim().toLowerCase();
    const stats = subjects.get(key) ?? {
      label: quiz.subject.trim(),
      correct: 0,
      total: 0,
      attempts: 0,
    };
    stats.correct += quiz.correct;
    stats.total += quiz.total;
    stats.attempts++;
    subjects.set(key, stats);
  }
  return subjects;
}

export function recommendStudy(
  now: Date,
  data: AppData,
  exams: Deadline[],
  deadlines: Deadline[],
) {
  const today = dateKey(now);
  const time = now.toTimeString().slice(0, 5);
  const futureSessions = data.sessions.filter(
    (session) =>
      session.date > today || (session.date === today && session.time >= time),
  );
  const review = [...quizStats(data.quizResults ?? [])]
    .filter(
      ([, stats]) => stats.attempts >= 2 && stats.correct / stats.total < 0.7,
    )
    .map(([key, stats]) => ({
      ...stats,
      exam: exams.find((exam) => exam.subject.trim().toLowerCase() === key),
      accuracy: stats.correct / stats.total,
    }))
    .sort(
      (a, b) =>
        (a.exam?.due ?? "9999").localeCompare(b.exam?.due ?? "9999") ||
        a.accuracy - b.accuracy,
    );
  const candidates = [
    ...review.map(({ label, exam, accuracy, attempts }) => ({
      subject: label,
      title: `Review ${label}`,
      due: exam?.due ?? "9999",
      taskId: exam?.id ?? "",
      review: true,
      reason: `${Math.floor(accuracy * 100)}% across ${attempts} quizzes.${exam ? ` Exam on ${displayDate(exam.due)}.` : ""}`,
    })),
    ...deadlines.map((task) => ({
      subject: task.subject,
      title: `Study for ${task.title}`,
      due: task.due,
      taskId: task.id,
      review: false,
      reason: `${task.subject} has a deadline on ${displayDate(task.due)}.`,
    })),
  ];
  for (const candidate of candidates) {
    if (
      futureSessions.some(
        (session) =>
          session.date <= candidate.due &&
          ((candidate.taskId && session.taskId === candidate.taskId) ||
            (candidate.review &&
              session.subject.trim().toLowerCase() ===
                candidate.subject.trim().toLowerCase())),
      )
    )
      continue;
    const [session] = suggestSessions(
      {
        now,
        deadline: candidate.due,
        goal: candidate.title,
        subject: candidate.subject,
        earliest: "16:00",
        taskId: candidate.taskId,
        minutes: 30,
        count: 1,
        dailyHours: data.settings.dailyHours,
      },
      data.sessions,
    );
    if (session) return { session, reason: candidate.reason };
  }
}

export function practiceQuizLink(subject: string) {
  return `/support?${new URLSearchParams({ tool: "tutor", practice: subject })}`;
}
