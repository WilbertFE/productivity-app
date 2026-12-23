import "server-only";
import { todayFor } from "../../dates";
import { cycleFor, type Cycle } from "../../money/cycle";
import type { MoneySettings } from "../../money/types";
import { getTimezone } from "../settings";
import { getMoneySettings } from "./settings";

export interface MoneyNow {
  today: string;
  settings: MoneySettings;
  cycle: Cycle;
}

/** Today (in the saved time zone), the money settings and the current cycle. */
export async function moneyNow(userId: string): Promise<MoneyNow> {
  const [tz, settings] = await Promise.all([getTimezone(userId), getMoneySettings(userId)]);
  const today = todayFor(tz);
  return { today, settings, cycle: cycleFor(today, settings.cycleStartDay) };
}
