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
import { useMemo } from "react";
import { reportFailure, reported } from "@app/core";
import { openProbe, type ItemId, type WaterSource, type SectionId, type StationId } from "@app/data";
import type { StreamPlace } from "@app/data/regs/place";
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
  return o.fromSearch ? { ...w, fromSearch: true } : w;
}

/**
 * (T1194) THE ONE BUILDER of an `openGauge` route action: a gauge dot's tap (the Conditions map) and a `?gauge=` link both
 * end here, so the page opened is one screen whatever the way in. Nothing else builds the action.
 */
export const openGauge = (station: StationId): RouteAction => ({ type: "openGauge", station });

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
  /** A water by its id (a spot, a deep path). */
  /**
   * (T1034) `part`: the part a link names; null: the water's own default. (T1038) `whole`: the Map framed on the whole
   * water. Resolves true once the water is routed (at once, or after a link's part check), false when the open was
   * overtaken or went stale — so a link's page start is handed over only to the page it opened.
   * (T1140, owner 2026-12-16 "B: first part + list") `plain`: a PLAIN link (no view, part or page start named): a water of
   * several parts opens on its Map, the list of parts open (`plainMap`), as the web's start link lands (`resolveStartLink`),
   * and resolves "map": routed there, with no page start to hand (the web's landing drops its start too).
   */
  item(item: ItemId, view?: View, part?: number | null, whole?: boolean, gauge?: StationId, plain?: boolean): Promise<boolean | "map">;
  /**
   * (T1698) A LINK'S PLACE: the water (null: an unnamed reach) at the part that holds it in the open release, as the web's
   * start link opens it (`resolveStartLink`). Resolves true once routed, false when overtaken or stale; "place-gone" when no
   * part of it holds the place and "place-unread" when that could not be read (reported): the water is then opened whole, an
   * unnamed reach not at all, and the caller says so. `missed`: the view a water with no such part opens on (`view` when absent);
   * the app's own restart asks for the Map, whose card lists the parts, because no link was tapped and no line is said.
   */
  place(item: ItemId | null, at: StreamPlace, view: View, whole?: boolean, missed?: View): Promise<boolean | "place-gone" | "place-unread">;
  /**
   * (T1683) A gauge: its water's Conditions AT THE SECTION THE GAUGE STANDS ON, with it chosen; the gauge's own page is left first,
   * so Back is the map. False: no card can show it (or the open went stale), and the gauge's own page stays.
   */
  gauge(station: StationId): Promise<boolean>;
  /**
   * (T1698) THE GAUGE OF A TAPPED ALERT, set on `item`: that water at the section the gauge stands on, with it chosen. A gauge that
   * stands on another water (a card can show one from nearby), or that no card can show, opens its own page: never the water's
   * first part under another gauge's reading.
   */
  rang(station: StationId, item: ItemId): Promise<boolean>;
  /**
   * (T1698) A NOTICE'S WATER, where the notice is: `parts` answers the parts it covers (`noticeParts`), null when it covers all
   * of them or could not be placed. One part: its Regulations page, which carries the notice; several: the Map framed on the
   * whole water, which draws the stretches the notice covers; null, or a failed read (reported): as any open by id.
   */
  covered(item: ItemId, parts: () => Promise<readonly number[] | null>): Promise<boolean>;
  /** (T1683) A water picked on a gauge's own page: at the section the gauge stands on, when it stands on that water; else as any open. */
  served(station: StationId, item: ItemId): Promise<boolean>;
  /**
   * A water picked from search's results: the search is consumed, so back lands on the map (route `fromSearch`). It
   * opens on its Map (T203), framed on its part (T747) — (T925) a water of one part too: the map shows what it covers.
   * (T1810) Of several parts: the list of parts open, on the main river's first part, or the part nearest the town whose
   * list it was picked from (`from`).
   */
  searched(item: ItemId, at?: StreamPlace | null, from?: FromTown | null): Promise<void>;
  /** (T1922) Whether a tapped section (`item`: its water, null: unnamed) is outside B.C., where nothing opens; a failed read is reported: no. */
  outside(item: ItemId | null, sid: SectionId): Promise<boolean>;
  /** (T716) Drop any open still being looked up (a tap's lift whose click never came): it dispatches nothing. */
  cancel(): void;
}

