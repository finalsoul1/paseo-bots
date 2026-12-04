import type { Routine } from "../../shared/bot";
import type { RoutineRecord, RoutineRun } from "../../shared/rpc";
import { t } from "../i18n";

export interface StopRunInput { botId: string; routineId: string; runId: string; }
export interface StopRunResult { run: RoutineRun; sessionReopened: boolean; }

/** One local request per exact run, released after both success and failure. */
export class RoutineStopRequests {
  private readonly pending = new Set<string>();

  request(input: StopRunInput, send: (input: StopRunInput) => Promise<StopRunResult>): Promise<StopRunResult> | null {
    const key = JSON.stringify([input.botId, input.routineId, input.runId]);
    if (this.pending.has(key)) return null;
    this.pending.add(key);
    return Promise.resolve().then(() => send(input)).finally(() => { this.pending.delete(key); });
  }
}

/** An old active run must remain stoppable even after many newer skips. */
export function visibleRoutineRuns(routines: readonly Routine[], records: Record<string, RoutineRecord>, recentLimit: number) {
  const entries = routines.flatMap((routine) => (records[routine.id]?.runs ?? []).map((run) => ({ run, routine })));
  const sorted = entries.sort((a, b) => Date.parse(b.run.startedAt) - Date.parse(a.run.startedAt));
  return [...sorted.filter(({ run }) => run.status === "running"), ...sorted.filter(({ run }) => run.status !== "running").slice(0, recentLimit)];
}

/** Reflect the authoritative outcome: a run can complete while Stop is in flight. */
export function routineStopNotice(result: StopRunResult): { message: string; variant?: "success" | "error" } {
  switch (result.run.status) {
    case "canceled": return { message: result.sessionReopened ? t("panel.routineRuns.stoppedReopened") : t("panel.routineRuns.stopped"), variant: "success" };
    case "succeeded": return { message: t("panel.routineRuns.alreadySucceeded") };
    case "failed": return { message: result.run.error ? t("panel.routineRuns.alreadyFailedWithError", { error: result.run.error }) : t("panel.routineRuns.alreadyFailed"), variant: "error" };
    case "skipped-busy":
    case "skipped-missed": return { message: t("panel.routineRuns.skipped") };
    case "running": return { message: t("panel.routineRuns.stillActive"), variant: "error" };
  }
}
