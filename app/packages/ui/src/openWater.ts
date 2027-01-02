/**
 * THE ONE WAY A WATER OPENS (owner rule 2026-10-21, "one water screen, whichever map you tapped").
 *
 * A tap on the Conditions map, a tap on the Map tab, a tap on a water's own map, and any list that opens a water
 * (search, a spot, a deep path) all end here — `openWater` builds the route action, `openTap` resolves a tapped section
 * to its water (`source.itemForSection`, called nowhere else in the app) and builds it. So the same tap from either map
 * produces the same frame — the same water, part, section and point — and only `view` (which view is in front) says
 * which map it came from. That they could differ is what this file makes impossible; `openWater.test.ts` pins it, and
 * pins that nothing else in the app builds an `openWater` action or resolves a tapped section.
 *
 * AN UNNAMED REACH (no registry item — most streams) opens as a frame with `item: null` offering Regulations and
 * Conditions (T53, owner 2026-10-22: an unnamed stream is fished under its region's base and any override reaching it,
 * which the pipeline answers per section). A Map-tab tap puts Regulations in front, a Conditions-map tap Conditions —
 * the same frame either way; the water Map stays a named water's (asked for it, the frame's first view, Regulations).
 */
import { useMemo, useState } from "react";
import { reportFailure, reported } from "@app/core";
import { openProbe, type ItemId, type WaterSource, type SectionId, type StationId } from "@app/data";
import type { StreamPlace } from "@app/data/regs/place";
import type { WaterAsk } from "./openAsk";
import type { FromTown, SearchPart } from "./searchPart";
import { frameViews, type LatLon, type Route, type RouteAction, type View } from "./route";

export interface WaterOpen {
  /** The water; null for an unnamed reach (then `tapSid` is required; it offers Regulations and Conditions). */
  item: ItemId | null;
  /** The section the reader tapped, null when not opened by a tap. */
  tapSid?: SectionId | null;
  /** Where on `tapSid` the tap landed. */
  at?: LatLon | null;
  /** The part to open at (a flow into a water names one). */
  part?: number | null;
  /** The view in front: "conditions" from the Conditions map, "regs" from the Map tab and everything else. */
  view?: View;
  /** Opened from a search result: the search is consumed (route `fromSearch`) — back lands on the map. */
  fromSearch?: boolean;
  /** (T2098) Opened by a spot's Rules button (route `fromSpot`): back lands on the spot. */
  fromSpot?: boolean;
  /** (T203) With view "map": the Map opens framed on the whole water. */
  whole?: boolean;
  /** (T1516) With view "conditions": the card opens on this gauge, when the water lists it (a link's `gauge=`). */
  gauge?: StationId;
  /** (T58) The water's split-lake areas, itself among them (`siblingItems`): another area of a lake held is that lake. */
  group?: readonly ItemId[];
  /** (T1140) With view "map": the Map opens with its list of parts open (a plain link to a water of several parts). */
  parts?: boolean;
}

/**
 * THE ONE BUILDER of an `openWater` route action. The view asked for is put in front when the frame offers it, else the
 * frame's first view (`frameViews`): an unnamed reach asked for the water Map opens on its Regulations.
 */
export function openWater(o: WaterOpen): RouteAction {
  const asked = o.view ?? "regs";
  const views = frameViews({ item: o.item });
  const a: RouteAction = { type: "openWater", item: o.item, tapSid: o.tapSid ?? null, at: o.at ?? null,
                          part: o.part ?? null, view: views.includes(asked) ? asked : views[0]!,
                          ...(o.group ? { group: o.group } : {}) };
  const m = o.whole && a.view === "map" ? { ...a, whole: true }
    : o.gauge && a.view === "conditions" ? { ...a, gauge: o.gauge } : a;
  const w = o.parts && a.view === "map" ? { ...m, parts: true as const } : m;
  return o.fromSearch ? { ...w, fromSearch: true } : o.fromSpot ? { ...w, fromSpot: true } : w;
}

