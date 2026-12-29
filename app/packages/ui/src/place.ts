/**
 * (T369, owner 2026-11-03) A LINK ADDRESSES A PLACE ON THE WATER, NOT A PART NUMBER. `part=N` is an index into one
 * release's parts, and a re-split moves it; a place — the FWA stream key and a distance along it (`@app/data`
 * `StreamPlace`) — is FWA's and does not. So a link carries the place the frame is on, made here from the release the
 * app holds, and a link opened is resolved here, in the release the app holds then: the section whose span holds the
 * distance → its water (named or not) → its part. Pure and offline: release reads only, no tiles, no
 * geometry. Inside the app the frame keeps its part index (one release); only the address carries the place.
 *
 * `@app/ui/place`, never the `@app/ui` barrel. Links are the web's (its address bar, `.web.ts`); the phone reads the same
 * places to carry an open unnamed reach across a data update (T386, owner 2026-11-04: `carry.ts`; `lines` phone-held).
 *
 * UNIVERSAL: a named stream's part (the middle of its longest run), an UNNAMED reach (the tapped section's
 * middle; no item), a stream water of one part (no place: the item says it all), a lake and a split lake's closure
 * area (no place: the area's item id is the address — lakes have no route measure).
 *
 * (T388, owner 2026-11-04) A NAMED WATER NEVER FETCHES `lines` (1.2 MB gz). Its places come from the water file's own
 * `part_line` (`@app/data` `PartLine`: each part's stream as runs on its blue lines), which rides in the `water-<region>`
 * slice the page already reads:
 *
 *   writing    the place of a part is the middle of its LONGEST run — a real point on the part's own stream (a side
 *              channel is shorter than the main stem), strictly inside it, so this release resolves it back to the
 *              same part. A tapped frame on a named water says its part's place too (the tap's own point is `here=`,
 *              unchanged). One part: no place (the item is enough).
 *   opening    a named link (`regs=<item>` + blk + m) opens the part of THAT water whose run holds (blk, m); none does:
 *              the "place not on this map" notice (T369 D9) — never a guess, never another water. A tapped link
 *              reopens the tap on the part's midpoint section, at the link's `here=` point.
 *   unnamed    unchanged: the tapped section's middle from `lines`, fetched only when an unnamed reach is on screen or a
 *              link to one is opened.
 */
import { bcNow, mergeNav, reported, reportFailure } from "@app/core";
import type { ItemId, SectionId, WaterSource } from "@app/data";
import { loadRawWaterGroup, outsideBc, partInBc, type GroupStore, type PartLine, type RegsReads } from "@app/data/regs";
import type { ReleaseLoader } from "@app/data/release";
import { CUT_PLACE_NEAR_M, lineMid, openLineReads, type LineReads, type StreamPlace } from "@app/data/regs/place";
import { waterOfStart, type WaterAsk } from "./openAsk";
import { openGauge, openGaugeHome, openWater, waterOfSection, type GaugeHomeOf, type Landing } from "./openWater";
import { HOME, reduce, waterFrame, type Route, type RouteAction, type WaterFrame } from "./route";
import { salmonKeyOf } from "./salmonKey";
import { routeSearch, type AddressState, type StartLink } from "./startLink";

export type { StreamPlace };
/** The regs reads a place is made from: the water's parts and (T388) its part runs. */
type WaterReads = Pick<RegsReads, "itemOrd" | "parts" | "navRows" | "sectionPart" | "partLines" | "siblingOrds" | "item">;
/** The open release's regs reads + its `lines` reads (`@app/data/regs/place` `openLineReads`). */
export type PlaceReads = WaterReads & LineReads & {
  /** (T1651) How many entries the water's Map lists for `item` (`entriesShown`): what an angler can pick from. */
  entriesShown(item: ItemId): Promise<number>;
};

/** The place reads of an open release: its regs store's, and its `lines` file (opened the first time a place needs it:
 *  an unnamed reach). */
