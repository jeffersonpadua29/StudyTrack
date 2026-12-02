import { acceptsPassword } from "../src/lib/password.ts";
import {
  makeRecallQuiz,
  retryMissedQuestions,
} from "../src/services/lesson.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { saveTask, saveSession, sessionError } from "../src/lib/operations.ts";
import { createSeed } from "../src/data/seed.ts";
import { dateKey, isOverdue, offsetDate } from "../src/lib/dates.ts";
import { loadDemo, saveDemo } from "../src/services/demoRepository.ts";
import { suggestSessions } from "../src/lib/studyPlan.ts";
import { recommendStudy } from "../src/lib/studyRecommendation.ts";
import { selectNoteHighlights } from "../src/lib/noteHighlights.ts";

test("quiz retries keep only missed questions and preserve the correct answer after shuffling", () => {
  const questions = [
    {
      question: "First",
      options: ["A", "B", "C"],
      correct: 0,
      explanation: "First explanation",
    },
    {
      question: "Second",
      options: ["D", "E", "F"],
      correct: 1,
      explanation: "Second explanation",
    },
  ];
  const retry = retryMissedQuestions(questions, { 0: 0, 1: 2 });
  assert.equal(retry.length, 1);
  assert.equal(retry[0].question, "Second");
  assert.equal(retry[0].explanation, "Second explanation");
  assert.equal(retry[0].options[retry[0].correct], "E");
  assert.notEqual(retry[0].correct, questions[1].correct);
  assert.deepEqual([...retry[0].options].sort(), questions[1].options);
  assert.deepEqual(retryMissedQuestions(retry, { 0: retry[0].correct }), []);
});

test("study recommendations prioritize weak exam topics and skip booked review", () => {
  const data = createSeed();
  const now = new Date(2026, 11, 3, 15);
  const exam = {
    id: "exam",
    title: "Final exam",
    subject: "Biology",
    due: "2026-12-04",
  };
  const reading = {
    id: "reading",
    title: "Reading",
    subject: "English",
    due: "2026-12-03",
  };
  data.sessions = [
    {
      id: "existing",
      title: "Math",
      subject: "Math",
      date: "2026-12-03",
      time: "16:00",
      hours: 0.5,
      taskId: "",
    },
  ];
  data.settings.dailyHours = 2;
  data.quizResults = ["Biology", " biology "].map((subject, index) => ({
    id: String(index),
    subject,
    correct: 3,
    total: 5,
    date: "2026-12-02",
  }));
  const recommendation = recommendStudy(now, data, [exam], [reading, exam]);
  assert.ok(recommendation);
  assert.equal(recommendation.session.title, "Review Biology");
  assert.equal(recommendation.session.time, "16:30");
  assert.equal(recommendation.session.taskId, exam.id);
  assert.match(recommendation.reason, /60% across 2 quizzes/);
  data.sessions.push(recommendation.session);
  assert.equal(
    recommendStudy(now, data, [exam], [reading, exam])?.session.taskId,
    reading.id,
  );
});

test("on-device note highlights use the source text and remove duplicate lines", () => {
  const lines = [
    "Leisure is discretionary time available after obligations.",
    "Recreation is an activity that people choose during leisure.",
    "Leisure activities can take place indoors or outdoors.",
  ];
  assert.deepEqual(
    selectNoteHighlights(`• ${lines[0]}\n\n${lines[1]}\n${lines.join("\n")}`),
    lines,
  );
  assert.deepEqual(selectNoteHighlights(""), []);
});