export interface OpenerOptions {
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
  /** (T1922) The part to open for a link's `part`: itself, or the nearest one in B.C. for a piece outside it (`partInBc`). */
  partInBc?: (item: ItemId, part: number) => Promise<number | null>;
  /**
   * (T927) The part of a water holding a PLACE on it (a boundary place picked in search: the FWA stream key and metres,
   * AGENTS 5; `place.ts` `placePartOf`). (T1658) `missed`: no part of it is near the place — the water opens whole, never
   * on another part, and `placeMissed` is told. Absent: a place opens the water as a name would.
   */
  placePart?: (item: ItemId, at: StreamPlace) => Promise<{ part: number | null; missed: boolean }>;
  /** (T1658) A picked place opened its water without its part: "gone" (no part near it), "unread" (the read failed). */
  placeMissed?: (item: ItemId, why: "gone" | "unread") => void;
  /** (T1698) Where a link's place falls in the open release (`place.ts` `placeIn`); null: nowhere. Absent: no release is open. */
  placeAt?: (item: ItemId | null, at: StreamPlace) => Promise<{ readonly sid: SectionId; readonly item: ItemId | null; readonly part: number | null } | null>;
  /**
   * (T1810) Which part a water picked in search opens on, and whether its list of parts starts open (`searchPart.ts`
   * `searchPartOf`). Absent: no release is open, and it opens on its own first part.
   */
  searchPart?: (item: ItemId, from: FromTown | null) => Promise<SearchPart>;
  /**
   * (T925, from T737) A water opened by its id (a search result, a spot, a link) is known at once: what its page reads
   * beside its rules (`regs.ts` `warmWaterPage`: geo) is asked now — a hint, it decides nothing. T221's solo question did
   * this for these opens; with it gone, the opener asks it itself. Absent: nothing asked.
   */
  warm?: (item: ItemId) => void;
  /**
   * (T1034) How many parts a water has in the open release: a LINK's `part=` is checked against it before the water opens
   * (a part that is not there would throw when the map frames it). Absent: no release is open, nothing can be framed.
   */
  partCount?: (item: ItemId) => Promise<number | null>;
  /**
   * (T1683) Where a gauge stands on its water (`gaugeHome.ts`). A water opened on a gauge with no part named opens at that section.
   * Absent: no release is open, and the water opens at its own part.
   */
  gaugeHome?: GaugeHomeOf;
  /**
   * (T1140) Whether a PLAIN link to the water lands on its Map (`place.ts` `plainLandsOnMap`: several parts). Absent: no
   * release is open, and a plain link opens as it asks.
   */
  plainMap?: (item: ItemId) => Promise<boolean>;
}

/**
 * The reader is where an open was asked from. (T1683) Search closing is no move: a link tapped with search open closes it in the
 * same moment it asks, and the open was dropped.
 */
const stillAt = (start: Route, now: Route): boolean => now === start
  || (start.mode === "browse" && now.mode === "browse" && start.search && !now.search
      && start.tab === now.tab && start.spot === now.spot && start.adding === now.adding);

/** (T1698) A gauge's own page opens over a map, never over a water: an open water is left first. */
const leaveFor = (a: RouteAction): RouteAction | null => (a.type === "openGauge" ? { type: "close" } : null);

