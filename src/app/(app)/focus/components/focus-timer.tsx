"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Pause, Play, SkipForward, Square } from "lucide-react";
import { useCelebrate } from "@/components/celebration-provider";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useMutate } from "@/hooks/use-mutate";
import { useNowMs } from "@/hooks/use-now";
import { api } from "@/lib/api-client";
import { notify, playChime, unlockAudio } from "@/lib/focus/alerts";
import { PHASE_LABELS, pomodoro, roundInCycle } from "@/lib/focus/pomodoro";
import { countsAsStudy } from "@/lib/focus/presets";
import { elapsedMs, isReady, remainingMs, type FocusAction, type SessionState } from "@/lib/focus/session";
import type { FocusResponse, FocusSession } from "@/lib/focus/types";
import type { TaskResult } from "@/lib/tasks/types";
import { cn } from "@/lib/utils";
import { FocusTotal } from "./focus-total";
import { NotificationPrompt } from "./notification-prompt";

function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Retry delay when the server says a block has not finished yet (device clock a little ahead). */
const RETRY_MS = 3_000;

export function FocusTimer({ session, serverNow, focusedMin }: { session: FocusSession; serverNow: number; focusedMin: number }) {
  const router = useRouter();
  const celebrate = useCelebrate();
  const { run, pending } = useMutate();

  // Correct for a device clock that is off from the server's. A clock's error
  // does not change while the page is open, so measuring it once is enough.
  const clientNow = useNowMs(250);
  const [offset] = useState(() => serverNow - Date.now());
  const now = clientNow ? clientNow + offset : 0;

  const state: SessionState = {
    phase: session.phase,
    round: session.round,
    phaseStartedAt: Date.parse(session.phaseStartedAt),
    pausedAt: session.pausedAt ? Date.parse(session.pausedAt) : null,
    pausedMs: session.pausedMs,
    status: session.status,
  };
  const length = pomodoro.phaseLengthMs(session.config, session.phase);
  // Before the clock is known (server render) show the full length.
  const remaining = now ? remainingMs(pomodoro, session.config, state, now) : length;
  const ready = now ? isReady(state, now) : false;
  const inFocus = pomodoro.isFocusPhase(session.phase);
  const label = PHASE_LABELS[session.phase] ?? session.phase;

  // When a running block reaches zero: sound, notification, then move on.
  // This only happens while the page is open (see the note about locked phones).
  const handled = useRef<string | null>(null);
  const retryAt = useRef(0);
  const key = `${session.id}:${session.round}:${session.phase}`;
  useEffect(() => {
    if (!now || session.status !== "running" || remaining > 0) return;
    if (handled.current === key || Date.now() < retryAt.current) return;
    handled.current = key;
    playChime();
    notify(inFocus ? "Focus block done" : "Break over", inFocus ? "Nice work. Take your break." : "Ready for the next block?");
    api<FocusResponse>(`/api/focus-sessions/${session.id}`, { method: "PATCH", body: { action: "advance" } })
      .then((r) => {
        if (r.xp > 0) celebrate(r.xp, "Focus block done");
        router.refresh();
      })
      .catch(() => {
        handled.current = null; // try again shortly
        retryAt.current = Date.now() + RETRY_MS;
      });
  }, [now, remaining, session.status, session.id, key, inFocus, celebrate, router]);

  // Keep the remaining time visible in the browser tab.
  useEffect(() => {
    document.title = session.status === "running" ? `${formatClock(remaining)} ${label}` : "Focus";
    return () => {
      document.title = "Productivity App";
    };
  }, [remaining, label, session.status]);

  const act = (action: FocusAction, text?: string) =>
    run(() => api<FocusResponse>(`/api/focus-sessions/${session.id}`, { method: "PATCH", body: { action } }), text);

  const progress = length === 0 ? 0 : ((length - remaining) / length) * 100;
  const roundNo = roundInCycle(session.config, session.round);
  const elapsed = now ? elapsedMs(state, now) : 0;
  const study = countsAsStudy(session.config);
  // Finished blocks are already in `focusedMin`; add the whole minutes of the one running now.
  const liveMin = study && inFocus ? Math.floor(Math.min(elapsed, length) / 60_000) : 0;

  return (
    <>
      <FocusTotal minutes={focusedMin + liveMin} />
      <section
        aria-label="Focus timer"
        className={cn("space-y-5 rounded-2xl border-2 bg-card p-5", inFocus ? "border-primary" : "border-success")}
      >
        <div className="flex items-center justify-between gap-3">
          <p className={cn("text-sm font-bold tracking-wide uppercase", inFocus ? "text-primary-text" : "text-success-text")}>{label}</p>
          <ol className="flex gap-1.5" aria-label={`Round ${roundNo} of ${session.config.rounds}`}>
            {Array.from({ length: session.config.rounds }, (_, i) => (
              <li
                key={i}
                className={cn(
                  "size-3 rounded-full",
                  i + 1 < roundNo || (i + 1 === roundNo && !inFocus) ? "bg-success" : i + 1 === roundNo ? "bg-primary" : "bg-muted",
                )}
              />
            ))}
          </ol>
        </div>

        <div className="text-center">
          <p className="text-7xl font-bold tracking-tight tabular-nums" role="timer" aria-live="off">
            {formatClock(remaining)}
          </p>
          {session.taskTitle && <p className="mt-2 text-lg font-semibold break-words">{session.taskTitle}</p>}
          {ready && <p className="mt-1 text-muted-foreground">Ready when you are.</p>}
          {session.status === "paused" && !ready && elapsed > 0 && <p className="mt-1 text-muted-foreground">Paused</p>}
          {!study && <p className="mt-1 text-sm text-muted-foreground">Not counted as study.</p>}
        </div>

        <Progress value={progress} className="h-3" indicatorClassName={inFocus ? "bg-primary" : "bg-success"} aria-label="Block progress" />

        <div className="grid grid-cols-3 gap-3">
          {session.status === "running" ? (
            <Button type="button" size="lg" className="col-span-3" disabled={pending} onClick={() => act("pause")}>
              <Pause aria-hidden /> Pause
            </Button>
          ) : (
            <Button
              type="button"
              size="lg"
              className="col-span-3"
              disabled={pending}
              onClick={() => {
                unlockAudio(); // a tap is what lets the end-of-block sound play later
                return act("resume");
              }}
            >
              <Play aria-hidden /> {ready ? `Start ${label.toLowerCase()}` : "Resume"}
            </Button>
          )}
          <Button type="button" variant="outline" className="col-span-2" disabled={pending} onClick={() => act("skip")}>
            <SkipForward aria-hidden /> {inFocus ? "Skip to break" : "Skip break"}
          </Button>
          <Button type="button" variant="outline" disabled={pending} onClick={() => act("stop", "Session saved")}>
            <Square aria-hidden /> Stop
          </Button>
        </div>

        {session.taskId && inFocus && (
          <Button
            type="button"
            variant="success"
            className="w-full"
            disabled={pending}
            onClick={async () => {
              const ok = await run(() => api<TaskResult>(`/api/tasks/${session.taskId}`, { method: "PATCH", body: { done: true } }), "Task done");
              if (ok) router.refresh();
            }}
          >
            <CheckCircle2 aria-hidden /> Mark this task done
          </Button>
        )}
        <NotificationPrompt />
      </section>
    </>
  );
}
