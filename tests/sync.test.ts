import assert from "node:assert/strict";
import test from "node:test";
import { createSeed } from "../src/data/seed.ts";
import { mergeWorkspace } from "../src/lib/mergeWorkspace.ts";

test("sync combines independent changes from a phone and computer", () => {
  const base = createSeed();
  const phone = structuredClone(base);
  const computer = structuredClone(base);
  phone.tasks[0].title = "Updated on phone";
  computer.tasks[0].status = "Completed";
  computer.tasks.push({ ...base.tasks[0], id: "computer-task" });
  phone.tasks.push({ ...base.tasks[0], id: "phone-task" });
  phone.profile.course = "Information Technology";
  computer.profile.university = "New school";

  const merged = mergeWorkspace(base, phone, computer);
  assert.equal(merged.tasks[0].title, "Updated on phone");
  assert.equal(merged.tasks[0].status, "Completed");
  assert.ok(merged.tasks.some((task) => task.id === "computer-task"));
  assert.ok(merged.tasks.some((task) => task.id === "phone-task"));
  assert.equal(merged.profile.course, "Information Technology");
  assert.equal(merged.profile.university, "New school");
});

test("sync does not restore a deleted task when another device edits it", () => {
  const base = createSeed();
  const phone = structuredClone(base);
  const computer = structuredClone(base);
  phone.tasks[0].title = "Changed while offline";
  const removed = computer.tasks.shift()!;
  assert.ok(
    !mergeWorkspace(base, phone, computer).tasks.some(
      (task) => task.id === removed.id,
    ),
  );
  assert.ok(
    !mergeWorkspace(base, computer, phone).tasks.some(
      (task) => task.id === removed.id,
    ),
  );
});
