// "Day" helpers. A day is a 'YYYY-MM-DD' string in the user's own time zone,
// never UTC. Built on Intl only, so there is no date library to ship.

export type Day = string;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MS_PER_DAY = 86_400_000;

export function isValidDay(value: string): boolean {
  if (!DAY_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function isValidTime(value: string): boolean {
  return TIME_RE.test(value);
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** The calendar day it is right now in `tz`. */
export function todayFor(tz: string, now: Date = new Date()): Day {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function utcMs(day: Day): number {
  return Date.parse(`${day}T00:00:00Z`);
}

export function addDays(day: Day, n: number): Day {
  return new Date(utcMs(day) + n * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Whole days from a to b (b - a). */
export function diffDays(a: Day, b: Day): number {
  return Math.round((utcMs(b) - utcMs(a)) / MS_PER_DAY);
}

/** Monday of the week containing `day`. */
export function weekStart(day: Day): Day {
  const dow = new Date(utcMs(day)).getUTCDay(); // 0 = Sunday
  return addDays(day, -((dow + 6) % 7));
}

export function weekDays(day: Day): Day[] {
  const start = weekStart(day);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

function partsIn(date: Date, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

/** Offset of `tz` from UTC at `date`, in ms (positive east of UTC). */
function offsetMs(date: Date, tz: string): number {
  const p = partsIn(date, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** The instant at which the wall clock in `tz` reads `day` + `time` ("HH:mm"). */
export function zonedTimeToUtc(day: Day, time: string, tz: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  let guess = wall - offsetMs(new Date(wall), tz);
  // Re-check around DST changes, where the first guess can use the wrong offset.
  const corrected = wall - offsetMs(new Date(guess), tz);
  if (corrected !== guess) guess = corrected;
  return new Date(guess);
}

/** [start, end) of a local day as instants. */
export function dayBounds(day: Day, tz: string): { start: Date; end: Date } {
  return {
    start: zonedTimeToUtc(day, "00:00", tz),
    end: zonedTimeToUtc(addDays(day, 1), "00:00", tz),
  };
}

/** Minutes since local midnight for an instant. */
export function minutesIntoDay(date: Date, tz: string): number {
  const p = partsIn(date, tz);
  return p.hour * 60 + p.minute;
}

/** Local "HH:mm" for an instant. */
export function timeOfDay(date: Date, tz: string): string {
  const m = minutesIntoDay(date, tz);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}