/**
 * (T1194) THE ONE BUILDER of an `openGauge` route action: a gauge dot's tap (the Conditions map) and a `?gauge=` link both
 * end here, so the page opened is one screen whatever the way in. Nothing else builds the action.
 */
export const openGauge = (station: StationId, how?: { /** picked from search's list (T2211) */ found?: true }): RouteAction => ({ type: "openGauge", station, ...how });

/** (T1683) Where a gauge stands on its water (`gaugeHome.ts` `gaugeHomeOf`). `listed`: the Conditions card of that section can show it. */
export interface GaugeHome { station: StationId; item: ItemId; sid: SectionId; at: LatLon | null; part: number | null; listed: boolean }
/** Null: the gauge stands on no water of this release. */
export type GaugeHomeOf = (station: string) => Promise<GaugeHome | null>;
/** (T1683) What a gauge opens: its water's Conditions at the gauge's own section, that gauge chosen; one no card lists, its own page. */
export const openGaugeHome = (h: GaugeHome): RouteAction => h.listed
  ? openWater({ item: h.item, tapSid: h.sid, at: h.at, part: h.part, view: "conditions", gauge: h.station })
  : openGauge(h.station);

/**
 * THE WATER A SECTION IS: the one place the app asks (a map tap's section here; T369, a link's PLACE resolved to its
 * section, `place.ts` `resolvePlace` — the same rule, so a link opens what a tap on that point would). Null: an unnamed
 * reach.
 */
export function waterOfSection(source: Pick<WaterSource, "itemForSection">, sid: SectionId): Promise<ItemId | null> {
  return source.itemForSection(sid);
}

/**
 * A map tap -> the route action, or null when nothing opens: the tapped section resolved to its water HERE, once.
 * `except`: the water already on screen (a tap on a water's own map changes nothing).
 */
export async function openTap(source: Pick<WaterSource, "itemForSection">, sid: SectionId, at: LatLon | null,
                              view: View, except: ItemId | null = null,
                              groupOf?: (item: ItemId) => Promise<readonly ItemId[] | undefined>,
                              partOf?: OpenerOptions["partOf"],
                              unnamed?: OpenerOptions["unnamed"],
                              outside?: OpenerOptions["outside"]): Promise<RouteAction | null> {
  const item = await waterOfSection(source, sid);
  if (item !== null && item === except) return null;
  // (T737) an unnamed reach: what its page waits on, asked now and together
  if (item === null) unnamed?.(sid);
  const [gone, group, at2] = await Promise.all([
    // (T1922, owner 2026-12-24) water outside B.C. opens nothing, asked beside the rest (T737: never before it); a failed read
    // opens it as before, and is reported
    outside ? outside(item, sid).catch(reported(false)) : false,
    item !== null && groupOf ? groupOf(item) : undefined,
    // (T369 D3) the tapped water opens AT its part: one frame for it
    // (T368) a failed read opens part-less (each view asks the same `targetFor`), and is reported
    item !== null && partOf ? partOf(item, sid).catch(reported(null)) : null]);
  if (gone) return null;
  return openWater({ item, tapSid: sid, at, view, group, ...(at2 ? { part: at2.part } : {}) });
}

/** Where a water's ask lands in the open release (`place.ts` `landWater`). */
export interface Landing {
  /** null: nothing to open (an unnamed reach whose place is not on this map) */
  readonly action: RouteAction | null;
  /** (T369) its place is not in this release: the water is opened whole */
  readonly missed: boolean;
  /** the page the ask names a start for is the one opened: false when the list of parts opens instead (T1140) */
  readonly paged: boolean;
  /** (T269, T1703) the water it opens: the map comes back framed on it */
  readonly arrive: ItemId | null;
}
/** What came of an ask. `routed` false: overtaken, gone stale, or nothing to open. */
export interface AskedOpen {
  readonly routed: boolean;
  readonly missed: "place-gone" | "place-unread" | null;
  readonly paged: boolean;
  readonly arrive: ItemId | null;
}

