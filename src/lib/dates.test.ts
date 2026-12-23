import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  dayBounds,
  diffDays,
  isValidDay,
  isValidTimeZone,
  minutesIntoDay,
  timeOfDay,
  todayFor,
  weekDays,
  weekStart,
  zonedTimeToUtc,
} from "./dates";

test("todayFor follows the time zone, not UTC", () => {
  const instant = new Date("2026-01-01T23:30:00Z");
  assert.equal(todayFor("UTC", instant), "2026-01-01");
  assert.equal(todayFor("Asia/Jakarta", instant), "2026-01-02");
  assert.equal(todayFor("America/Los_Angeles", instant), "2026-01-01");
});

test("addDays and diffDays cross month and year boundaries", () => {
  assert.equal(addDays("2026-01-31", 1), "2026-02-01");
  assert.equal(addDays("2026-01-01", -1), "2025-12-31");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(diffDays("2026-02-25", "2026-03-02"), 5);
});

test("weeks start on Monday", () => {
  // 2026-02-22 is a Sunday
  assert.equal(weekStart("2026-02-22"), "2026-02-16");
  assert.equal(weekStart("2026-02-16"), "2026-02-16");
  assert.deepEqual(weekDays("2026-02-18"), [
    "2026-02-16",
    "2026-02-17",
    "2026-02-18",
    "2026-02-19",
    "2026-02-20",
    "2026-02-21",
    "2026-02-22",
  ]);
});

test("zonedTimeToUtc converts wall clock time", () => {
  assert.equal(zonedTimeToUtc("2026-02-10", "08:00", "Asia/Jakarta").toISOString(), "2026-02-10T01:00:00.000Z");
  // New York: UTC-5 in winter, UTC-4 in summer
  assert.equal(zonedTimeToUtc("2026-01-15", "09:00", "America/New_York").toISOString(), "2026-01-15T14:00:00.000Z");
  assert.equal(zonedTimeToUtc("2026-07-01", "09:00", "America/New_York").toISOString(), "2026-07-01T13:00:00.000Z");
});

test("timeOfDay and minutesIntoDay round-trip", () => {
  const instant = zonedTimeToUtc("2026-02-10", "21:45", "Asia/Jakarta");
  assert.equal(timeOfDay(instant, "Asia/Jakarta"), "21:45");
  assert.equal(minutesIntoDay(instant, "Asia/Jakarta"), 21 * 60 + 45);
});

test("dayBounds handles a 23-hour DST day", () => {
  const { start, end } = dayBounds("2026-03-08", "America/New_York");
  assert.equal((end.getTime() - start.getTime()) / 3_600_000, 23);
  const normal = dayBounds("2026-03-09", "America/New_York");
  assert.equal((normal.end.getTime() - normal.start.getTime()) / 3_600_000, 24);
});

test("validators", () => {
  assert.equal(isValidDay("2026-02-29"), false);
  assert.equal(isValidDay("2028-02-29"), true);
  assert.equal(isValidDay("2026-2-1"), false);
  assert.equal(isValidTimeZone("Asia/Jakarta"), true);
  assert.equal(isValidTimeZone("Mars/Base"), false);
});
