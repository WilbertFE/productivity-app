import { test } from "node:test";
import assert from "node:assert/strict";
import { toView } from "./view";
import type { Goal } from "./types";

const goal: Goal = {
  id: "g1",
  level: "monthly",
  parentId: null,
  title: "Read the OS textbook",
  metricUnit: "chapters",
  targetValue: 10,
  startValue: 0,
  deadline: "2026-03-13",
  why: null,
  effortHoursPerWeek: null,
  important: true,
  urgentOverride: null,
  status: "active",
  createdDay: "2026-03-01",
  achievedAt: null,
  sortOrder: 0,
  current: 4,
};

test("a view carries the quadrant, urgency and calm progress wording", () => {
  const v = toView(goal, "2026-03-10");
  assert.equal(v.quadrant, "do");
  assert.equal(v.urgent, true);
  assert.equal(v.urgencyNote, "Urgent: due in 3 days");
  assert.equal(v.progress.percent, 40);
  assert.match(v.paceNote, /./);
  assert.doesNotMatch(v.paceNote, /fail|overdue|late/i);
});

test("the same goal is not urgent three weeks before its deadline", () => {
  const v = toView(goal, "2026-02-20");
  assert.equal(v.quadrant, "schedule");
});
