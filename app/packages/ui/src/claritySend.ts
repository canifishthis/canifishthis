/** (T2171) SENDING A CLARITY ANSWER, headless: stamps the id and the time, builds the payload (core `clarityAnswer`) and hands it to the outbox. */
import { useCallback, useRef, useState } from "react";
import { clarityAnswer, now as clockNow, reportFailure, type ClarityAnswer, type ClarityMeasure } from "@app/core";
import { reportId, type ReportSendResult } from "@app/data";
import type { ReportSendState } from "./report";

export interface ClaritySender { send(p: ClarityAnswer): Promise<ReportSendResult> }
export interface ClarityPlace { readonly water: string | null; readonly section: number | null; readonly release: string; readonly app: string | null }

export function useClaritySend(sender: ClaritySender, place: ClarityPlace, now: () => Date = () => new Date(clockNow())):
  { state: ReportSendState; send(clarity: number, measured: ClarityMeasure | null): void; reset(): void } {
  const [state, setState] = useState<ReportSendState>({ kind: "idle" });
  const busy = useRef(false);
  const { water, section, release, app } = place;
  const send = useCallback((clarity: number, measured: ClarityMeasure | null) => {
    if (busy.current) return;
    busy.current = true;
    setState({ kind: "sending" });
    sender.send(clarityAnswer({ id: reportId(), created: now().toISOString(), water, section, release, clarity, measured, app })).then(
      (r) => setState(r),
      (e: unknown) => { reportFailure(e); setState({ kind: "refused", error: e instanceof Error ? e.message : String(e) }); },
    ).finally(() => { busy.current = false; });
  }, [sender, now, water, section, release, app]);
  return { state, send, reset: useCallback(() => setState({ kind: "idle" }), []) };
}
