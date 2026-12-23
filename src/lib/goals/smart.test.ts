import { test } from "node:test";
import assert from "node:assert/strict";
import { checkSmart, isSpecificTitle, type SmartContext } from "./smart";
import type { GoalFields } from "./types";

const today = "2026-03-10";

const goal = (over: Partial<GoalFields> = {}): GoalFields => ({
  level: "monthly",
  parentId: null,
  title: "Finish 3 chapters of the OS textbook",
  metricUnit: "chapters",
  targetValue: 3,
  startValue: 0,
  deadline: "2026-03-31",
  why: "I want to pass the exam",
  effortHoursPerWeek: 4,
  important: true,
  urgentOverride: null,
  ...over,
});

const ctx = (over: Partial<SmartContext> = {}): SmartContext => ({
  today,
  parent: null,
  otherEffortHours: 0,
  activeMonthly: 0,
  usualPacePerWeek: null,
  deadlineIsNew: true,
  ...over,
});

test("a clear goal passes every letter", () => {
  const r = checkSmart(goal(), ctx());
  assert.equal(r.ok, true);
  assert.deepEqual([r.s.state, r.m.state, r.a.state, r.r.state, r.t.state], ["pass", "pass", "pass", "pass", "pass"]);
});

test("vague titles are not specific", () => {
  for (const title of ["Get better", "be productive", "Study more", "Improve my life", "Get fit", "Do better", "Success"]) {
    assert.equal(isSpecificTitle(title), false, title);
    assert.equal(checkSmart(goal({ title }), ctx()).s.state, "fail", title);
  }
  for (const title of ["Read 2 chapters of the OS textbook", "Run 5 km three times", "Improve my grades", "Write the project report"]) {
    assert.equal(isSpecificTitle(title), true, title);
  }
});

test("a missing unit or target fails the measurable check", () => {
  assert.equal(checkSmart(goal({ metricUnit: "  " }), ctx()).m.state, "fail");
  assert.equal(checkSmart(goal({ targetValue: 0 }), ctx()).m.state, "fail");
  assert.equal(checkSmart(goal({ targetValue: 5, startValue: 5 }), ctx()).m.state, "fail");
  // A goal that goes down is fine.
  assert.equal(checkSmart(goal({ startValue: 80, targetValue: 75 }), ctx()).m.state, "pass");
});

test("the deadline must be today or later, and fit the level", () => {
  assert.equal(checkSmart(goal({ deadline: "2026-03-09" }), ctx()).t.state, "fail");
  assert.equal(checkSmart(goal({ deadline: "2026-03-10" }), ctx()).t.state, "pass");
  assert.equal(checkSmart(goal({ deadline: "2026-04-11" }), ctx()).t.state, "fail"); // 32 days
  assert.equal(checkSmart(goal({ deadline: "2026-04-10" }), ctx()).t.state, "pass"); // 31 days
  const weekly = goal({ level: "weekly", parentId: "p", deadline: "2026-03-14" });
  assert.equal(checkSmart(weekly, ctx({ parent: { deadline: "2026-03-31" } })).t.state, "pass");
  assert.equal(checkSmart({ ...weekly, deadline: "2026-03-18" }, ctx({ parent: { deadline: "2026-03-31" } })).t.state, "fail"); // over 7 days
});

test("a weekly goal cannot end after its monthly goal", () => {
  const weekly = goal({ level: "weekly", parentId: "p", deadline: "2026-03-16" });
  assert.equal(checkSmart(weekly, ctx({ parent: { deadline: "2026-03-14" } })).t.state, "fail");
  assert.equal(checkSmart(weekly, ctx({ parent: { deadline: "2026-03-16" } })).t.state, "pass");
});

test("editing without changing the deadline does not re-check it against today", () => {
  const old = goal({ deadline: "2026-02-01" });
  assert.equal(checkSmart(old, ctx({ deadlineIsNew: false })).t.state, "pass");
});

test("a 4th active monthly goal is blocked", () => {
  const r = checkSmart(goal(), ctx({ activeMonthly: 3 }));
  assert.equal(r.a.state, "fail");
  assert.equal(r.ok, false);
  assert.equal(checkSmart(goal(), ctx({ activeMonthly: 2 })).ok, true);
  // The limit is for monthly goals only.
  assert.equal(checkSmart(goal({ level: "weekly", parentId: "p", deadline: "2026-03-14" }), ctx({ activeMonthly: 3, parent: { deadline: "2026-03-31" } })).a.state, "pass");
});

test("too many hours a week only warns", () => {
  const r = checkSmart(goal({ effortHoursPerWeek: 10 }), ctx({ otherEffortHours: 15 }));
  assert.equal(r.a.state, "warn");
  assert.equal(r.ok, true);
  assert.equal(r.warnings.length, 1);
});

test("needing far more than your usual pace warns", () => {
  // 30 chapters in 3 weeks is about 10 a week.
  const big = goal({ targetValue: 30, deadline: "2026-03-31" });
  assert.equal(checkSmart(big, ctx({ usualPacePerWeek: 2 })).a.state, "warn");
  assert.equal(checkSmart(big, ctx({ usualPacePerWeek: 9 })).a.state, "pass");
  assert.equal(checkSmart(big, ctx({ usualPacePerWeek: null })).a.state, "pass");
});

test("relevance only warns: a monthly goal without a reason, a weekly goal without a parent", () => {
  const noWhy = checkSmart(goal({ why: "  " }), ctx());
  assert.equal(noWhy.r.state, "warn");
  assert.equal(noWhy.ok, true);
  assert.equal(checkSmart(goal({ level: "weekly", parentId: null, deadline: "2026-03-14" }), ctx()).r.state, "warn");
});