export function placeReads(store: WaterReads & GroupStore, loader: Pick<ReleaseLoader, "manifest" | "db" | "shippedSalmon" | "regionsOf">): PlaceReads {
  return { itemOrd: (i) => store.itemOrd(i), parts: (o) => store.parts(o), navRows: (o) => store.navRows(o),
           sectionPart: (o, h) => store.sectionPart(o, h), partLines: (o) => store.partLines(o),
           siblingOrds: (o) => store.siblingOrds(o), item: (o) => store.item(o),
           entriesShown: (i) => entriesShown(store, loader, i), ...openLineReads(loader) };
}

/**
 * (T1651, for T1140's rule) HOW MANY ENTRIES THE MAP LISTS FOR `item`: its group joined as the screens join it (`mergeNav` over
 * `salmonKeyOf`, as `waterMap.ts` `useMapEntries`). The release cuts a river where its salmon may differ; where they
 * read alike the screen shows ONE part, so a count of the release's parts said "several" of a river its own page calls one
 * (the Vedder). The salmon is read only when it can change the answer: a water that stays apart with every salmon reading alike
 * is several already. A salmon read that fails is reported and nothing joins, as on the screen.
 *
 * THE RELEASE'S OWN SALMON, never the live DFO feed: a start would wait for that fetch (30 s on a stalled line) before the
 * page is drawn, where the page itself draws without it (T1049). So while a live notice splits a river the release reads as
 * one, its link still opens its Regulations, whose head then names the part and the others.
 */
async function entriesShown(store: GroupStore & WaterReads, loader: Pick<ReleaseLoader, "shippedSalmon" | "regionsOf">, item: ItemId): Promise<number> {
  const raw = await loadRawWaterGroup(store, item);
  const count = (key: ((sid: number) => string) | null) => mergeNav(raw, key).parts.filter((p) => p.item === item).length;
  const fewest = count(() => "");
  if (fewest > 1) return fewest;
  let key: ((sid: number) => string) | null = null;
  try { key = await salmonKeyOf({ salmon: (r) => loader.shippedSalmon(r), regionsOf: (a) => loader.regionsOf(a) }, store, item); } catch (e) { reportFailure(e); }
  return count(key);
}
/** What a section's water is asked of (`openWater.ts` `waterOfSection`, the map tap's own resolver: one rule for both). */
export type ItemFor = Pick<WaterSource, "itemForSection">;

/** The middle of the first of `sids` that is a stream section (a lake's handle has no line); null: none is. Throws when
 *  the release has no lines at all: the frame needs a place the release cannot give (said, never hidden). */
async function midOf(store: PlaceReads, sids: readonly number[]): Promise<StreamPlace | null> {
  if (!(await store.hasLines()))
    throw new Error("place: this release has no section_line, so the part on screen cannot be put in its address");
  for (const s of sids) {
    const l = await store.sectionLine(s);
    if (l) return lineMid(l);
  }
  return null;
}

/** (T388) The middle of the longest of `runs` (the first, of equal ones), in whole metres: inside it (m1 > m0 always:
 *  the pipeline writes no empty run). null: no run (a part with no stream section — a lake). */
function runsMid(runs: readonly PartLine[]): StreamPlace | null {
  let best: PartLine | null = null;
  for (const r of runs) if (!best || r.m1 - r.m0 > best.m1 - best.m0) best = r;
  return best ? { blk: best.blk, m: Math.floor((best.m0 + best.m1) / 2) } : null;
}

/**
 * THE PLACE A FRAME IS ON, for its address; null: the frame needs none (browsing, a whole water, a water of one part,
 * a lake) or the release cannot say (cut before `section_line`). A named water's comes from its `part_line` (T388: no
 * `lines` read); an unnamed reach's from `lines`.
 */
