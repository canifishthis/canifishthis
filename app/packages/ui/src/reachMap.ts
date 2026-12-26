/**
 * (T1545, owner 2026-12-13 "A: Map tab for unnamed") THE MAP OF AN UNNAMED REACH: the same water map a named water has
 * (`useWaterMap` / `WaterMapView`), over a group of ONE part holding the one tapped section. The release has no water for it,
 * so the group is made here: its key is the reach's durable PLACE (`place:<blk>:<m>`, AGENTS rule 5: never a section id), its
 * box the tap point and the section's own length (the same box the corridor read uses), its name the Regulations page's
 * ("Unnamed stream · Region 2"). `@app/ui/reachMap`, as `@app/ui/place`: it reads the open release's `lines`.
 */
import { reportFailure, shareUrl, waterGroup, type Bbox, type WaterGroup } from "@app/core";
import type { SectionId } from "@app/data";
import type { RegsLoader, RegsStore } from "@app/data/regs";
import { LINE_OPEN, type StreamPlace } from "@app/data/regs/place";
import type { ReleaseLoader } from "@app/data/release";
import { useAsync, type Async } from "./async";
import { placeOf, placeReads } from "./place";
import { useRegsStore } from "./regs";
import type { LatLon } from "./route";

/** An open section (no length shipped) is looked for this far round the tap, metres. */
const OPEN_REACH_M = 25_000;

/** The box a section's lines are read in: the tap point and the section's own length (it cannot run further from it). */
export function reachBox(at: LatLon, spanM: number | null): [number, number, number, number] {
  const r = spanM ?? OPEN_REACH_M;
  const dLat = r / 110_540, dLon = r / (111_320 * Math.cos((at.lat * Math.PI) / 180));
  return [at.lon - dLon, at.lat - dLat, at.lon + dLon, at.lat + dLat];
}

/** The key an unnamed reach is kept under: its durable place, never a section id. */
export const reachKey = (p: StreamPlace): string => `place:${p.blk}:${p.m}`;

/** An unnamed section's durable place and its length in metres (null: open), from the release's `lines`; null: no place. */
export async function reachPlace(store: RegsStore, loader: Pick<ReleaseLoader, "manifest" | "db" | "shippedSalmon" | "regionsOf">, sid: SectionId):
  Promise<{ place: StreamPlace; spanM: number | null } | null> {
  const reads = placeReads(store, loader);
  const place = await placeOf(reads, { item: null, part: null, tapSid: sid, at: null, view: "regs" });
  const line = place ? await reads.sectionLine(sid) : null;
  return place ? { place, spanM: line && line.to !== LINE_OPEN ? line.to - line.from : null } : null;
}

/** The group of one part: the reach's one section (pure; `ends` is the release's, for the part names). */
export function reachGroup(r: { key: string; name: string; sid: number; box: Bbox; ends: WaterGroup["ends"] }): WaterGroup {
  const mid: [number, number] = [(r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2];
  return waterGroup([{
    ord: -1, item: r.key, name: r.name, kind: "stream",
    parts: [{ partIx: 0, label: r.name, lo: null, hi: null, grp: 0, run: 0 }], tidal: [],
    geo: [{ partIx: 0, box: r.box, mid }], marks: [], sections: [{ sid: r.sid, partIx: 0 }], exit: null,
    continuesAs: null, continuesFrom: null }], r.ends);
}

/**
 * The reach's group for the map; `wanted` false (a named water, or no tap): none, nothing read. A reach with no tap point has no
 * frame (the map says it is unavailable, as a part with no box).
 */
export function useReachGroup(store: RegsStore | null, loader: Pick<ReleaseLoader, "manifest" | "db" | "shippedSalmon" | "regionsOf"> | null,
                              sid: SectionId | null, at: LatLon | null, wanted: boolean): Async<WaterGroup | null> {
  const on = wanted && !!store && !!loader && sid !== null;
  const key = `reach-group:${sid ?? ""}:${at ? `${at.lat},${at.lon}` : ""}`;
  const r = useAsync(async () => {
    if (!store || !loader || sid === null || !at) return { key, g: null as WaterGroup | null };
    const [p, name, statics] = await Promise.all([reachPlace(store, loader, sid), store.unnamedName(sid), store.statics()]);
    // no place, or no name (outside B.C.: no regulations to answer): no map, said unavailable
    if (!p || name === null) return { key, g: null };
    return { key, g: reachGroup({ key: reachKey(p.place), name, sid, box: reachBox(at, p.spanM), ends: statics.ends }) };
  }, key, on);
  if (!wanted) return { state: "ready", value: null, error: null };
  if (r.state !== "ready") return r.state === "failed" ? r : { state: "loading", value: null, error: null };
  return r.value.key === key ? { state: "ready", value: r.value.g, error: null } : { state: "loading", value: null, error: null };
}

/** what the link is read through: the regs store's loader, and the salmon file's name */
export type ReachLoader = RegsLoader & Pick<ReleaseLoader, "shippedSalmon">;

/**
 * (T1926, bug r77-choices-3) THE LINK OF THE UNNAMED REACH A REPORT IS ABOUT, as the page's own address writes it (`/?blk=…&m=…`): the
 * report said "Unnamed stream · Region 6" and nothing found the creek again. `sid` null (a named water, or no report open): nothing is
 * read. A place that cannot be read is reported and the report goes without it.
 */
export function useReachLink(loader: ReachLoader | null, sid: SectionId | null): string | null {
  const store = useRegsStore(sid !== null ? loader : null);
  const st = store.value ?? null;
  const r = useAsync(async () => {
    if (!st || !loader || sid === null) return null;
    try {
      const p = await reachPlace(st, loader, sid);
      return p ? { sid, link: shareUrl(`?blk=${p.place.blk}&m=${p.place.m}`) } : null;
    } catch (e) { reportFailure(e); return null; }
  }, `reach-link:${loader?.release ?? ""}:${sid ?? ""}:${st ? "store" : "none"}`, sid !== null && store.state === "ready");
  return r.state === "ready" && r.value?.sid === sid ? r.value.link : null;
}
