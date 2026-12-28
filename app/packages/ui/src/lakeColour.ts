/**
 * HOW THE LAKE MODES' VALUES REACH THE MAP (owner 2026-10-21: stocked lakes and the depth colouring go through the one
 * colouring pathway, and update from data alone). The release's `lake-facts` file (`WaterSource.lakeFacts`) says, per lake
 * section, whether it was surveyed and when it was last stocked; the web map's colouring engine labels each tile's lakes
 * with them as the tile arrives (`MapProps.lakes`: the `survey` and `stocked` channels) — the same per-tile path as the
 * day's status and the Conditions standings, so a new release recolours the lakes with no tile change.
 *
 * Handed over for every lake mode once the file is read, not only while Stocked or Depth is chosen: the labels are a few
 * thousand lakes, and switching the mode is then one paint change — no relabel, no clear of the other channels. (T1269)
 * The file is READ only when someone could look at it (`wantsLakeFacts`: the Layers sheet open, or a kept lake colouring):
 * a fresh start asks the release for nothing.
 * Only on a PROVEN PAIR (a handle means a section only with its own tiles); both renderers label per tile (T74).
 *
 * (T1269) The release's `lake-facts` carries survey values (the lakes whose depth lines are drawn), no stocking yet (T200):
 * the layers menu greys a mode with no values (`lakeModesReady`, read by the layer registry's availability). When a release carries them, the modes enable themselves —
 * no app change. Where the map is handed nothing (off a proven pair), they stay grey: a mode the map cannot colour is
 * not offered.
 */
import { useMemo, useRef } from "react";
import { dayNumber, type LakeFacts } from "@app/core";
import type { WaterSource } from "@app/data";
import { useAskAgain } from "./askAgain";
import { useAsync } from "./async";
import { sameFacts, sourceKey } from "./conditionsColour";

/** What the map is handed (`MapProps.lakes`): the release's facts, and today as a day number (the stocked bands). */
export interface LakeFeedVM {
  readonly facts: LakeFacts;
  readonly day: number;
}

/**
 * WHERE THE LAKE FILE STANDS — each a different thing to say (no silent fallbacks):
 *   `unpaired`  the map is not on a proven pair: nothing is read, nothing is coloured (the modes stay "No data yet");
 *   `idle`      paired, and nobody has looked yet (the Layers sheet never opened): nothing has been asked of the release;
 *   `loading`   asked, not answered yet: the sheet says "Checking", never "No data yet";
 *   `none`      the release ships no lake file: the one legitimate "No data yet";
 *   `failed`    the file is there and could not be read (malformed, or built for other handles): a fault, said as one;
 *   `ready`     read.
 */
export type LakeFile = "unpaired" | "idle" | "loading" | "none" | "failed" | "ready";

export interface LakeColour {
  /** What the map is handed; null until `ready`. */
  readonly feed: LakeFeedVM | null;
  readonly file: LakeFile;
  /** (T1682) ask for a file that failed again (Try again) */
  readonly again: () => void;
}

/**
 * THE ONE LOAD PATH (web and phone: both run the one Shell, so both come through here). `wanted` is "someone could look":
 * the Layers sheet is open, the kept choice is a lake colouring (`wantsLakeFacts`), or the Info map is open (its Depth segment). It latches: once asked, the file
 * stays read for the run, so closing the sheet does not unpaint a chosen colouring.
 */
export function useLakeColour(i: { source: WaterSource; paired: boolean; today: Date; wanted: boolean }): LakeColour {
  const asked = useRef(false);
  if (i.wanted) asked.current = true;
  const on = i.paired && asked.current;
  const ask = useAskAgain();
  const tries = ask.n ? `#${ask.n}` : "", same = sameFacts("lakefacts", i.source);
  const facts = useAsync(() => i.source.lakeFacts(), `lakefacts:${sourceKey(i.source)}${tries}`, on, same && `${same}${tries}`);
  ask.watch(facts.state === "failed");
  const f = on && facts.state === "ready" ? facts.value : null;
  const day = dayNumber(i.today);
  const feed = useMemo(() => (f ? { facts: f, day } : null), [f, day]);
  const file: LakeFile = !i.paired ? "unpaired" : !on ? "idle" : facts.state === "failed" ? "failed"
    : facts.state === "loading" ? "loading" : facts.value === null ? "none" : "ready";
  return useMemo(() => ({ feed, file, again: ask.again }), [feed, file, ask.again]);
}

/** What the layer registry is told about the file's state (`LayerFacts.lakeFile`): only the two that change the words. */
export function lakeFileState(file: LakeFile): "loading" | "failed" | undefined {
  return file === "failed" ? "failed" : file === "loading" || file === "idle" ? "loading" : undefined;
}

/** (T1269) "This release has depth tint data": the one plain selector the Info picker's Depth segment will read. */
export function releaseHasDepthTint(c: Pick<LakeColour, "feed">): boolean {
  return (c.feed?.facts.surveyed ?? 0) > 0;
}

/** Whether the Layers sheet's lake colouring (Stocked) has values to colour by (the sheet greys it when not). Depth is no Layers colouring (T1288): `releaseHasDepthTint`. */
export interface LakeModesReady {
  readonly stocked: boolean;
}

/** The gate: a mode is on only while the map is handed values for it — a release that carries none leaves it grey. */
export function lakeModesReady(feed: LakeFeedVM | null): LakeModesReady {
  return { stocked: (feed?.facts.stocked ?? 0) > 0 };
}

/** What the layer registry reads (`@app/core` LayerFacts.carries): a release carrying stocking values. */
export function lakeValuesCarried(r: LakeModesReady): { stocked: boolean } {
  return { stocked: r.stocked };
}
