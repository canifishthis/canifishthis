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
import { openGaugeHome, openWater, waterOfSection, type GaugeHomeOf } from "./openWater";
import { HOME, reduce, waterFrame, type Route, type WaterFrame } from "./route";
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
    if (ord !== null && (await store.navRows(ord)).geo.length <= 1) return { part: null, missed: false };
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
      // and checked against the water's parts, `ownPart`), or a reload opened the water's first part
      if (f?.item && !place && f.part !== null && (await severalParts(store, f.item))) part = f.part;
    }
    catch (e) { onMissing?.(e instanceof Error ? e : new Error(String(e))); }
  }
  return routeSearch(r, current, place, extra, now, several, part);
}

/**
 * (T369) THE LINK'S PLACE, RESOLVED in the release held (`resolvePlace`): the water and part it falls on there, opened
 * the one way (`openWater`) at the link's view. A place this release does not hold opens the link's water whole (or,
 * for a place alone, the map) and says so. A water named with no place, no part and not whole is a water whose address
 * needs no place — one of one part (a lake, a split lake's closure area): it opens at that part.
 *
 * (T1683) A link that names a GAUGE opens at the section the gauge stands on (`gaugeHome`), unless it names another part of the
 * water: then that part opens, and its card shows the gauge if it lists it.
 */
export async function resolveStartLink(link: StartLink, store: PlaceReads, itemFor: ItemFor, gaugeHome?: GaugeHomeOf): Promise<StartLink> {
  const named = waterFrame(link.route), gauge = named?.gauge;
  const home = gauge && named.part === null && gaugeHome ? await gaugeHome(gauge).catch(reported(null)) : null;
  const atGauge = home && home.item === named?.item
    ? (): StartLink => ({ ...link, place: null, tap: null,
        route: reduce(home.listed ? HOME : reduce(HOME, { type: "tab", tab: "conditions" }), openGaugeHome(home)) }) : null;
  if (!link.place) return atGauge ? atGauge() : ownPart(link, store);
  const view = link.place.view;
  const at = await placeIn(store, itemFor, named?.item ?? null, link.place);
  if (atGauge && (!at || at.part === home!.part)) return atGauge();
  if (!at) {
    const f = waterFrame(link.route);
    return { ...link, place: null, tap: null, notice: "place-gone",
             route: f?.item ? reduce(HOME, openWater({ item: f.item, view, whole: view === "map" })) : link.route };
  }
  // (T369 D5) a tapped frame's link reopens the tap: the section the place falls on, and the point it named
  const tap = link.tap ? { tapSid: at.sid, at: link.tap.at } : {};
  const route = reduce(HOME, openWater(at.item === null
    ? { item: null, tapSid: at.sid, at: link.tap?.at ?? null, view }
    : { item: at.item, part: at.part, view,
        // (T369 D7) ⤢ is in the address (`whole=1`): the frame comes back whole, on its part
        // (T1683) a gauge on ANOTHER part is no tap: a tap with a gauge says "at that gauge's section" (`routeSearch`)
        ...(gauge ? { gauge } : tap), whole: view === "map" && (at.part === null || !!waterFrame(link.route)?.whole) }));
  return { ...link, route, place: null, tap: null, arrive: at.item ?? link.arrive };
}


/** (T369) A link naming a water alone: a water of one part opens at it; any other — a multi-part water whose link has
 *  no place (a release cut before `section_line` made it) — as it asks, its Map on its frame's part (T747: not whole). */
async function ownPart(link: StartLink, store: PlaceReads): Promise<StartLink> {
  const f = waterFrame(link.route);
  const halves = f?.item ? await halvesOf(store, f.item) : null;
  // (T1703) an old link to a lake the book splits: the lake itself has no rules, its halves do. No half is picked for the angler:
  // the Map opens with the list of them, as a plain link to a water of several parts does
  if (halves) {
    const { partKey: _gone, ...rest } = link;
    return { ...rest, regs: null, tap: null, arrive: halves, route: reduce(HOME, openWater({ item: halves, view: "map", parts: true })) };
  }
  // (T1609) a link's `part=` is checked against the water's own parts, as the phone's is (`waterOpener` `item`, T1034): a part that
  // is not there is said (reported) and the water opens without it, on the link's view
  if (f && f.item !== null && link.partKey !== undefined && f.part === link.partKey) {
    const ord = await store.itemOrd(f.item);
    const all = ord === null ? null : await store.parts(ord), n = all?.length ?? null;
    if (all && n !== null && link.partKey < n) {
      // (T1922) an old link to a piece outside B.C. opens the nearest part in B.C.
      const own = partInBc(all, link.partKey);
      return own === null || own === link.partKey ? link
        : { ...link, partKey: own, tap: null, route: reduce(HOME, openWater({ item: f.item, part: own, view: f.view, ...(f.gauge ? { gauge: f.gauge } : {}) })) };
    }
    reportFailure(new Error(`start link: part=${link.partKey} but ${f.item} has ${n ?? "no"} part(s): opened without a part`));
    const { partKey: _said, ...rest } = link;
    return { ...rest, route: reduce(HOME, openWater({ item: f.item, view: f.view, ...(f.gauge ? { gauge: f.gauge } : {}) })) };
  }
  if (!f || f.item === null || f.part !== null || f.tapSid !== null) return link;
  const view = f.view;
  if (f.whole) return link;
  const ord = await store.itemOrd(f.item);
  const parts = ord === null ? [] : await liveParts(store, ord);
  if (parts.length === 1) {
    // (T369 D5) a tapped lake (no line, no place): its one part's section, when it has one, is the tap; (T388) a tapped
    // stream of one part carries no place either: the tap reopens on its midpoint section, at `here=`
    const nav = link.tap && ord !== null ? await store.navRows(ord) : null;
    const sid = nav?.geo.find((g) => g.partIx === parts[0]!.partIx)?.midSid;
    if (nav && sid === undefined) throw new Error(`place: ${f.item}'s part ${parts[0]!.partIx} has no part_geo row`);
    const tap = sid !== undefined ? { tapSid: sid as SectionId, at: link.tap!.at } : {};
    return { ...link, tap: null, route: reduce(HOME, openWater({ item: f.item, part: parts[0]!.partIx, view, ...tap })) };
  }
  // (T1140, owner 2026-12-16 "B: first part + list") a PLAIN link to a water of several parts lands on its Map, on the
  // part the Regulations view would open, the list of parts open: every part named, one tap to the one wanted
  // (T1651) parts the screen joins into one are one part: the link opens as it asks, on its Regulations
  if (link.plain && (await plainLandsOnMap(store, f.item)))
    return { ...link, regs: null, route: reduce(HOME, openWater({ item: f.item, view: "map", parts: true })) };
  // (T747) its Map on the part its bar names (the frame's part, read as the Regulations view reads it), not whole
  return link;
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
 * not hold, opens as the link asks (owner 2026-11-25: "if it is a single part then it could open regulations directly"). The web's
 * start link (`resolveStartLink`) and the phone's app link (`waterOpener` `plainMap`) ask this one rule.
 */
export async function plainLandsOnMap(store: Pick<PlaceReads, "itemOrd" | "parts" | "entriesShown">, item: ItemId): Promise<boolean> {
  return (await severalParts(store, item)) && (await store.entriesShown(item)) > 1;
}
