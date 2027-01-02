/**
 * (T1332 stage C, M2 + R3) A STREAM'S MAP CARD, as data (AGENTS 24/25: no element; the card is `@app/ui-native`
 * `StreamPinnedMap`, `RiverCard`): the water's MAIN STEM read from what the release holds — its sections (`navRows`), each one's stream
 * key and route measures (the `lines` file, `LineReads.sectionLine`; `LINE_OPEN` is an open end) and its length
 * (`partLengths`) — then core's `mainStem` and `streamMapView` over the water's facts. Nothing new is fetched beyond the
 * release's own files; a release without `lines` has no stem: the words and the list are still said, nothing is placed.
 *
 *   loading      the stem or the facts are still being read
 *   ready null   nothing to say (no reach answer, nothing along the river): no card
 *   ready model  the card: core's view, the stem (the map reads the sections' lines along it), the water's box, a key
 *   failed       a file could not be read (reported by `useAsync`)
 */
import { mainStem, streamMapView, type Stem, type StemSection, type StreamMapView, type WaterFactsOf } from "@app/core";
import type { RegsStore } from "@app/data/regs";
import { LINE_OPEN, type LineReads } from "@app/data/regs/place";
import { useMemo } from "react";
import { useAsync, type Async } from "./async";
import type { ItemFacts } from "./useWaterFacts";
import { useUnits } from "./units";

/** A store's identity within this session (a new release opens a new store): part of the read's key. */
const ids = new WeakMap<object, number>();
let nextId = 0;
const idOf = (o: object): number => { let i = ids.get(o); if (i === undefined) ids.set(o, i = ++nextId); return i; };

export interface StreamMapModel {
  readonly view: StreamMapView;
  /** the main stem, mouth first (null: not measured) */
  readonly stem: Stem | null;
  /** the water's box, [w, s, e, n] (null: the release has none): where the map frames it and reads its tiles */
  readonly box: readonly [number, number, number, number] | null;
  /** names this water's marks: the map reads their lines again only when it changes */
  readonly key: string;
}

/**
 * The water's sections as core measures a stem: those with a line; and (T1363) `polys`, those with none — the water's own
 * polygons (a canal, a wide reach), which core lists beside the stem (`mainStem`). A release without `lines`: neither.
 */
export async function stemSections(store: Pick<RegsStore, "navRows" | "partLengths">, lines: Pick<LineReads, "hasLines" | "sectionLine">,
                                   ord: number):
    Promise<{ sections: StemSection[]; polys: number[]; box: readonly [number, number, number, number] | null }> {
  const nav = await store.navRows(ord);
  const boxes = nav.geo.flatMap((g) => (g.box ? [g.box] : []));
  const box = boxes.length ? [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])),
                              Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3]))] as const : null;
  if (!(await lines.hasLines())) return { sections: [], polys: [], box };
  const lengths = new Map<number, number | null>();
  for (const ix of new Set(nav.sections.map((s) => s.partIx)))
    for (const [sid, m] of await store.partLengths(ord, ix)) lengths.set(sid, m);
  const sections: StemSection[] = [], polys: number[] = [];
  for (const s of nav.sections) {
    const l = await lines.sectionLine(s.sid);
    if (l) sections.push({ sid: s.sid, blk: l.blk, from: l.from, to: l.to === LINE_OPEN ? null : l.to, length: lengths.get(s.sid) ?? null });
    else polys.push(s.sid);
  }
  return { sections, polys, box };
}

/**
 * THE STREAM'S MAP CARD for core `item.ord` = `ord`, from the open release's regs store and `lines` (`useRegsStore`,
 * `useReleaseLines`) and the water's facts (`useWaterFacts`). `lakeName` names a lake on the stem by its ord (keep it
 * stable: the card is rebuilt when it changes). `ord`, the store or the facts absent: asks nothing.
 */
