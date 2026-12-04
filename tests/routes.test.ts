import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { AppProvider } from "../src/state/AppContext.tsx";
import App from "../src/App.tsx";
import { TaskDetails } from "../src/components/TaskDetails.tsx";
import { createSeed } from "../src/data/seed";
import { dateKey } from "../src/lib/dates";
import StudentBudget from "../src/components/StudentBudget";

Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: { getItem: () => null, setItem: () => {} },
});

const routes = [
  ["/", "Upcoming deadlines"],
  ["/", "Student budget"],
  ["/tasks", "See your personal tasks and class requirements together."],
  ["/planner", "Schedule study sessions and track your available time."],
  ["/budget", "Spending by category"],
  ["/support", "Try a photosynthesis example"],
  ["/support?tool=plan", "Build a study plan"],
  ["/support?tool=resources", "Bagong Pilipinas Merit Scholarship"],
  ["/support?tool=wellbeing", "Well-being check-in"],
  ["/classes", "A shared space"],
  ["/classes/web", "Your progress"],
  ["/classes/web/shared-tasks", "Add requirement"],
  ["/classes/web/progress", "Member progress"],
  ["/classes/web/notes", "CSS Grid, finally explained"],
  ["/classes/web/announcements", "Publish announcement"],
  ["/classes/web/members", "Role for Jamie Lee"],
  ["/classes/web/leaderboard", "Class leaderboard"],
  ["/notes", "Your private notes and saved tutor results"],
  ["/notifications", "Mark all as read"],
  ["/profile", "Save profile"],
  ["/settings", "Daily study capacity"],
  ["/login", "Sign in to demo"],
  ["/register", "Create demo profile"],
  ["/forgot-password", "Preview recovery"],
  ["/setup", "Save and continue"],
];

function render(path: string) {
  return renderToString(
    createElement(
      MemoryRouter,
      { initialEntries: [path] },
      createElement(AppProvider, null, createElement(App)),
    ),
  );
}
test("all required routes render their intended screen", () => {
  for (const [path, content] of routes)
    assert.ok(render(path).includes(content), `Missing screen at ${path}`);
});
test("the student budget totals the selected month in Philippine pesos", () => {
  const data = createSeed();
  const date = dateKey();
  data.budgetLimits = { [date.slice(0, 7)]: 15000 };
  data.budgetEntries = [
    {
      id: "income",
      kind: "income",
      label: "Allowance",
      date,
      amountInCentavos: 50000,
    },
    {
      id: "expense",
      kind: "expense",
      label: "Lunch",
      date,
      amountInCentavos: 12525,
    },
    {
      id: "old",
      kind: "expense",
      label: "Previous semester",
      date: "2000-01-01",
      amountInCentavos: 1000,
    },
  ];
  const html = renderToString(
    createElement(
      AppProvider,
      { online: { data, userId: "student", revision: "r1" } },
      createElement(StudentBudget),
    ),
  );
  assert.match(html, /₱500\.00/);
  assert.match(html, /₱125\.25/);
  assert.match(html, /₱374\.75/);
  assert.match(html, /₱24\.75 left to spend/);
  assert.doesNotMatch(html, /Previous semester/);
});
test("task details show progress actions and plain information without opening the editor", () => {
  const task = {
    title: "Final project",
    description: "Submit the final build.",
    subject: "Web development",
    status: "In Progress",
    priority: "High",
    due: "2026-11-28",
    type: "Project",
  } as const;
  const html = renderToString(
    createElement(TaskDetails, { task, close: () => {}, onStatus: () => {} }),
  );
  assert.match(html, /Submit the final build/);
  assert.match(html, /Mark complete/);
  assert.doesNotMatch(html, /<input|<textarea|<select|Edit task/);
});
test("member pages hide owner and moderator controls", () => {
  assert.ok(!render("/classes/db/shared-tasks").includes("Add requirement"));
  assert.ok(
    !render("/classes/db/announcements").includes("Publish announcement"),
  );
  assert.ok(!render("/classes/db/members").includes("Role for Jamie Lee"));
  assert.ok(
    render("/classes/design/announcements").includes("Publish announcement"),
  );
  assert.ok(!render("/classes/design/members").includes("Role for Jamie Lee"));
});
