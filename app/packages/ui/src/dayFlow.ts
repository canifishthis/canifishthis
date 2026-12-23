/**
 * "Flow that day" on a saved spot (T170): what the spot sheet says about the visit day's own flow, and the "Get the
 * flow for that day" action — decided here (rule 25), drawn by `SpotScreen`.
 *
 * The record and every sentence are `@app/data/spots`' (`dayFlowLine`, `DAY_FLOW_WORDS`); the asking is the app's
 * (`ask`: `fillDayFlow` through the one read, `flowOnDay`, then the spot saved). This holds only what is transient:
 * asking now, waiting for the network, the day not over yet. OFFLINE WAITS: the action says so and asks again by
 * itself the moment the device says it is back online.
 */
import { useEffect, useState } from "react";
import { DAY_FLOW_WORDS, dayFlowAskable, dayFlowLine, dayFlowOf, dayFlowStation, readingIsTheDays, type DayFlowAnswer,
         type VisitSpot } from "@app/data/spots";
import { isEnvironment, reportFailure } from "@app/core";
import type { Connectivity } from "./imagery";

export interface DayFlowView {
  heading: string;
  /** The day's flow said whole, or why there is none; null while it has never been asked for. */
  line: string | null;
  /** The action, or null where there is nothing to ask (settled, or filled). */
  action: { label: string; busy: boolean } | null;
  /** What is happening now: asking, offline (waiting), the day not over. Null when nothing is. */
  status: string | null;
  /** (T368) the ask FAILED (not offline): said in the one failure face; the action asks again. Null otherwise. */
  error: string | null;
}

type Phase = "idle" | "asking" | "offline" | "pending" | "failed";

const STATUS: Readonly<Record<Phase, string | null>> =
  { idle: null, asking: DAY_FLOW_WORDS.asking, offline: DAY_FLOW_WORDS.offline, pending: DAY_FLOW_WORDS.pending,
    failed: null };

/** The view, pure: null when the block has nothing to say (no station, or the reading is the day's own). */
export function dayFlowView(spot: VisitSpot, phase: Phase): DayFlowView | null {
  if (!dayFlowStation(spot) || readingIsTheDays(spot)) return null;
  const askable = dayFlowAskable(spot);
  return {
    heading: DAY_FLOW_WORDS.heading,
    line: dayFlowLine(dayFlowOf(spot)),
    action: askable ? { label: DAY_FLOW_WORDS.action, busy: phase === "asking" } : null,
    status: STATUS[phase],
    error: phase === "failed" ? DAY_FLOW_WORDS.failed : null,
  };
}

/** Which visit of which spot. */
const visitKey = (s: VisitSpot): string => `${s.id}/${s.visitId}`;

/**
 * The block for one open spot, with its action. `ask` fills and saves the spot, resolving to what it learned (null:
 * nothing was asked). Absent `ask`: no action, the record only.
 */
export function useDayFlow(spot: VisitSpot | null, ask?: (spot: VisitSpot) => Promise<DayFlowAnswer | null>,
                           connectivity?: Connectivity): { view: DayFlowView | null; onAsk: (() => void) | null } {
  // (T1701) what was asked for one visit is said on that visit alone: kept with whose it is, and read only by it
  const [state, setState] = useState<{ of: string | null; phase: Phase }>({ of: null, phase: "idle" });
  const id = spot ? visitKey(spot) : null;
  const phase: Phase = state.of === id ? state.phase : "idle";
  useEffect(() => { setState({ of: null, phase: "idle" }); }, [id]);
  const go = async (s: VisitSpot) => {
    if (!ask) return;
    const of = visitKey(s);
    // the ask itself takes the line; an answer that ends later writes only while it is still this visit's
    let begun = false;
    const setPhase = (p: Phase) => {
      const first = !begun;
      begun = true;
      setState((was) => (!first && was.of !== of ? was : { of, phase: p }));
    };
    if (connectivity?.watches && !connectivity.online()) { setPhase("offline"); return; }
    setPhase("asking");
    try {
      const got = await ask(s);
      setPhase(got?.kind === "offline" ? "offline" : got?.kind === "pending" ? "pending" : "idle");
    } catch (e) {
      // (T368) offline waits and asks again; anything else failed: said and reported
      if (isEnvironment(e)) { setPhase("offline"); return; }
      reportFailure(e);
      setPhase("failed");
    }
  };
  // waiting offline: ask again the moment the device is back
  useEffect(() => {
    if (!spot || phase !== "offline" || !connectivity?.watches) return;
    return connectivity.subscribe((up) => { if (up) void go(spot); });
  }, [id, phase, connectivity]);
  const view = spot ? dayFlowView(spot, phase) : null;
  return { view, onAsk: spot && ask && view?.action ? () => void go(spot) : null };
}
