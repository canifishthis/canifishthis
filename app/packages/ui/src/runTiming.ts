/**
 * (T199, T261) THE RUNS TAB'S DATA: the run-timing feed read the first time the reader opens Runs (never up front: it
 * is its own stream, not the release), held for the session, and handed to the map only on a proven pair whose tiles
 * are the atlas the paint index was bound to.
 *
 * (T261, owner 2026-10-29) Its inputs are its own, not the Map tab's: the SPECIES chosen (several at once, steelhead by
 * default, kept between visits in `store`) and the PENTAD the date slider holds (today's to start; a play button walks
 * the year). The map is repainted from a THROTTLED pentad, so a fast scrub relabels the tiles a few times a second, not
 * once per pixel; the slider and the sheet read the pentad as it moves.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { pentadOf, restoreRunSpecies, runSpecies, saveRunSpecies, slotsFor, type RunSpecies,
         type RunTimingFacts, bcNow, now as clockNow } from "@app/core";
import type { RunTimingData, RunTimingSource } from "@app/data";
import { useAskAgain, useRetried } from "./askAgain";
import { useAsync } from "./async";
import { frontInterval } from "./frontTimer";

/** What the map is handed (`MapProps.runs`): the facts, the slots painted and the pentad (0..72). */
export interface RunsFeedVM {
  readonly facts: RunTimingFacts;
  readonly slots: readonly number[];
  readonly pentad: number;
}

/** Where the species chosen are kept: whole text, by one name (`@app/data/spots` `openRunSpeciesStore`). */
export interface RunSpeciesStore { read(): string | null; write(text: string): void }

export interface RunTimingVM {
  /** the map's input, null until loaded and while the atlas is not the one it was bound to */
  readonly feed: RunsFeedVM | null;
  readonly facts: RunTimingFacts | null;
  readonly loading: boolean;
  /** "stale": loaded, but for another atlas (nothing is painted, and it is said); "failed": nothing could be read */
  readonly problem: "stale" | "failed" | null;
  /** (T1682) ask for a run timing that failed again (Try again) */
  readonly again: () => void;
  /** from the last capture (offline), not fetched now */
  readonly captured: boolean;
  readonly species: readonly RunSpecies[];
  /** the species chosen, in the row's order; never empty once the feed is in */
  readonly chosen: readonly RunSpecies[];
  /** add or remove a species (the last one stays: a map of no species answers nothing) */
  readonly toggle: (name: string) => void;
  /** (T367) that species alone; every species again */
  readonly only: (name: string) => void;
  readonly all: () => void;
  /** the pentad the slider holds (0..72), today's, and the year it is read in (pink's brood line) */
  readonly pentad: number;
  readonly today: number;
  readonly year: number;
  readonly setPentad: (p: number) => void;
  readonly playing: boolean;
  readonly setPlaying: (on: boolean) => void;
}

/** How often a moving slider repaints the map (ms), and how long one step of Play holds. */
export const RUNS_PAINT_MS = 140;
export const RUNS_PLAY_MS = 650;

/**
 * `wanted`: the reader is on the Runs tab (the first time asks the feed; later it is kept). `tiles` the drawn tiles'
 * version ("<handles>.<build>"), `paired` the release / tiles pair proven. `store` keeps the species chosen.
 */
