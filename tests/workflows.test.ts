import test from "node:test";
import assert from "node:assert/strict";
import { saveTask, saveSession, sessionError } from "../src/lib/operations.ts";
import { createSeed } from "../src/data/seed.ts";
import { dateKey, isOverdue, offsetDate } from "../src/lib/dates.ts";
import { loadDemo, saveDemo } from "../src/services/demoRepository.ts";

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
