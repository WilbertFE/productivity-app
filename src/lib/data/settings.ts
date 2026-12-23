import "server-only";
import { query } from "../db";
import { DEFAULT_TIMER, type Settings, type SettingsPatch } from "../validation/settings";

interface Row {
  timezone: string | null;
  theme: Settings["theme"];
  timer: Settings["timer"];
}

const toSettings = (row: Row | undefined): Settings =>
  row ? { timezone: row.timezone, theme: row.theme, timer: { ...DEFAULT_TIMER, ...row.timer } } : { timezone: null, theme: "light", timer: DEFAULT_TIMER };

export async function getSettings(userId: string): Promise<Settings> {
  const rows = await query<Row>("select timezone, theme, timer from user_settings where user_id = $1", [userId]);
  return toSettings(rows[0]);
}

export async function updateSettings(userId: string, patch: SettingsPatch): Promise<Settings> {
  await query("insert into user_settings (user_id) values ($1) on conflict do nothing", [userId]);
  const rows = await query<Row>(
    `update user_settings
        set timezone = coalesce($2, timezone),
            theme = coalesce($3, theme),
            timer = coalesce($4::jsonb, timer),
            updated_at = now()
      where user_id = $1
      returning timezone, theme, timer`,
    [userId, patch.timezone ?? null, patch.theme ?? null, patch.timer ? JSON.stringify(patch.timer) : null],
  );
  return toSettings(rows[0]);
}

/** The user's time zone, falling back to UTC until the browser has reported one. */
export async function getTimezone(userId: string): Promise<string> {
  return (await getSettings(userId)).timezone ?? "UTC";
}
