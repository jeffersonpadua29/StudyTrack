import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { AppProvider } from "../src/state/AppContext.tsx";
import App from "../src/App.tsx";
import { TaskDetails } from "../src/components/TaskDetails.tsx";

Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: { getItem: () => null, setItem: () => {} },
});

const routes = [
  ["/", "Upcoming deadlines"],
  ["/tasks", "See your personal tasks and class requirements together."],
  ["/planner", "Schedule study sessions and track your available time."],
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