export async function placeOf(store: PlaceReads, f: WaterFrame | null): Promise<StreamPlace | null> {
  if (!f) return null;
  // an UNNAMED reach (always a tap): the tapped section's middle, from `lines`
  if (f.item === null) return f.tapSid !== null ? midOf(store, [f.tapSid]) : null;
  const ord = await store.itemOrd(f.item);
  if (ord === null) return null;
  const runs = await store.partLines(ord);
  // the frame's part: its own, or (a tap whose part is not set) the tapped section's
  const part = f.part ?? (f.tapSid !== null ? await store.sectionPart(ord, f.tapSid) : null);
  if (part === null) return null;
  if ((await store.navRows(ord)).geo.length <= 1) return null;          // one part: the item is enough
  return runsMid(runs.filter((r) => r.partIx === part));
}

/** Where a place falls in this release: the section, its water (null: an unnamed reach) and that water's part. */
export interface PlaceAt { sid: SectionId; item: ItemId | null; part: number | null }

/** THE PLACE RESOLVED in the release held, through `lines` (an unnamed reach's link, and a data update carrying one,
 *  T386); null: no section of this release spans it (or the release has no lines). */
export async function resolvePlace(store: PlaceReads, itemFor: ItemFor, p: StreamPlace): Promise<PlaceAt | null> {
  const h = await store.sectionAt(p.blk, p.m);
  if (h === null) return null;
  const sid = h as SectionId;
  const item = await waterOfSection(itemFor, sid);
  if (item === null) return { sid, item: null, part: null };
  const ord = await store.itemOrd(item);
  const part = ord === null ? null : await store.sectionPart(ord, h);
  // (T1922) on a piece outside B.C.: the nearest part in B.C.
  const own = ord === null || part === null ? part : partInBc(await store.parts(ord), part);
  if (own !== part && own !== null) return { sid: await midSidOf(store, item, ord!, own), item, part: own };
  return { sid, item, part };
}

/**
 * (T388) A NAMED LINK'S PLACE, RESOLVED in the release held without `lines`: the part of water `item` whose `part_line`
 * run holds it, and that part's midpoint section — the section a tapped link reopens on. null: no run of THAT water
 * holds it (the link's "place not on this map"), or the water is not in this release. `runs`: the water's part runs
 * (`partLines`).
 */
export async function resolvePartPlace(store: PlaceReads, item: ItemId, ord: number, runs: readonly PartLine[],
                                       p: StreamPlace): Promise<PlaceAt | null> {
  const run = runs.find((r) => r.blk === p.blk && r.m0 <= p.m && p.m < r.m1);
  if (!run) return null;
  // (T1922) an old link to a piece outside B.C. opens the nearest part in B.C.
  const part = partInBc(await store.parts(ord), run.partIx) ?? run.partIx;
  return { sid: await midSidOf(store, item, ord, part), item, part };
}

/** The midpoint section of part `part`. */
async function midSidOf(store: PlaceReads, item: ItemId, ord: number, part: number): Promise<SectionId> {
  const mid = (await store.navRows(ord)).geo.find((g) => g.partIx === part)?.midSid;
  if (mid === undefined) throw new Error(`place: ${item}'s part ${part} has no part_geo row`);
  return mid as SectionId;
}

/**
 * (T1658) THE RUN A BOUNDARY PLACE OPENS: the one that holds it, else the nearest on its stream within CUT_PLACE_NEAR_M. A dam
 * is where a stretch ENDS: it stands on the run's top metre (Revelstoke Dam) or a little past it (Duncan Dam, 122 m), with
 * a reservoir of no part above. null: no run of the water is that near.
 */
export function runAtPlace(runs: readonly PartLine[], p: StreamPlace): PartLine | null {
  const past = (r: PartLine): number => (p.m < r.m0 ? r.m0 - p.m : p.m < r.m1 ? -1 : p.m - r.m1);   // -1: the run holds it
  let best: PartLine | null = null;
  for (const r of runs)
    if (r.blk === p.blk && past(r) <= CUT_PLACE_NEAR_M && (best === null || past(r) < past(best))) best = r;
  return best;
}