export function useStreamMap(o: {
  store: Pick<RegsStore, "navRows" | "partLengths"> | null;
  lines: Pick<LineReads, "hasLines" | "sectionLine"> | null;
  ord: number | null;
  facts: ItemFacts | null;
  lakeName: (ord: number) => string | null;
  /** (T1682) a new number asks again (`useAskAgain`) */
  retry?: number;
}): Async<StreamMapModel | null> {
  const { store, lines, ord, facts, lakeName } = o;
  const read = useAsync(async () => {
    const { sections, polys, box } = await stemSections(store!, lines ?? { hasLines: async () => false, sectionLine: async () => null }, ord!);
    return { stem: mainStem(sections, polys), box };
  }, `stream-map:${store ? idOf(store) : ""}:${lines ? idOf(lines) : "none"}:${ord}:${o.retry ?? 0}`, ord !== null && store !== null && facts !== null);
  const got = read.state === "ready" ? read.value : null;
  const units = useUnits();   // (T2016) a fall's height in feet too
  const model = useMemo((): StreamMapModel | null => {
    if (!got || ord === null) return null;
    const view = streamMapView(facts, { stem: got.stem, lakeName, units, ...(facts?.outsideKm !== undefined ? { outsideKm: facts.outsideKm } : {}) });
    // the key names the release's store too: a new release while the card is up re-reads the marks
    return view ? { view, stem: got.stem, box: got.box, key: `${store ? idOf(store) : "-"}:${ord}:${got.stem?.blk ?? "-"}` } : null;
  }, [got, facts, lakeName, ord, store, units]);
  if (ord === null || store === null || facts === null) return { state: "ready", value: null, error: null };
  if (read.state !== "ready") return read;
  return { state: "ready", value: model, error: null };
}

/**
 * The names of the lakes a stream runs through (its `stream_lakes` rows' core ords), read from core (`store.item`): the
 * name the release gives each, a blank one none ("Runs through a lake"). Each lake is asked once.
 */
export async function stemLakeNames(store: Pick<RegsStore, "item">, facts: Pick<WaterFactsOf, "stream_lakes">): Promise<ReadonlyMap<number, string>> {
  const out = new Map<number, string>();
  for (const ord of [...new Set(facts.stream_lakes.map((r) => r.lake))].sort((a, b) => a - b)) {
    const name = (await store.item(ord)).name.trim();
    if (name) out.set(ord, name);
  }
  return out;
}

/** A sync lookup over names read once: the same function for the same names, so the card is not rebuilt for nothing. */
export const lakeNameLookup = (names: ReadonlyMap<number, string>) => (ord: number): string | null => names.get(ord) ?? null;

/**
 * (T1332, M2 + R3) A WATER'S STREAM MAP CARD by its ITEM, as the Info view asks it: the release's ord of `item`
 * (`store.itemOrd`) and the names of the lakes on its stem (`stemLakeNames`), then `useStreamMap`. The card waits for
 * both, so a lake is never first "a lake" and then named. No store, item or facts: ready, no card.
 */
export function useWaterStreamMap(o: {
  store: Pick<RegsStore, "navRows" | "partLengths" | "itemOrd" | "item"> | null;
  lines: Pick<LineReads, "hasLines" | "sectionLine"> | null;
  item: string | null;
  facts: ItemFacts | null;
  retry?: number;
}): Async<StreamMapModel | null> {
  const { store, lines, item, facts } = o;
  const asked = store !== null && item !== null && facts !== null;
  const lakes = facts ? facts.stream_lakes.map((r) => r.lake).join(",") : "";
  const pre = useAsync(async () => {
    const ord = await store!.itemOrd(item!);
    return { ord, names: ord === null ? new Map<number, string>() : await stemLakeNames(store!, facts!) };
  }, `stream-water:${store ? idOf(store) : ""}:${item}:${lakes}:${o.retry ?? 0}`, asked);
  const got = pre.state === "ready" ? pre.value : null;
  const lakeName = useMemo(() => lakeNameLookup(got?.names ?? new Map()), [got]);
  const map = useStreamMap({ store, lines, ord: got?.ord ?? null, facts, lakeName, ...(o.retry !== undefined ? { retry: o.retry } : {}) });
  if (!asked) return { state: "ready", value: null, error: null };
  if (pre.state === "failed") return pre;
  if (pre.state === "loading") return pre;
  return map;
}
