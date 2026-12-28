/**
 * THE WATER MAP'S GROUP (P15): a water's parts, boundaries, section ids and mouth, read from the release through the
 * regs store's keyed reads (`navRows` — with `water_continue`, the stream it goes on as or from —, `siblingOrds`, `item`,
 * `parts`) and put in order by `@app/core` `waterGroup` —
 * the navigation is core's, over this stored graph. No geometry is read: the tiles draw the water; the release says
 * which sections are which part, and where each part's box is.
 */
import { geoBounds, kmSpans, mergeNav, waterGroup, type AreasTable, type Bbox, type ItemNavRows, type WaterGroup } from "@app/core";
import type { PartRow, RegsReads } from "./reads";
import { RegsInputsError } from "./inputs";

/**
 * (T1922, owner 2026-12-24: "should have no outside bc lines or cards for them or way to select them") A PIECE OF A WATER
 * OUTSIDE B.C.: no answers key and not tidal. The release keeps it at its part index; no screen lists it, names it or opens it.
 */
export const outsideBc = (p: Pick<PartRow, "akey" | "tidal">): boolean => p.akey === null && !p.tidal;

/** (T1922) The part to open for `part` (an old link, a saved place, a gauge): itself, or, for a piece outside B.C., the nearest part
 *  in B.C. on the water's one line (the one above it first, as the water comes from there). null: the water has none, or no such part. */
export function partInBc(parts: readonly Pick<PartRow, "partIx" | "akey" | "tidal">[], part: number): number | null {
  const own = parts.find((p) => p.partIx === part);
  if (!own) return null;
  if (!outsideBc(own)) return part;
  const near = parts.filter((p) => p.akey !== null).map((p) => p.partIx)
    .sort((a, b) => Math.abs(a - part) - Math.abs(b - part) || b - a);
  return near[0] ?? null;
}

export type GroupStore = Pick<RegsReads, "itemOrd" | "siblingOrds" | "item" | "parts" | "navRows" | "statics">
  & Partial<Pick<RegsReads, "partPlaces">>;

/** One item's rows for the group. */
async function rowsOf(store: GroupStore, ord: number): Promise<{ rows: ItemNavRows; areas: AreasTable | null }> {
  const [item, parts, nav, places] = await Promise.all([store.item(ord), store.parts(ord), store.navRows(ord),
                                                        store.partPlaces ? store.partPlaces(ord) : Promise.resolve(null)]);
  // (T345) the part the mouth meets, when it is TIDAL (the receiving water's tidal cut piece, never a listed part): the
  // exit says so, and the map says the line instead of opening the receiver at a part its map does not have (the
  // Coquitlam into the Fraser's part 16 opened the Fraser on its first listed part)
  const ex = nav.exit;
  const tidal = !!ex && ex.part !== null && (await store.parts(ex.ord)).some((p) => p.partIx === ex.part && p.tidal);
  // (T1191) each part's place facts, where the release ships them (null: a release cut before `part_place`)
  // (T1191 rule 3) each part's km span, carried with the facts (an older release reads exactly as before)
  const spans = kmSpans(parts.map((p) => ({ km: p.facts?.km ?? null, shape: places?.parts.get(p.partIx)?.shape ?? null })));
  const placeOf = (partIx: number) => {
    if (!places) return {};
    const f = places.parts.get(partIx);
    if (!f) throw new RegsInputsError(`water map: ${item.id} part ${partIx} has no place facts in a release that ships them`);
    return { place: f, km: spans[parts.findIndex((p) => p.partIx === partIx)] ?? null };
  };
  return { areas: places ? places.areas : null, rows: {
    ord, item: item.id, name: item.name, kind: item.kind,
    // (T278; owner T166 2026-10-28: no parts on tidal water) a tidal piece is never listed; `waterGroup` drops it and the
    // marks that reach it (`tidal`)
    // (T517, owner 2026-11-09) a part is named from its two end tokens (`spanName`); with none — a lake, a whole water,
    // — as its water
    // (T1922) a piece outside B.C. is no part: never listed, named or opened (`outside`)
    parts: parts.filter((p) => !p.tidal && !outsideBc(p)).map((p) => ({ partIx: p.partIx, grp: p.grp, run: p.run, akey: p.akey,
                                                       ...(p.facts ? { label: p.facts.label, lo: p.facts.lo, hi: p.facts.hi,
                                                                       // (T1140) no ends: the release's own words for it
                                                                       ...(p.facts.lo === null && p.facts.hi === null && p.facts.runs
                                                                         ? { said: p.facts.runs } : {}) }
                                                         : { label: item.name, lo: null, hi: null }),
                                                       // (T460) a side channel has no km: a fork's branch, never a skip
                                                       ...(p.facts && p.facts.km === null ? { side: true } : {}),
                                                       ...placeOf(p.partIx) })),
    tidal: parts.filter((p) => p.tidal).map((p) => p.partIx),
    outside: parts.filter(outsideBc).map((p) => p.partIx),
    geo: nav.geo, marks: nav.marks, sections: nav.sections, exit: ex && tidal ? { ...ex, tidal: true } : ex,
    continuesAs: nav.continuesAs, continuesFrom: nav.continuesFrom,
  } };
}