/** (T1658) What a boundary place opens: the part it stands on (null: the water has one part, nothing to choose), or
 *  `missed`: the place is on no part of the water, and the reader is told. */
export interface PlacedPart { readonly part: number | null; readonly missed: boolean }

/**
 * (T927) THE PART OF A WATER A PLACE STANDS ON — a boundary place picked in search (`runAtPlace`). Missed: the water is not in
 * this release, or no part of it is near the place. `reads`: the open release's place reads, asked when a place is first
 * opened.
 */
export function placePartOf(reads: () => Promise<PlaceReads>): (item: ItemId, p: StreamPlace) => Promise<PlacedPart> {
  return async (item, p) => {
    const store = await reads();
    const ord = await store.itemOrd(item);
    // (T2100) one part as the Map lists them (T1651); an area of a split lake keeps its Map, where the others are
    if (ord !== null && ((await store.navRows(ord)).geo.length <= 1
        || ((await store.siblingOrds(ord)).length < 2 && (await store.entriesShown(item)) < 2))) return { part: null, missed: false };
    // (T1922) at the border, the part in B.C.
    const near = ord === null ? null : runAtPlace(await store.partLines(ord), p)?.partIx ?? null;
    const part = ord === null || near === null ? null : partInBc(await store.parts(ord), near);
    // (T927 review) the miss is REPORTED, as a failed read is: a boundary place search found is on its water in the
    // release it came from. (T1658) And said on screen (`OpenerOptions.placeMissed`): the water opens whole
    if (part === null)
      reportFailure(new Error(`place: ${item} ${ord === null ? "is not in this release" : `has no part near ${p.blk} @ ${p.m} m`}`));
    return { part, missed: part === null };
  };
}

/** Where a link's place falls: on the link's own water through its `part_line` (T388), or — an unnamed reach's link —
 *  through `lines` (`resolvePlace`). A named link whose water this release does not hold: nowhere (its notice), never
 *  another water. */
export async function placeIn(store: PlaceReads, itemFor: ItemFor, item: ItemId | null, p: StreamPlace): Promise<PlaceAt | null> {
  if (item === null) return resolvePlace(store, itemFor, p);
  const ord = await store.itemOrd(item);
  if (ord === null) return null;
  return resolvePartPlace(store, item, ord, await store.partLines(ord), p);
}

/**
 * (T369) THE ADDRESS, MADE FROM THE RELEASE: `routeSearch` with the frame's place. The one function the web's address
 * bar and the tests' reload both call. A frame that needs a place the release cannot give (a release cut before
 * `section_line`) is reported, not hidden (`onMissing`), and addressed without one (its reload opens the whole water).
 */
export async function linkSearch(store: PlaceReads | null, r: Route, current = "",
                                 onMissing?: (e: Error) => void, extra: AddressState | null = null,
                                 now: Date = bcNow()): Promise<string> {
  let place: StreamPlace | null = null, several = false, part: number | null = null;
  if (store) {
    const f = waterFrame(r);
    try {
      place = await placeOf(store, f);
      // (T1651) by the release's own parts, not the screen's joined ones: where the join changes (a salmon read that fails, a
      // new release) a reload still comes back to Regulations
      // (T1140 review) a water of several parts: its Regulations with no place is written `view=regs` (a plain link lands on its Map)
      if (f?.item && f.view === "regs" && !place) several = await severalParts(store, f.item);
      // (T1703) a part whose every section lies in a river's polygon has no line to name a place on: its number is said (read back
      // and checked against the water's parts, `landWater`), or a reload opened the water's first part
      if (f?.item && !place && f.part !== null && (await severalParts(store, f.item))) part = f.part;
    }
    catch (e) { onMissing?.(e instanceof Error ? e : new Error(String(e))); }
  }
  return routeSearch(r, current, place, extra, now, several, part);
}

