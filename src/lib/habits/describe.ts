import type { Habit, Targets } from "./types";

export function formatMinutes(total: number): string {
  const m = Math.round(total);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest === 0 ? `${h} h` : `${h} h ${rest} min`;
}

/** One-line, human description of what a habit asks for. */
export function describeTarget(habit: Pick<Habit, "type" | "target">): string {
  switch (habit.type) {
    case "check":
      return "Once a day";
    case "quantity": {
      const t = habit.target as Targets["quantity"];
      return `${t.amount} ${t.unit ?? "ml"} a day`;
    }
    case "duration":
      return `${formatMinutes((habit.target as Targets["duration"]).minutes)} a day`;
    case "weekly_count": {
      const t = habit.target as Targets["weekly_count"];
      return `${t.max && t.max !== t.min ? `${t.min}-${t.max}` : t.min} times a week`;
    }
    case "interval": {
      const n = (habit.target as Targets["interval"]).everyDays;
      return n === 1 ? "Every day" : `Every ${n} days`;
    }
    case "sleep": {
      const t = habit.target as Targets["sleep"];
      return `In bed by ${t.bedBy}, up by ${t.wakeBy}, ${t.minHours} h or more`;
    }
    case "limit":
      return `At most ${formatMinutes((habit.target as Targets["limit"]).maxMinutes)} a day`;
    case "daily_ratio": {
      const t = habit.target as Targets["daily_ratio"];
      return `On ${Math.round(t.minRatio * 100)}% of days`;
    }
  }
}

export function describeMinimum(habit: Pick<Habit, "type" | "minimum">): string | null {
  if (!habit.minimum) return null;
  if (habit.type === "quantity") return `${(habit.minimum as { amount: number }).amount} ml`;
  if (habit.type === "duration") return formatMinutes((habit.minimum as { minutes: number }).minutes);
  return null;
}