/** The opener (`useOpenWater`'s value), React-free: what a test drives. */
export function waterOpener(source: Pick<WaterSource, "itemForSection">, go: (a: RouteAction) => void,
                            o: OpenerOptions = {}): WaterOpener {
  let latest = 0;
  /** Ask, then dispatch what was asked for — unless a later open was asked, or the route moved, meanwhile. */
  const settle = async (ask: (groupOf: ((item: ItemId) => Promise<readonly ItemId[] | undefined>) | undefined)
                          => Promise<RouteAction | null>, first?: RouteAction | ((a: RouteAction) => RouteAction | null)): Promise<boolean> => {
    const mine = ++latest;
    const start = o.now?.();
    const groupOf = o.group && (start === undefined || start.mode === "water")
      ? (item: ItemId) => o.group!(item).catch(reported(undefined)) : undefined;
    const a = await ask(groupOf);
    if (a === null || mine !== latest || (o.now && start && !stillAt(start, o.now()))) return false;
    openProbe.mark("go");
    const before = typeof first === "function" ? first(a) : first;
    if (before) go(before);
    go(a);
    return true;
  };
  return {
    tap: (sid, at, view, except = null) => settle((groupOf) => openTap(source, sid, at, view, except, groupOf, o.partOf,
                                                                        o.unnamed, o.outside)),
    flow: (item, build) => settle(async (groupOf) => build(groupOf ? await groupOf(item) : undefined)).then(() => undefined),
    // nothing to wait on: at once, and any open still in flight is overtaken
    item: (item, view = "regs", part = null, whole = false, gauge, plain = false) => {
      latest += 1; o.warm?.(item);
      // (T1140) a plain link to a water of several parts: its Map, on the part the Regulations view would open, the list
      // open; a read that fails is reported and the link opens as it asks
      const map = o.plainMap;
      if (plain && map) {
        let landed = false;
        return settle(async () => ((landed = await map(item).catch(reported(false)))
          ? openWater({ item, view: "map", parts: true }) : openWater({ item, view, gauge })))
          .then((routed) => (routed && landed ? "map" : routed));
      }
      const count = o.partCount, home = o.gaugeHome;
      // (T1683) opened on a gauge, no part named: at the section it stands on (a failed read is reported, and the water opens as asked)
      if (gauge && part === null && view === "conditions" && home)
        return settle(async () => {
          const h = await home(gauge).catch(reported(null));
          return h && h.item === item ? openGaugeHome(h) : openWater({ item, view, gauge });
        }, leaveFor);
      if (part === null || !count) { go(openWater({ item, view, part, whole, gauge })); return Promise.resolve(true); }
      // (T1034) a link's part is checked against the water's own parts: a part that is not there is said (reported), the
      // water opens without it — never a throw at render, never a silently different part
      return settle(async () => {
        const n = await count(item).catch(reported(null));
        if (n !== null && part < n)
          return openWater({ item, view, part: (await o.partInBc?.(item, part).catch(reported(null))) ?? part, gauge });
        reportFailure(new Error(`app link: part=${part} but ${item} has ${n ?? "no"} part(s): opened without a part`));
        return openWater({ item, view, gauge });
      });
    },
    place: (item, at, view, whole = false, missView = view) => {
      if (item !== null) o.warm?.(item);
      let missed: "place-gone" | "place-unread" | null = null;
      return settle(async () => {
        let found: Awaited<ReturnType<NonNullable<OpenerOptions["placeAt"]>>> = null;
        try { found = o.placeAt ? await o.placeAt(item, at) : null; if (!found) missed = "place-gone"; }
        catch (e) { reportFailure(e); missed = "place-unread"; }
        if (!found) return item === null ? null : openWater({ item, view: missView, whole: missView === "map" });
        return openWater(found.item === null ? { item: null, tapSid: found.sid, at: null, view }
          : { item: found.item, part: found.part, view, whole: view === "map" && (found.part === null || whole) });
      }).then((routed) => (missed && (routed || item === null) ? missed : routed));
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
    rang: (station, item) => settle(async () => {
      const h = await o.gaugeHome?.(station).catch(reported(null));
      if (h?.item !== item) return openGauge(station);
      o.warm?.(item);
      return openGaugeHome(h);
    }, leaveFor),
    covered: (item, parts) => settle(async () => {
      o.warm?.(item);
      const on = await parts().catch(reported(null));
      return on === null || on.length === 0 ? openWater({ item })
        : on.length === 1 ? openWater({ item, part: on[0]! }) : openWater({ item, view: "map", whole: true });
    }),
    outside: async (item, sid) => (o.outside ? o.outside(item, sid).catch(reported(false)) : false),
    cancel: () => { latest += 1; },
    // (T203) a result opens the water's Map, from Conditions or Regs alike — (T925) a water of one part too (T221 had
    // opened that one on its Regulations, with no Map view). (T747, owner 2026-11-14: "it is the section view but it is
    // fully zoomed out instead of on the first section") framed on THE PART ITS BAR NAMES (the frame's part,
    // `useFrameView`), never the whole water: T203 opened it whole while the bar said "Part 1 of 18", and on the wide
    // desktop strip (243 px tall) the whole Skeena read as the province. ⤢ "Whole river" is one press away.
    searched: (item, at = null, from = null) => {
      if (at && o.placePart) {
        // (T927) a boundary place: the water opens on the part it stands on; a later open overtakes it, as any open that
        // waits. (T1658) A place with no part, or one that could not be read: the WHOLE water, its list of parts open, and the reader is told —
        // its first part would read as the answer for the place (Revelstoke Dam opened the U.S. border)
        o.warm?.(item);
        const placed = o.placePart(item, at).catch(reported(null));
        return settle(async () => {
          const p = await placed;
          return openWater({ item, view: "map", fromSearch: true, ...(p && !p.missed ? { part: p.part } : { whole: true, parts: true }) });
        }).then(async (opened) => {
          const p = await placed;
          if (opened && (!p || p.missed)) o.placeMissed?.(item, p ? "gone" : "unread");
        });
      }
      const own = o.searchPart;
      if (own) {
        o.warm?.(item);
        // (T1810) a failed read is reported, and the water opens on its own first part
        return settle(async () => {
          const p = await own(item, from).catch(reported(null));
          return openWater({ item, view: "map", fromSearch: true, part: p?.part ?? null, parts: p?.parts ?? false });
        }).then(() => undefined);
      }
      latest += 1; o.warm?.(item); go(openWater({ item, view: "map", fromSearch: true })); return Promise.resolve();
    },
  };
}

/** The Shell's handle on `openWater` / `openTap`, dispatching to the route. */
export function useOpenWater(source: Pick<WaterSource, "itemForSection">, go: (a: RouteAction) => void,
                             o: OpenerOptions = {}): WaterOpener {
  const { now, group, partOf, unnamed, outside, partInBc, warm, placePart, placeMissed, placeAt, searchPart, partCount, plainMap, gaugeHome } = o;
  return useMemo(() => waterOpener(source, go, { now, group, partOf, unnamed, outside, partInBc, warm, placePart, placeMissed, placeAt, searchPart, partCount, plainMap, gaugeHome }),
                 [source, go, now, group, partOf, unnamed, outside, partInBc, warm, placePart, placeMissed, placeAt, searchPart, partCount, plainMap, gaugeHome]);
}