export interface WaterOpener {
  /**
   * A tap on a map: the section, where on it, and which view to put in front. (T716) Resolves true when the water was
   * opened, false when nothing opened (the water already on screen, or the open was overtaken or went stale).
   */
  tap(sid: SectionId, at: LatLon | null, view: View, except?: ItemId | null): Promise<boolean>;
  /**
   * (T58) "Flows into …" from a water's map: the receiving water `item`, its action built by `build` (waterMap.ts
   * `exitAction`) once the water's split-lake areas are known.
   */
  flow(item: ItemId, build: (group: readonly ItemId[] | undefined) => RouteAction): Promise<void>;
  /** A water by its id (a spot, a saved satellite area), at its own part: at once, and any open still in flight is overtaken. */
  item(item: ItemId, view?: View): void;
  /**
   * (T1794) A WATER ASKED FOR from outside its map: a link, an alert, a notice in the bell, the place a restart left. `land` finds where on
   * the river it opens. A read that fails is reported and the water opens on the view asked for, with no part (it could not be checked); a place that could not be read is said.
   */
  ask(w: WaterAsk): Promise<AskedOpen>;
  /**
   * (T1683) A gauge: its water's Conditions AT THE SECTION THE GAUGE STANDS ON, with it chosen; the gauge's own page is left first,
   * so Back is the map. False: no card can show it (or the open went stale), and the gauge's own page stays.
   */
  gauge(station: StationId): Promise<boolean>;
  /** (T1683) A water picked on a gauge's own page: at the section the gauge stands on, when it stands on that water; else as any open. */
  served(station: StationId, item: ItemId): Promise<boolean>;
  /**
   * A water picked from search's results: the search is consumed, so back lands on the map (route `fromSearch`). It
   * opens on its Map (T203), framed on its part (T747). (T1810) Of several parts: the list of parts open, on the main river's
   * first part, or the part nearest the town whose list it was picked from (`from`). (T2100, owner 2026-12-28: "any with one
   * part should go straight to regs") Of ONE part: on `view`, the tab it was searched from; with a tidal stretch beside it, its Map. Resolves true when it opened (T1929: closed while still being looked up, the search stays as it was).
   */
  searched(item: ItemId, at?: StreamPlace | null, from?: FromTown | null, view?: View): Promise<boolean>;
  /** (T2098) A saved spot's Rules button: its water's Regulations on the part nearest to the spot (`from`), a tidal one where
   *  only that reaches it; beyond the border nothing opens; back returns to the spot. */
  spotRules(item: ItemId, from: FromTown): Promise<boolean>;
  /** (T1922) Whether a tapped section (`item`: its water, null: unnamed) is outside B.C., where nothing opens; a failed read is reported: no. */
  outside(item: ItemId | null, sid: SectionId): Promise<boolean>;
  /** (T716) Drop any open still being looked up (a tap's lift whose click never came): it dispatches nothing. */
  cancel(): void;
}

/** (T1929) A tap still being looked up after this long: its page opens with the loading fish. */
export const OPENING_AFTER_MS = 500;
/** (T1929) What a page that is still being looked up shows of itself: the view it will open on. */
export interface Opening { readonly view: View }

