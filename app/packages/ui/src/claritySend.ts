/** (T2171) SENDING A CLARITY ANSWER, headless: stamps the id and the time, builds the payload (core `clarityAnswer`) and hands it to the outbox. */
import { useCallback, useRef, useState } from "react";
import { clarityAnswer, clarityPlace, now as clockNow, reportFailure, type ClarityAnswer, type ClarityMeasure } from "@app/core";
import { reportId, type ReportSendResult } from "@app/data";
import type { ReportSendState } from "./report";

export interface ClaritySender { send(p: ClarityAnswer): Promise<ReportSendResult> }
export interface ClarityPlace { readonly water: string | null; readonly section: number | null; readonly release: string; readonly app: string | null }

/** what the reader said. `mark`: the place they tapped on the map and the stretch there; null: none, the answer is of the stretch the page is about */
export interface ClaritySaid {
  readonly clarity: number; readonly seen: string; readonly measured: ClarityMeasure | null; readonly photo: string | null;
  readonly mark: { readonly lat: number; readonly lon: number; readonly section: number | null } | null;
}

export function useClaritySend(sender: ClaritySender, place: ClarityPlace, now: () => Date = () => new Date(clockNow())):
  { state: ReportSendState; send(said: ClaritySaid): void; reset(): void } {
  const [state, setState] = useState<ReportSendState>({ kind: "idle" });
  const busy = useRef(false);
  const { water, section, release, app } = place;
  const send = useCallback(({ mark, ...said }: ClaritySaid) => {
    if (busy.current) return;
    busy.current = true;
    setState({ kind: "sending" });
    sender.send(clarityAnswer({ id: reportId(), created: now().toISOString(), ...said, at: mark && clarityPlace(mark.lat, mark.lon), water, section: mark ? mark.section : section, release, app })).then(
      (r) => setState(r),
      (e: unknown) => { reportFailure(e); setState({ kind: "refused", error: e instanceof Error ? e.message : String(e) }); },
    ).finally(() => { busy.current = false; });
  }, [sender, now, water, section, release, app]);
  return { state, send, reset: useCallback(() => setState({ kind: "idle" }), []) };
}
