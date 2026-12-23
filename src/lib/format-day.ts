import type { Day } from "./dates";

// Day labels for charts and lists. A Day is 'YYYY-MM-DD', so it is formatted in
// UTC to avoid any time zone shift.

const make = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en", { ...options, timeZone: "UTC" });
const full = make({ weekday: "short", day: "numeric", month: "short" });
const monthDay = make({ day: "numeric", month: "short" });
const weekday = make({ weekday: "narrow" });
const dayOnly = make({ day: "numeric" });

const at = (day: Day) => new Date(`${day}T00:00:00Z`);

/** "Mon, 14 Dec" */
export const dayLabel = (day: Day) => full.format(at(day));
/** "14 Dec" */
export const dayMonth = (day: Day) => monthDay.format(at(day));
/** "M" */
export const dayInitial = (day: Day) => weekday.format(at(day));
/** "14" */
export const dayNumber = (day: Day) => dayOnly.format(at(day));