export interface OpenerOptions {
  /**
   * (T1929, Dawson 2026-12-25 "yes": "After half a second the page opens with the swimming fish and the X to close it.") A tap or a search
   * result whose water is still being looked up after `OPENING_AFTER_MS`: told once with its view, and null when the look-up ends, however it ends.
   */
  opening?: (o: Opening | null) => void;
  /**
   * (T58) THE ROUTE NOW. An open waits on a lookup (the tapped section's water, a lake's areas); when it finishes after
   * the route has moved — the reader pressed back or ×, picked a tab, opened something else — it is STALE and dropped:
   * a slow tap never opens a water over where the reader has gone since. Of two opens in flight the later wins.
   * Absent: nothing is dropped but an open overtaken by a later one.
   */
  now?: () => Route;
  /**
   * (T58) A water's split-lake areas, itself among them (`@app/data` `siblingItems` over the regs store). Asked only in
   * water mode — the one place a frame is matched against frames held; from browse mode a water opens alone and at once.
   * A read that fails opens the water without them (as a water alone).
   */
  group?: (item: ItemId) => Promise<readonly ItemId[]>;
  /**
   * (T369 D3) The part a tapped section of a water opens at — the Regulations view's own
   * answer (`frameView.ts` `regsPartOf`). Every tapped frame then carries its part from the start, so no view adopts one
   * later and the address names it. A read that fails opens part-less (each view asks the same `targetFor`).
   */
  partOf?: (item: ItemId, sid: SectionId) => Promise<{ part: number } | null>;
  /**
   * (T737, 2026-11-15) A tap on an UNNAMED reach is known: what its page will read is asked now, together
   * (`regs.ts` `warmUnnamedPage`) — a hint, it decides nothing. Absent: nothing asked.
   */
  unnamed?: (sid: SectionId) => void;
  /** (T1922) Whether a tapped section (`item`: its water, null: an unnamed reach) is outside B.C. (`frameView.ts` `outsideTap`): the tap
   *  opens nothing. Absent: no release is open. */
  outside?: (item: ItemId | null, sid: SectionId) => Promise<boolean>;
  /**
   * (T927) The part of a water holding a PLACE on it (a boundary place picked in search: the FWA stream key and metres,
   * AGENTS 5; `place.ts` `placePartOf`). (T1658) `missed`: no part of it is near the place — the water opens whole, never
   * on another part, and `placeMissed` is told. Absent: a place opens the water as a name would.
   */
  placePart?: (item: ItemId, at: StreamPlace) => Promise<{ part: number | null; missed: boolean }>;
  /** (T1658) A picked place opened its water without its part: "gone" (no part near it), "unread" (the read failed). */
  placeMissed?: (item: ItemId, why: "gone" | "unread") => void;
  /** (T1794) Where an ask lands in the open release (`place.ts` `landWater`). Absent: no release is open, and it opens as it asks. */
  land?: (w: WaterAsk) => Promise<Landing>;
  /**
   * (T1810) Which part a water picked in search opens on, and whether its list of parts starts open (`searchPart.ts`
   * `searchPartOf`). Absent: no release is open, and it opens on its own first part.
   */
  searchPart?: (item: ItemId, from: FromTown | null) => Promise<SearchPart>;
  /** (T2098) What a saved spot's Rules button opens where no part with rules reaches the spot (`spotRules.ts` `spotOffBook`). */
  spotOff?: (item: ItemId, at: LatLon) => Promise<{ readonly part: number } | "outside" | null>;
  /**
   * (T925, from T737) A water opened by its id (a search result, a spot, a link) is known at once: what its page reads
   * beside its rules (`regs.ts` `warmWaterPage`: geo) is asked now — a hint, it decides nothing. T221's solo question did
   * this for these opens; with it gone, the opener asks it itself. Absent: nothing asked.
   */
  warm?: (item: ItemId) => void;
  /**
   * (T1683) Where a gauge stands on its water (`gaugeHome.ts`). A water opened on a gauge with no part named opens at that section.
   * Absent: no release is open, and the water opens at its own part.
   */
  gaugeHome?: GaugeHomeOf;
}

/**
 * The reader is where an open was asked from. (T1683) `closes`: search closing is no move for a link tapped with search open, which closes
 * it in the same moment it asks. (T2063) For every other open it is one: Back and the list's own Close look just like it.
 */
const stillAt = (start: Route, now: Route, closes: boolean): boolean => now === start
  || (closes && start.mode === "browse" && now.mode === "browse" && start.search && !now.search
      && start.tab === now.tab && start.spot === now.spot && start.adding === now.adding);

/** A water as it was asked for, where no release can say more: a place names no part, so the whole water; a gauge that rang, its own page. */
function openAsIs(w: WaterAsk): RouteAction | null {
  if (w.rang && w.gauge) return openGauge(w.gauge);
  if (w.item === null) return null;
  const view = w.place ? w.missedView ?? w.view : w.view;
  return openWater({ item: w.item, view, part: w.part ?? null, whole: w.place ? view === "map" : !!w.whole, ...(w.gauge ? { gauge: w.gauge } : {}) });
}