test("prefilled shared requirements are inserted, edits do not duplicate them", () => {
  const data = createSeed();
  const draft = {
    ...data.tasks[0],
    id: "new-shared",
    title: "  New requirement  ",
  };
  const added = saveTask(data.tasks, draft);
  assert.equal(added.length, data.tasks.length + 1);
  assert.equal(added.at(-1)?.title, "New requirement");
  const edited = saveTask(added, { ...draft, title: "Revised requirement" });
  assert.equal(edited.length, added.length);
  assert.equal(edited.at(-1)?.title, "Revised requirement");
  assert.equal(data.tasks.length, 14);
});
test("completion dates and reopening produce consistent progress", () => {
  const task = createSeed().tasks[0];
  const completed = saveTask([task], { ...task, status: "Completed" })[0];
  assert.equal(completed.completedAt, dateKey());
  assert.equal(isOverdue(completed), false);
  const reopened = saveTask([completed], {
    ...completed,
    status: "Pending",
    due: offsetDate(-1),
  })[0];
  assert.equal(reopened.completedAt, undefined);
  assert.equal(isOverdue(reopened), true);
});
test("new sessions from day buttons are inserted and later edited", () => {
  const sessions = createSeed().sessions;
  const draft = {
    id: "new-session",
    title: "Review notes",
    date: offsetDate(6),
    time: "10:00",
    hours: 1,
    taskId: "",
    subject: "Personal study",
  };
  const added = saveSession(sessions, draft);
  assert.equal(added.length, sessions.length + 1);
  const edited = saveSession(added, { ...draft, time: "11:00" });
  assert.equal(edited.length, added.length);
  assert.equal(edited.at(-1)?.time, "11:00");
});
test("planner rejects overlapping sessions but permits adjacent sessions and edits", () => {
  const s = createSeed().sessions[0];
  assert.match(
    sessionError([s], { ...s, id: "other", time: "09:30" }),
    /overlaps/,
  );
  assert.equal(sessionError([s], { ...s, id: "other", time: "10:30" }), "");
  assert.equal(sessionError([s], s), "");
  assert.match(sessionError([], { ...s, time: "23:30", hours: 1 }), /midnight/);
  assert.match(sessionError([], { ...s, title: "   " }), /title/);
});
test("study plans skip past slots, respect capacity and stop at the task deadline", () => {
  const settings = {
    now: new Date(2026, 10, 28, 17, 1),
    deadline: "2026-11-30",
    earliest: "16:00",
    goal: "Review derivatives",
    subject: "Calculus",
    taskId: "exam",
    minutes: 30,
    count: 4,
    dailyHours: 1,
  };
  const existing = [
    {
      id: "1",
      title: "Earlier session",
      date: "2026-11-28",
      time: "17:00",
      hours: 0.5,
      subject: "Math",
      taskId: "",
    },
    {
      id: "2",
      title: "Full day",
      date: "2026-11-29",
      time: "10:00",
      hours: 1,
      subject: "Math",
      taskId: "",
    },
  ];
  const plan = suggestSessions(settings, existing);
  assert.deepEqual(
    plan.map(({ date, time, taskId }) => [date, time, taskId]),
    [
      ["2026-11-28", "17:30", "exam"],
      ["2026-11-30", "16:00", "exam"],
    ],
  );
  for (const session of plan) assert.equal(sessionError(existing, session), "");
});
test("browser repository round trips edits and handles corrupted or unavailable storage", () => {
  const memory = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => memory.get(k) || null,
      setItem: (k: string, v: string) => memory.set(k, v),
    },
  });
  const data = createSeed();
  data.profile.name = "Test student";
  assert.equal(saveDemo(data), true);
  assert.equal(loadDemo().data.profile.name, "Test student");
  memory.set("studytrack.demo.v1", "bad json");
  assert.match(loadDemo().error, /could not be loaded/);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
    },
  });
  assert.equal(saveDemo(data), false);
  assert.match(loadDemo().error, /could not be loaded/);
});

test("offline practice quizzes use answers from the supplied study material", () => {
  const material = [
    "Photosynthesis converts light to stored energy.",
    "Chlorophyll is a pigment that absorbs light.",
    "Glucose stores chemical energy for the plant.",
  ];
  const questions = makeRecallQuiz(material);
  assert.equal(questions.length, 3);
  for (const [index, question] of questions.entries()) {
    assert.match(question.question, /_____/);
    assert.equal(question.explanation, material[index]);
    assert.ok(
      material[index]
        .toLowerCase()
        .includes(question.options[question.correct]),
    );
    assert.equal(new Set(question.options).size, question.options.length);
  }
  assert.deepEqual(makeRecallQuiz(["Too short."]), []);
});

test("registration passwords require length, uppercase, lowercase, a number, and a symbol", () => {
  assert.equal(acceptsPassword("Lavender!2026"), true);
  for (const weak of [
    "Study!1",
    "lavender!2026",
    "LAVENDER!2026",
    "Lavender!!!!",
    "Lavender2026",
    "Lavender 2026",
  ]) {
    assert.equal(acceptsPassword(weak), false, weak);
  }
});
