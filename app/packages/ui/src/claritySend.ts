/**
 * (T2171) SENDING A CLARITY ANSWER, headless: stamps the id and the time, builds the payload (core `clarityAnswer`) and hands it to the outbox, which keeps
 * it first. (T2210) On a weak line the reader is thanked after THANKS_MS while it goes on trying, and what they are told follows the answer until it has gone.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { CLARITY_ASK_WORDS as W, clarityAnswer, clarityPlace, now as clockNow, reportFailure, type ClarityAnswer, type ClarityMeasure } from "@app/core";
import { reportId, type ReportSendResult } from "@app/data";
import type { ReportSendState } from "./report";

/** the clarity outbox (`createReportOutbox`) */
export interface ClaritySender {
  send(p: ClarityAnswer): Promise<ReportSendResult>;
  held(id: string): { readonly kept: boolean } | null;
  refused(): readonly { readonly report: { readonly id: string }; readonly error: string }[];
  subscribe(on: () => void): () => void;
}
export interface ClarityPlace { readonly water: string | null; readonly section: number | null; readonly release: string; readonly app: string | null }

/** what the reader said. `mark`: the place they tapped on the map and the stretch there; null: none, the answer is of the stretch the page is about */
interface ClaritySaid {
  readonly clarity: number; readonly seen: string; readonly measured: ClarityMeasure | null; readonly photo: string | null;
  readonly mark: { readonly lat: number; readonly lon: number; readonly section: number | null } | null;
}
export interface ClaritySend { readonly state: ReportSendState; send(said: ClaritySaid): void; /** ready for another answer */ reset(): void }

/** how long "Sending…" may stand */
const THANKS_MS = 3_000;

/** What the reader is told of an answer; null: nothing yet. */
export const clarityTold = (s: ReportSendState): string | null =>
  s.kind === "sent" ? W.sent : s.kind === "refused" ? W.refused : s.kind !== "queued" ? null : !s.kept ? W.memory : s.offline ? W.queued : W.sent;

export function useClaritySend(sender: ClaritySender, place: ClarityPlace, now: () => Date = () => new Date(clockNow())): ClaritySend {
  const [state, setState] = useState<ReportSendState>({ kind: "idle" });
  /** the answer the page speaks of: an older one still goes, unseen */
  const current = useRef<string | null>(null), busy = useRef(false), off = useRef(() => {});
  const drop = useCallback(() => { current.current = null; busy.current = false; off.current(); off.current = () => {}; }, []);
  useEffect(() => drop, [drop]);
  const { water, section, release, app } = place;
  const send = useCallback(({ mark, ...said }: ClaritySaid) => {
    if (busy.current) return;
    drop();
    const id = reportId();
    current.current = id; busy.current = true;
    const show = (s: ReportSendState, done = true) => { if (current.current === id) { busy.current = !done; setState(s); } };
    show({ kind: "sending" }, false);
    const slow = setTimeout(() => { const h = sender.held(id); if (h) show({ kind: "queued", offline: true, kept: h.kept }); }, THANKS_MS);
    /** it waits on the device: say when it has left */
    const follow = () => {
      if (current.current !== id) return;
      const look = () => {
        if (sender.held(id)) return;
        off.current();
        const no = sender.refused().find((x) => x.report.id === id);
        show(no ? { kind: "refused", error: no.error } : { kind: "sent" });
      };
      off.current = sender.subscribe(look);
      look();
    };
    sender.send(clarityAnswer({ id, created: now().toISOString(), ...said, at: mark && clarityPlace(mark.lat, mark.lon), water, section: mark ? mark.section : section, release, app })).then(
      (r) => { show(r); if (r.kind === "queued") follow(); },
      (e: unknown) => { reportFailure(e); show({ kind: "refused", error: e instanceof Error ? e.message : String(e) }); },
    ).finally(() => clearTimeout(slow));
  }, [sender, now, water, section, release, app, drop]);
  return { state, send, reset: useCallback(() => { drop(); setState({ kind: "idle" }); }, [drop]) };
}