/** (T369) A web start link placed in the open release (`landWater`): the route the app starts on. A place that cannot be read throws. */
export async function resolveStartLink(link: StartLink, store: PlaceReads, itemFor: ItemFor, gaugeHome?: GaugeHomeOf): Promise<StartLink> {
  const w = waterOfStart(link);
  if (!w) return link;
  const at = await landWater(w, store, itemFor, gaugeHome);
  // (T1194) a gauge's own page stands over the Conditions map
  const from = at.action?.type === "openGauge" ? reduce(HOME, { type: "tab", tab: "conditions" }) : HOME;
  return { ...link, place: null, tap: null, route: at.action ? reduce(from, at.action) : link.route, regs: at.paged ? link.regs : null,
           arrive: at.arrive ?? link.arrive, ...(at.missed ? { notice: "place-gone" as const } : {}) };
}

/**
 * (T1794) WHERE A WATER'S ASK LANDS in the release held, for the web's start link, the phone's link, an alert, a notice in the bell and the place
 * a restart left: the ONE rule.
 *
 *   a place (T369)     the part that holds it, on the ask's view; on no part of this release: the water whole, and `missed`
 *   a gauge (T1683)    the section it stands on, unless the ask names another part: then that part, whose card shows the gauge if it lists it.
 *                      One that RANG (T1698) and stands on another water, or that no card lists: its own page
 *   a notice (T1698)   the Regulations page of the first part it covers, which has it in full (T1768); all of them, or not known: as any
 *   a part (T1609)     that part, checked against the water's own; one that is not there is reported, and the water opens without it
 *   a plain link       a water of several parts: its Map, the list of parts open (T1140); of one: that part
 *
 * An old link to a lake the book splits (T1703) opens the list of its halves; one to its Facts, the first half's (T200). A read that fails throws: the caller says what it opens then.
 */
