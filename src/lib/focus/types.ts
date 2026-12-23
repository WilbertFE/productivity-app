import type { TimerConfig } from "../validation/settings";

/** A running or paused focus session, as the client sees it. Timestamps are ISO strings. */
export interface FocusSession {
  id: string;
  taskId: string | null;
  taskTitle: string | null;
  method: string;
  config: TimerConfig;
  phase: string;
  round: number;
  phaseStartedAt: string;
  pausedAt: string | null;
  pausedMs: number;
  status: "running" | "paused";
}

/** Response of every focus API call. `serverNow` lets the client correct for a wrong device clock. */
export interface FocusResponse {
  session: FocusSession | null;
  serverNow: number;
  xp: number;
  /** Study minutes added by this action (0 if none). */
  studyMinutes: number;
}