/** The group of the water `item` (its durable id): itself first, then a split lake's other closure areas. (T517) The
 *  parts of one run the release cut where the salmon chain changes are joined where `salmonKey` — the LIVE salmon
 *  reading, the one the map uses (`@app/ui` `useSalmonKey` / `salmonKeyOf`) — reads them alike (`@app/core` `mergeNav`);
 *  with none (null: not read, or no salmon in the release) nothing joins: every part is its own entry. */
export async function loadWaterGroup(store: GroupStore, item: string,
                                     salmonKey: ((sid: number) => string) | null = null): Promise<WaterGroup> {
  return mergeNav(await loadRawWaterGroup(store, item), salmonKey);
}

/** (T228) The group as the release cut it: every part apart (`mergeNav` joins them). */
export async function loadRawWaterGroup(store: GroupStore, item: string): Promise<WaterGroup> {
  const ord = await store.itemOrd(item);
  if (ord === null) throw new RegsInputsError(`water map: no water ${item} in the regs store`);
  const ords = await store.siblingOrds(ord);
  // (T345, one load path) the group's items in ONE order whichever of them was opened: a split lake's areas read from
  // any area are the same group, part for part and index for index (it was the opened item first, so a reload on one
  // area listed and stepped the parts in another order than a step into it from its sibling)
  const [all, statics] = await Promise.all([
    Promise.all([...new Set([ord, ...ords])].sort((a, b) => a - b).map((o) => rowsOf(store, o))), store.statics()]);
  // (T1191) the names are the place composer's only where EVERY item of the group ships the facts
  const areas = all.every((a) => a.areas) ? all[0]!.areas! : undefined;
  return waterGroup(all.map((a) => a.rows), statics.ends, areas);
}

/**
 * (T58) The ids of the water `item`'s split-lake group — a closure area's lake's areas, or the lake's own and its areas
 * — itself among them; a water with no closure areas is alone. A water the store does not hold: none. The route keeps
 * this on a frame so a water opened from inside water mode in ANOTHER area of a lake already held is that lake gone back
 * to, never stacked twice (`@app/ui` route `enter`).
 */
export async function siblingItems(store: Pick<RegsReads, "itemOrd" | "siblingOrds" | "item">,
                                   item: string): Promise<readonly string[]> {
  const ord = await store.itemOrd(item);
  if (ord === null) return [];
  const ords = await store.siblingOrds(ord);
  return Promise.all(ords.map(async (o) => (o === ord ? item : (await store.item(o)).id)));
}

/** (T688) A WHOLLY TIDAL water (or, T1687, one tidal part), as its map needs it: the water has no listed part (every piece is tidal, T278), so no group
 *  holds its frame; the release's own rows for its tidal pieces do. */
export interface TidalWater {
  readonly item: string;
  readonly name: string;
  /** the part the Regulations view opens its tidal card on: the first tidal piece */
  readonly partIx: number;
  /** the camera's frame: the union of its tidal pieces' boxes (`geoBounds`), null when none is stored */
  readonly bounds: Bbox | null;
  /** its tidal pieces' sections */
  readonly sids: readonly number[];
}

/** The water `item` as a wholly tidal water, or (T1687) its tidal part `part` on a water that has others too (a link to the
 *  Fraser's tidal reach): that part alone. Null: neither. */
export async function loadTidalWater(store: GroupStore, item: string, part: number | null = null): Promise<TidalWater | null> {
  const ord = await store.itemOrd(item);
  if (ord === null) throw new RegsInputsError(`water map: no water ${item} in the regs store`);
  const [it, parts, nav] = await Promise.all([store.item(ord), store.parts(ord), store.navRows(ord)]);
  const every = parts.filter((p) => p.tidal);
  const tidal = every.length === parts.length ? every : every.filter((p) => p.partIx === part);
  if (!tidal.length) return null;
  const ix = new Set(tidal.map((p) => p.partIx));
  return { item: it.id, name: it.name, partIx: Math.min(...ix),
           bounds: geoBounds(nav.geo.filter((g) => ix.has(g.partIx))),
           sids: nav.sections.filter((s) => ix.has(s.partIx)).map((s) => s.sid) };
}