export async function landWater(w: WaterAsk, store: PlaceReads, itemFor: ItemFor, gaugeHome?: GaugeHomeOf): Promise<Landing> {
  const { item, view, gauge } = w;
  const on = (action: RouteAction | null, o: Partial<Landing> = {}): Landing => ({ action, missed: false, paged: true, arrive: item, ...o });
  const home = gauge && (w.part ?? null) === null && gaugeHome ? await gaugeHome(gauge).catch(reported(null)) : null;
  const here = home !== null && home.item === item ? home : null;
  if (w.rang && gauge) return on(here ? openGaugeHome(here) : openGauge(gauge));
  if (w.place) {
    const at = await placeIn(store, itemFor, item, w.place);
    if (here && (!at || at.part === here.part)) return on(openGaugeHome(here));
    if (!at) {
      const lost = w.missedView ?? view;
      // (T2096) a water this release does not have: its page says that, so nothing is said of a place on it
      return on(item === null ? null : openWater({ item, view: lost, whole: lost === "map" }), { missed: item === null || (await store.itemOrd(item)) !== null });
    }
    // (T369 D5) a tapped frame's link reopens the tap: the section the place falls on, and the point it named
    if (at.item === null) return on(openWater({ item: null, tapSid: at.sid, at: w.tap?.at ?? null, view }), { arrive: null });
    // (T1683) a gauge on ANOTHER part is no tap: a tap with a gauge says "at that gauge's section" (`routeSearch`)
    return on(openWater({ item: at.item, part: at.part, view, whole: view === "map" && (at.part === null || !!w.whole),
                          ...(gauge ? { gauge } : w.tap ? { tapSid: at.sid, at: w.tap.at } : {}) }), { arrive: at.item });
  }
  if (item === null) return on(null);
  if (here) return on(openGaugeHome(here));
  // (T1703) the lake itself has no rules, its halves do, and none is picked for the angler
  const halves = await halvesOf(store, item);
  // (T200) its Facts are the whole lake's on every half (`useItemFacts`), so an ask for them, a stocking alert's, opens them
  if (halves && view === "info") return landWater({ ...w, item: halves, part: null }, store, itemFor, gaugeHome);
  if (halves) return on(openWater({ item: halves, view: "map", parts: true }), { paged: false, arrive: halves });
  const asked = (part: number | null = null, more: Partial<Parameters<typeof openWater>[0]> = {}) =>
    on(openWater({ item, part, view, ...(gauge ? { gauge } : {}), ...more }));
  if (w.covers) {
    const parts = await w.covers().catch(reported(null));
    return asked(parts?.[0] ?? null);
  }
  const ord = await store.itemOrd(item);
  if (typeof w.part === "number") {
    const all = ord === null ? null : await store.parts(ord), n = all?.length ?? null;
    // (T1922) an old link to a piece outside B.C. opens the nearest part in B.C.
    if (all && n !== null && w.part < n) return asked(partInBc(all, w.part) ?? w.part);
    reportFailure(new Error(`link: part=${w.part} but ${item} has ${n ?? "no"} part(s): opened without a part`));
    return asked();
  }
  if (w.whole) return asked(null, { whole: true });
  const parts = ord === null ? [] : await liveParts(store, ord);
  if (parts.length === 1) {
    // (T369 D5) a tapped lake (no line, no place), or (T388) a tapped stream of one part: the tap reopens on the part's midpoint section
    if (!w.tap || ord === null) return asked(parts[0]!.partIx);
    const sid = (await store.navRows(ord)).geo.find((g) => g.partIx === parts[0]!.partIx)?.midSid;
    if (sid === undefined) throw new Error(`place: ${item}'s part ${parts[0]!.partIx} has no part_geo row`);
    return asked(parts[0]!.partIx, { tapSid: sid as SectionId, at: w.tap.at });
  }
  // (T1651) parts the screen joins into one are one part: the link opens as it asks, on its Regulations
  if (w.plain && (await plainLandsOnMap(store, item))) return on(openWater({ item, view: "map", parts: true }), { paged: false });
  return asked();   // (T747) its Map on the part its bar names, not whole
}

/** Whether the release holds `item` in several parts (`liveParts`), joined on the screen or not. */
async function severalParts(store: Pick<PlaceReads, "itemOrd" | "parts">, item: ItemId): Promise<boolean> {
  const ord = await store.itemOrd(item);
  return ord !== null && (await liveParts(store, ord)).length > 1;
}

/** (T1703) The first area with parts of the lake `item`, when the lake itself has none; null: `item` has parts, or is in no such group. */
async function halvesOf(store: PlaceReads, item: ItemId): Promise<ItemId | null> {
  const ord = await store.itemOrd(item);
  if (ord === null || (await store.parts(ord)).length) return null;
  for (const o of await store.siblingOrds(ord))
    if (o !== ord && (await store.parts(o)).length) return (await store.item(o)).id as ItemId;
  return null;
}

/** The parts of a water an angler picks from (its tidal parts are not the book's, T1922: nor its pieces outside B.C.): the one reading
 *  of "how many parts". */
export async function liveParts(store: Pick<PlaceReads, "parts">, ord: number) {
  return (await store.parts(ord)).filter((p) => !p.tidal && !outsideBc(p));
}

/**
 * (T1140, owner 2026-12-16 "B: first part + list") WHETHER A PLAIN LINK TO `item` LANDS ON ITS MAP: a water of several
 * parts does (the list of parts open); one part (T1651: as the Map lists them, `entriesShown`), or a water the release does
 * not hold, opens as the link asks (owner 2026-11-25: "if it is a single part then it could open regulations directly"). Asked
 * by `landWater`, for the web and the phone alike.
 */
export async function plainLandsOnMap(store: Pick<PlaceReads, "itemOrd" | "parts" | "entriesShown">, item: ItemId): Promise<boolean> {
  return (await severalParts(store, item)) && (await store.entriesShown(item)) > 1;
}
