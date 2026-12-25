import { test } from "node:test";
import assert from "node:assert/strict";
import { pickNextAction } from "./next-action";
import type { Task } from "./types";

let n = 0;
const task = (over: Partial<Task> = {}): Task => ({
  id: `t${n++}`,
  title: "Task",
  day: "2026-02-10",
  isPriority: false,
  start: null,
  end: null,
  done: false,
  sortOrder: n,
  weeklyGoalId: null,
  goalTitle: null,
  remindMinutes: null,
  ...over,
});

const at = (h: number, m = 0) => h * 60 + m;

test("empty and done states", () => {
  assert.equal(pickNextAction([], at(9)).kind, "empty");
  assert.equal(pickNextAction([task({ done: true })], at(9)).kind, "done");
});

test("a task inside its time box is current", () => {
  const a = task({ start: "09:00", end: "10:00" });
  const result = pickNextAction([task({ start: "11:00", end: "12:00" }), a], at(9, 30));
  assert.equal(result.kind, "current");
  assert.equal("task" in result && result.task.id, a.id);
});

test("a box starting within 30 minutes beats untimed work", () => {
  const soon = task({ start: "10:00", end: "11:00" });
  const result = pickNextAction([task({ isPriority: true }), soon], at(9, 40));
  assert.equal(result.kind, "upcoming");
  assert.equal("task" in result && result.task.id, soon.id);
});

test("a far-away box does not hide an untimed priority", () => {
  const priority = task({ isPriority: true });
  const result = pickNextAction([task({ start: "15:00", end: "16:00" }), task(), priority], at(9));
  assert.equal(result.kind, "next");
  assert.equal("task" in result && result.task.id, priority.id);
});

test("a missed time box stays on the list as late, not failed", () => {
  const missed = task({ start: "08:00", end: "09:00" });
  const result = pickNextAction([missed], at(12));
  assert.equal(result.kind, "next");
  assert.equal(result.kind === "next" && result.late, true);
});

test("with only a far-away box left, that box is the next action", () => {
  const later = task({ start: "18:00", end: "19:00" });
  const result = pickNextAction([later], at(9));
  assert.equal(result.kind, "upcoming");
});

test("before the clock is known it falls back to the first open task", () => {
  const first = task({ isPriority: true });
  const result = pickNextAction([first, task()], null);
  assert.equal(result.kind, "next");
});