/** (T1698) A gauge's own page opens over a map, never over a water: an open water is left first. */
const leaveFor = (a: RouteAction): RouteAction | null => (a.type === "openGauge" ? { type: "close" } : null);

/** The look-ups under way: the newest one's number, whether its page is up (`opening`), and the clock that may come to that. */
interface LookUps { latest: number; shown: boolean; clock: ReturnType<typeof setTimeout> | null }
const lookUps = (): LookUps => ({ latest: 0, shown: false, clock: null });

/** The opener (`useOpenWater`'s value), React-free: what a test drives. */
export function waterOpener(source: Pick<WaterSource, "itemForSection">, go: (a: RouteAction) => void,
                            o: OpenerOptions = {}, s: LookUps = lookUps()): WaterOpener {
  const quiet = () => { if (s.clock !== null) clearTimeout(s.clock); s.clock = null; if (s.shown) { s.shown = false; o.opening?.(null); } };
  /** Ask, then dispatch what was asked for — unless a later open was asked, or the route moved, meanwhile. */
  const settle = async (ask: (groupOf: ((item: ItemId) => Promise<readonly ItemId[] | undefined>) | undefined)
                          => Promise<RouteAction | null>, first?: RouteAction | ((a: RouteAction) => RouteAction | null), view?: View, closes = false): Promise<boolean> => {
    const mine = ++s.latest;
    const start = o.now?.();
    quiet();
    if (view && o.opening) s.clock = setTimeout(() => { s.clock = null; if (o.now && start && !stillAt(start, o.now(), closes)) return; s.shown = true; o.opening!({ view }); }, OPENING_AFTER_MS);
    try { return await asked(mine, start, ask, first, closes); } finally { if (mine === s.latest) quiet(); }
  };
  const asked = async (mine: number, start: Route | undefined, ask: Parameters<typeof settle>[0], first: Parameters<typeof settle>[1], closes: boolean): Promise<boolean> => {
    const groupOf = o.group && (start === undefined || start.mode === "water")
      ? (item: ItemId) => o.group!(item).catch(reported(undefined)) : undefined;
    const a = await ask(groupOf);
    if (a === null || mine !== s.latest || (o.now && start && !stillAt(start, o.now(), closes))) return false;
    openProbe.mark("go");
    const before = typeof first === "function" ? first(a) : first;
    if (before) go(before);
    go(a);
    return true;
  };
  return {
    tap: (sid, at, view, except = null) => settle((groupOf) => openTap(source, sid, at, view, except, groupOf, o.partOf,
                                                                        o.unnamed, o.outside), undefined, view),
    flow: (item, build) => settle(async (groupOf) => build(groupOf ? await groupOf(item) : undefined)).then(() => undefined),
    // nothing to wait on
    item: (item, view = "regs") => { s.latest += 1; quiet(); o.warm?.(item); go(openWater({ item, view })); },
    ask: async (w) => {
      if (w.item !== null) o.warm?.(w.item);
      let missed: AskedOpen["missed"] = null, land: Landing | null = null;
      const find = async (): Promise<RouteAction | null> => {
        try { land = o.land ? await o.land(w) : null; if (land ? land.missed : w.place) missed = "place-gone"; }
        catch (e) { reportFailure(e); if (w.place) missed = "place-unread"; }
        return land ? land.action : openAsIs(o.land ? { ...w, part: null } : w);   // (T1034) a part that could not be checked is never opened
      };
      // no release open: nothing to wait on
      let routed: boolean;
      if (o.land) routed = await settle(find, leaveFor, undefined, true);
      else {
        s.latest += 1; quiet();
        const a = openAsIs(w), first = a && leaveFor(a);
        if (w.place) missed = "place-gone";
        if (first) go(first);
        if (a) go(a);
        routed = a !== null;
      }
      const at = land as Landing | null;
      return { routed, missed: routed || w.item === null ? missed : null, paged: at?.paged ?? true, arrive: at ? at.arrive : w.item };
    },
    gauge: (station) => settle(async () => {
      const h = await o.gaugeHome?.(station);
      if (!h?.listed) return null;
      o.warm?.(h.item);
      return openGaugeHome(h);
    }, { type: "close" }),
    served: (station, item) => settle(async () => {
      o.warm?.(item);
      const h = await o.gaugeHome?.(station).catch(reported(null));
      return openWater(h?.item === item ? { item, tapSid: h.sid, at: h.at, part: h.part, view: "conditions" } : { item, view: "conditions" });
    }),
    spotRules: (item, from) => settle(async () => {
      o.warm?.(item);
      const off = await o.spotOff?.(item, from.at).catch(reported(null));
      if (off === "outside") return null;
      const p = off ?? await o.searchPart?.(item, from).catch(reported(null));
      return openWater({ item, part: p?.part ?? null, fromSpot: true });
    }),
    outside: async (item, sid) => (o.outside ? o.outside(item, sid).catch(reported(false)) : false),
    cancel: () => { s.latest += 1; quiet(); },
    // (T203) a result of several parts opens the water's Map, from Conditions or Regs alike; (T2100) one of one part `view`; one
    // whose parts could not be read, its Map. (T747, owner 2026-11-14: "it is the section view but it is
    // fully zoomed out instead of on the first section") framed on THE PART ITS BAR NAMES (the frame's part,
    // `useFrameView`), never the whole water: T203 opened it whole while the bar said "Part 1 of 18", and on the wide
    // desktop strip (243 px tall) the whole Skeena read as the province. ⤢ "Whole river" is one press away.
    searched: (item, at = null, from = null, view = "regs") => {
      if (at && o.placePart) {
        // (T927) a boundary place: the water opens on the part it stands on; a later open overtakes it, as any open that
        // waits. (T1658) A place with no part, or one that could not be read: the WHOLE water, its list of parts open, and the reader is told —
        // its first part would read as the answer for the place (Revelstoke Dam opened the U.S. border)
        o.warm?.(item);
        const placed = o.placePart(item, at).catch(reported(null));
        return settle(async () => {
          const p = await placed;
          // (T2196, owner 2027-01-02 "Yes, fix all four") searched from Conditions: its Conditions, on the part it stands on, never the Rules beside a map
          // (T2100) no part named and none missed: the water has one part (`placePartOf`)
          return openWater({ item, view: p && !p.missed && (p.part === null || view === "conditions") ? view : "map", fromSearch: true,
                             ...(p && !p.missed ? { part: p.part } : { whole: true, parts: true }) });
        }, undefined, "map").then(async (opened) => {
          const p = await placed;
          if (opened && (!p || p.missed)) o.placeMissed?.(item, p ? "gone" : "unread");
          return opened;
        });
      }
      const own = o.searchPart;
      if (own) {
        o.warm?.(item);
        // (T1810) a failed read is reported, and the water opens on its own first part
        return settle(async () => {
          const p = await own(item, from).catch(reported(null));
          return openWater({ item, view: p && (view === "conditions" || (!p.parts && !p.map)) ? view : "map", fromSearch: true, part: p?.part ?? null, parts: p?.parts ?? false });
        }, undefined, view);
      }
      s.latest += 1; quiet(); o.warm?.(item); go(openWater({ item, view: "map", fromSearch: true })); return Promise.resolve(true);
    },
  };
}

/** The Shell's handle on `openWater` / `openTap`, dispatching to the route. */
export function useOpenWater(source: Pick<WaterSource, "itemForSection">, go: (a: RouteAction) => void,
                             o: OpenerOptions = {}): WaterOpener {
  const { opening, now, group, partOf, unnamed, outside, warm, placePart, placeMissed, land, searchPart, spotOff, gaugeHome } = o;
  // (T1929) one count for every opener this hook makes: × and a later tap also end a look-up that an earlier one started
  const [s] = useState(lookUps);
  return useMemo(() => waterOpener(source, go, { opening, now, group, partOf, unnamed, outside, warm, placePart, placeMissed, land, searchPart, spotOff, gaugeHome }, s),
                 [s, source, go, opening, now, group, partOf, unnamed, outside, warm, placePart, placeMissed, land, searchPart, spotOff, gaugeHome]);
}