export function useRunTiming(i: { source: RunTimingSource | null | undefined; wanted: boolean; paired: boolean;
                                  tiles: string | null; store?: RunSpeciesStore | null; now?: Date;
                                  /** (T1446) the section numbering the tiles stand for; absent: the tile version's prefix */
                                  handles?: string | null;
                                  /** (T552 item 5) the sync epoch: a feed check that found something new asks again */
                                  epoch?: number }): RunTimingVM {
  const [asked, setAsked] = useState(false);
  if (i.wanted && i.source && !asked) setAsked(true);
  // (T552 item 5) ASKED AGAIN when the device takes another release (its tiles change) or a check finds something new
  // (`epoch`): the source holds an hour, but re-reads at once for another atlas; the set on screen stays until the answer
  // the handles are read from `tiles` here, in the render that changed them (no parent effect to wait for)
  // (T1446) keyed tiles stand for the release's handles, not their prefix: the caller says which (`tilesHandles`)
  const handles = i.handles !== undefined ? i.handles : i.tiles ? i.tiles.split(".")[0]! : null;
  // (T733) THE FIRST OPEN DRAWS THE READ-AHEAD, THEN CHECKS IT: the sync epoch counts every feed the app found moved since
  // launch (gauges, DFO), so a fresh start is already past 0 when the tab is first opened; asking "fresh" there skipped the
  // read-ahead (`usePrewarmRuns`) and the first open waited on the network (459-729 ms on n1_pixel_b). So the first ask takes
  // the source's hold; once it is drawn, an epoch past 0 asks ONCE fresh behind it (the hold may be up to an hour old): a moved
  // run-timing feed replaces it, an unchanged one answers the same object (the source's `lastLive`), so nothing moves. An epoch
  // that moves later asks fresh, as before (T552 item 5).
  const firstEpoch = useRef<number | null>(null);
  if (asked && firstEpoch.current === null) firstEpoch.current = i.epoch ?? 0;
  const [recheck, setRecheck] = useState(false);
  const fresh = recheck || (firstEpoch.current !== null && (i.epoch ?? 0) !== firstEpoch.current);
  // (T1682) a failed one is asked again on Try again and when the line comes back: a new question, so its wait is shown
  const ask = useAskAgain();
  const tries = ask.n ? `#${ask.n}` : "";
  const got = useAsync(() => i.source!.latest({ handles, fresh: fresh || ask.n > 0 }), `runtiming:${i.tiles ?? ""}:${i.epoch ?? 0}${recheck ? ":recheck" : ""}${tries}`,
                       asked && !!i.source, `runtiming${tries}`);
  const recheckAsked = useRef(false);
  useEffect(() => {
    if (got.state !== "ready" || recheckAsked.current || (firstEpoch.current ?? 0) === 0) return;
    recheckAsked.current = true;
    setRecheck(true);
  }, [got.state]);
  // (T2002) the saved copy stands while a slow line brings the new one, which then takes its place
  const shown = got.state === "ready" ? got.value : null;
  const [late, setLate] = useState<{ after: RunTimingData; v: RunTimingData } | null>(null);
  useEffect(() => {
    let live = true;
    void shown?.coming?.then((v) => { if (live && v) setLate({ after: shown, v }); });
    return () => { live = false; };
  }, [shown]);
  const data = late !== null && late.after === shown ? late.v : shown;
  const facts = data?.facts ?? null;
  const species = useMemo(() => (facts ? runSpecies(facts) : []), [facts]);
  // the reader's choice this session, else what the store kept (read once), else the default
  const [names, setNames] = useState<readonly string[] | null>(null);
  const kept = useMemo(() => {
    try { return i.store?.read() ?? null; } catch { return null; }
  }, [i.store]);
  const chosenNames = useMemo(() => restoreRunSpecies(names ? saveRunSpecies(names) : kept, species),
                              [names, kept, species]);
  const chosen = useMemo(() => species.filter((s) => chosenNames.includes(s.name)), [species, chosenNames]);
  const toggle = useCallback((name: string) => {
    const now = chosenNames.includes(name) ? chosenNames.filter((n) => n !== name) : [...chosenNames, name];
    if (now.length === 0) return;
    setNames(now);
    try { i.store?.write(saveRunSpecies(now)); } catch { /* a preference: losing it costs a tap */ }
  }, [chosenNames, i.store]);
  // (T367, owner 2026-11-04: "select multiple and be able to reduce quickly") one species alone, or every one again
  const choose = useCallback((now: readonly string[]) => {
    if (now.length === 0) return;
    setNames([...now]);
    try { i.store?.write(saveRunSpecies(now)); } catch { /* a preference: losing it costs a tap */ }
  }, [i.store]);
  const only = useCallback((name: string) => choose([name]), [choose]);
  const all = useCallback(() => choose(species.map((s) => s.name)), [choose, species]);

  const day = i.now ?? bcNow();
  const today = pentadOf(day);
  const year = day.getFullYear();
  // (T624, owner 2026-11-10: "Runs is its own thing") RUNS' DAY IS ITS OWN: it opens on today's pentad, the map's day
  // never moves it and it never moves the map's; the caption names it (`DAY_LABELS.runs`, from the one B.C. clock).
  // (T1673) null: the reader has not moved it, so it follows today (an app left open for a week said the week before)
  const [held, setHeld] = useState<number | null>(null);
  const pentad = held ?? today;
  const [playing, setPlaying] = useState(false);
  const setPentad = useCallback((p: number) => {
    setPlaying(false);
    const to = Math.max(0, Math.min(72, Math.round(p)));
    setHeld(to === today ? null : to);
  }, [today]);
  // PLAY: a pentad a step, round the year, until the reader touches the slider or presses Pause
  useEffect(() => {
    if (!playing) return;
    // (T1402) only at the front: the play holds in the background and goes on at the return
    return frontInterval(() => setHeld((p) => ((p ?? today) + 1) % 73), RUNS_PLAY_MS);
  }, [playing, today]);
  const painted = useThrottled(pentad, RUNS_PAINT_MS);

  const ours = facts !== null && i.paired && handles === facts.handles;
  const slots = useMemo(() => (facts ? slotsFor(facts, chosen, year) : []), [facts, chosen, year]);
  const slotsKey = slots.join(",");
  const feed = useMemo(() => (ours && facts && slots.length ? { facts, slots, pentad: painted } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the slots' identity is their content
    [ours, facts, slotsKey, painted]);
  const loading = asked && got.state === "loading";
  const problem = got.state === "failed" || (got.state === "ready" && !facts) ? "failed"
    : facts && i.paired && handles !== null && handles !== facts.handles ? "stale" : null;
  // the source answers null, never rejects, when it could not be read. (T2005) asked again by itself; `lost` stands while it is
  const lost = useRetried(ask, problem === "failed" ? "failed" : got.state === "ready" ? "ready" : "loading", i.tiles ?? "");
  return { feed, facts, loading, problem: lost ? "failed" : problem, again: ask.again, captured: data?.from === "capture", species, chosen, toggle, only, all,
           pentad, today, year, setPentad, playing, setPlaying };
}

/** The value, but changed at most every `ms` while it keeps moving — the last change always lands. */
function useThrottled<T>(v: T, ms: number): T {
  const [out, setOut] = useState(v);
  const last = useRef(0);
  useEffect(() => {
    const wait = last.current + ms - clockNow();
    if (wait <= 0) { last.current = clockNow(); setOut(v); return; }
    const t = setTimeout(() => { last.current = clockNow(); setOut(v); }, wait);
    return () => clearTimeout(t);
  }, [v, ms]);
  return out;
}
