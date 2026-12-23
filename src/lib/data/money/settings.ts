import "server-only";
import { query } from "../../db";
import { DEFAULT_MONEY_SETTINGS, type MoneySettings } from "../../money/types";
import type { MoneySettingsPatch } from "../../validation/money";

interface Row {
  currency: "IDR";
  cycle_start_day: number;
  monthly_income: number;
}

const toSettings = (r: Row | undefined): MoneySettings =>
  r ? { currency: r.currency, cycleStartDay: r.cycle_start_day, monthlyIncome: r.monthly_income } : DEFAULT_MONEY_SETTINGS;

export async function getMoneySettings(userId: string): Promise<MoneySettings> {
  const rows = await query<Row>(
    "select currency, cycle_start_day, monthly_income from money_settings where user_id = $1",
    [userId],
  );
  return toSettings(rows[0]);
}

export async function updateMoneySettings(userId: string, patch: MoneySettingsPatch): Promise<MoneySettings> {
  await query("insert into money_settings (user_id) values ($1) on conflict do nothing", [userId]);
  const rows = await query<Row>(
    `update money_settings
        set cycle_start_day = coalesce($2, cycle_start_day),
            monthly_income = coalesce($3, monthly_income),
            updated_at = now()
      where user_id = $1
      returning currency, cycle_start_day, monthly_income`,
    [userId, patch.cycleStartDay ?? null, patch.monthlyIncome ?? null],
  );
  return toSettings(rows[0]);
}
