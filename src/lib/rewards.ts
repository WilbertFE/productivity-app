// Rewards. XP is only ever added, never taken away, and every award is
// idempotent (see xp_events' unique key), so re-doing something earns nothing
// extra and undoing something loses nothing.

export const XP = {
  task: 10,
  priority: 20,
  habit: 15,
  habitMinimum: 8,
  focus: 10,
  plan: 10,
  checkin: 5,
  goalProgress: 5,
  goalAchieved: 50,
} as const;

export type XpKind = keyof typeof XP;

export const XP_PER_LEVEL = 100;

export function levelFor(totalXp: number) {
  const total = Math.max(0, Math.floor(totalXp));
  const into = total % XP_PER_LEVEL;
  return {
    level: Math.floor(total / XP_PER_LEVEL) + 1,
    into,
    size: XP_PER_LEVEL,
    toNext: XP_PER_LEVEL - into,
  };
}
