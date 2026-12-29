/**
 * (T1707, bug r2-web-10) AN UNFINISHED PROBLEM REPORT IS KEPT: a reader who closes the form to look at the page again finds their words,
 * reason and email when they open it again from the same place. One draft per place a report is asked from (the screen, the water
 * and its part, a spot, the words it opened with), in memory only: gone when the report is sent or queued, and when the app closes.
 */
import { useRef } from "react";
import type { DiagKey, ReportReason, ReportWhere } from "@app/core";

export interface KeptReport {
  /** null: none chosen yet */ readonly reason: ReportReason | null; readonly what: string; readonly email: string; readonly mayContact: boolean;
  /** the rows the reader switched off */
  readonly off: Partial<Record<DiagKey, boolean>>;
}
export interface ReportDrafts {
  get(where: ReportWhere): KeptReport | null;
  keep(where: ReportWhere, d: KeptReport): void;
  forget(where: ReportWhere): void;
}

/** The day, the gauge or the map's colours may change while the reader looks: the report is still about the same place. */
const keyOf = (w: ReportWhere): string => JSON.stringify([w.screen ?? null, w.place ?? null, w.water ?? null, w.part ?? null,
  // a stream with no name has no water id: the line tapped tells it from the next one (T1926: on every view of it, not Regulations alone)
  w.water ? null : w.tapped ?? w.section ?? null, w.ask ?? null]);

export function reportDrafts(): ReportDrafts {
  const kept = new Map<string, KeptReport>();
  return {
    get: (w) => kept.get(keyOf(w)) ?? null,
    keep: (w, d) => { kept.set(keyOf(w), d); },
    forget: (w) => { kept.delete(keyOf(w)); },
  };
}

/** The app's drafts, for as long as the menu's host is mounted (as long as the app runs). */
export function useReportDrafts(): ReportDrafts {
  const held = useRef<ReportDrafts | null>(null);
  return held.current ??= reportDrafts();
}
