/**
 * THE ROUTE (P13): one value says what the app is showing, and one pure reducer moves it. It replaces the Shell's
 * implicit priority chain (open spot → adding → item → search → conditions → map, with the tab bar clearing four
 * separate states), so "back" is a function a test can call.
 *
 *   browse   the four tabs (Map · Conditions · Spots · More, T48), the bottom bar shown. SEARCH is no tab: it opens over
 *            either map (`search`), from the top bar's field, and back closes it before anything else. A spot opens
 *            over the tab it was picked on (the Spots tab, or a map's long press), and adding one (its own page, T1315: where, the spot, the visit) starts at a point when
 *            the reader gave one (a long press, a tap in pick mode, their location).
 *   water    one water latched (APP-PREP §0): a STACK of frames, each a water at a part and a view (regs · map ·
 *            conditions). The bottom bar is hidden. `from` is the browse state underneath, kept whole, so leaving
 *            restores the tab (the Conditions map or the Map tab) and the open spot exactly. The camera is not here (it would
 *            re-render on every pan): the Shell keeps it in a ref and restores it on the last back.
 *
 * THE VIEWS ARE ONE STRIP (owner 2026-10-21; T1189 2026-11-28): Rules · Conditions · Info · Map (`@app/core` `WATER_VIEWS`), moved between by
 * the strip and the sideways swipe (`viewSwipeAction`). A frame keeps the point the reader tapped (`tapSid`, `at`), so
 * every view of a water opened by a tap is about that point — the Conditions view is that reach, "you are here" and all.
 *
 * ONE WATER SCREEN, WHICHEVER MAP YOU TAPPED (owner rule 2026-10-21): a tap on the Conditions map and a tap on the Map
 * tab open the SAME frame — same water, same part, same section, same point — differing only in `view`. There is no
 * second Conditions screen in browse mode (the old `cond` drill is gone): the Conditions view of the water screen IS
 * the reach panel. Every water is opened by `openWater` (openWater.ts), the one place a tap's item is resolved.
 *
 * AN UNNAMED REACH (no registry item: most streams) is a frame with `item: null`, identified by its section. It HAS
 * regulations (T53, owner 2026-10-22: its region's base plus any override reaching it, which the pipeline answers per
 * section), so it offers Regulations and Conditions (`frameViews`); only the water Map is a named water's. From the Map
 * tab Regulations is in front, from the Conditions map Conditions — the same frame either way.
 *
 *   gauge    (T1194) ONE GAUGE'S OWN PAGE, opened by a tap on a gauge dot of the Conditions map (or `?gauge=<station>`): the
 *            station's chart, reading and the waters it serves, with no water latched. `from` is the browse state
 *            underneath, kept whole (the Conditions tab, its camera in the Shell's ref), so Back returns to the map as left.
 *            A water opened off the page is a water route whose `via` is this gauge route: Back from it lands HERE. It is
 *            built only by `openGauge`, and changes no water's lead gauge (the page is not a second lead).
 *
 * ONE BACK RULE: in water mode back first returns ONCE to the view the reader was on just before (`WaterFrame.last`; T2168, owner
 * 2026-12-31: "open a rules for a waterbody then click map then hit back it should go back to rules. Only need one memory so we
 * aren't far from the map"), and that spends the memory; with none held it leaves the water on screen whatever view is in
 * front: to the water the reader flowed in from, else to the browse state underneath, whole (the tab, the open spot,
 * the map camera the Shell keeps). In browse mode back closes what is open on the tab (a spot being added, a spot,
 * search), then returns to the Map tab (the start tab: Android's "fixed start destination" — back from Conditions,
 * Spots or More goes to the map, as it does in Google's own apps and on the web's history), and on the Map tab itself
 * stays: depth 0, where Android's back leaves the app. ONE EXCEPTION (owner 2026-10-22): More is a detour, so back from
 * it returns first to the tab it was opened from (`prev`) — the ‹ at its top and the system back alike.
 *
 * BACK STEPS OUT ONE LAYER, IT DOES NOT UNDO MOVES (owner 2026-10-22 late), the one view above apart (T2168: only the water in
 * front holds one, so back is never more than one press further from the map): every move within one water — a view, a part,
 * a split lake's other closure area, the same water opened again — REPLACES the top frame; only a DIFFERENT water opened
 * from inside is a new frame, and one already held is gone back to rather than stacked again (`enter`; T58: any closure
 * area of a split lake held is that lake, by the frames' `group`). A river that
 * changes its name is ONE system (owner 2026-10-22 late): ▲ / ▼ into the water this one continues as / from (`cross`)
 * replaces the top frame too; "Flows into" from a tributary stays a new frame. `close` (the
 * header's ×) leaves every water at once. The browser's history and Android's back count these same frames
 * (`backDepth`), so all three inputs agree; `tools/back-layers.test.ts` holds the rule, mutation-pinned.
 */
import { useReducer } from "react";
import { WATER_VIEWS, type WaterView } from "@app/core";
import type { ItemId, SectionId, StationId } from "@app/data";
import type { StartWater } from "./startWater";

export type BrowseTab = "map" | "conditions" | "runs" | "spots" | "more";
/** The tabs search opens over (T48): the maps — (T261) the Runs map too, so its top bar (search, sync, the bell) is
 *  the other maps'. Spots and More have no map behind them to search on. */
export const SEARCH_TABS: readonly BrowseTab[] = ["map", "conditions", "runs"];
export type View = WaterView;
/** The water's view a browse tab stands for: what a tap on that map, and (T2100) a water picked in its search, opens on. */
export const tabView = (tab: BrowseTab): Exclude<View, "map"> => (tab === "runs" ? "info" : tab === "conditions" ? "conditions" : "regs");
export type SpotId = string;
/** Where on a reach a Conditions tap landed: the "you are here" end of its route map. */
export interface LatLon { lat: number; lon: number }

/**
 * One water on screen. `item` null: an unnamed reach (then `tapSid` is set and `view` is not "map"). `at`: where on
 * `tapSid` the tap landed (the Conditions view's "you are here"), null when not tapped there.
 */
export interface WaterFrame {
  item: ItemId | null; part: number | null; tapSid: SectionId | null; at: LatLon | null; view: View;
  /**
   * (T58) A split lake's closure areas, `item` among them, when the opener knew them (`@app/data` `siblingItems`):
   * every area is the SAME water (`sameWater`), so "Flows into" a lake held in another area goes back to it. Absent: a
   * water alone, or one opened where its areas were not asked (from browse mode, where nothing is held to match).
   */
  group?: readonly ItemId[];
  /** (T203) The water Map opens on the WHOLE water (a search result's: the reader picks the section there). A step to another part drops it. */
  whole?: boolean;
  /**
   * (T1140) The water Map opens with its list of parts OPEN: the Regulations or Conditions head's "Other parts have
   * different rules" (`{type: "view", view: "map", parts: true}`). Any other move drops it (a pick, a step, another
   * view); never in the address — a reload opens the map as a plain switch to it does. (T2168) "asked": by the reader's press on that line, so
   * back closes the list first; `true`: the water was opened with it (a search result, a plain link), and back goes past it (`WaterMapState.given`).
   */
  parts?: true | "asked";
  /**
   * (T1516) The gauge the Conditions card opens on (a link's `gauge=`, the gauge page's "Open … in the web app"): the card's gauge
   * picker starts on it when the water lists it. Only on the Conditions view; any other move (a view, a step) drops it, so
   * it is a start, never a hold; never in the address.
   */
  gauge?: StationId;
  /**
   * (T2168) The view this water was on just before the one in front: what ONE back returns to, spent by it. Only the frame in
   * front holds one: another water opened on top drops it. A part step keeps it (back changes the view, never the part). Never in the address.
   */
  last?: View;
}
/** A spot being added: at the point the reader gave (a long press, a tap in pick mode, their location), or none yet. */
/** `accuracy` (metres) rides on a point that came from the phone's location: the capture says so when it is rough (T723 G5). */
export interface AddingSpot {
  at: (LatLon & { accuracy?: number }) | null;
  /**
   * (T1315) A VISIT TO THIS SAVED SPOT: the add page opens at its step 3, and back leaves to where it came from. From a
   * spot's own page (`spot` is that spot) the route keeps it under the page, so back is that page again; from the list, the list.
   */
  visitOf: SpotId | null;
  /** (T2099) from a water's own page: that water, picked */
  water?: StartWater;
}
export interface BrowseRoute {
  mode: "browse"; tab: BrowseTab;
  spot: SpotId | null; adding: AddingSpot | null;
  /**
   * (T48) Search is open over this map: the top bar's field has focus or its results sheet is up. Back closes it first;
   * a tab change closes it. A water opened FROM A RESULT consumes it (owner 2026-10-22 late, `fromSearch`): back from the
   * water lands on the map, search closed. A water opened by a tap on the map beside it keeps it. Only on the maps
   * (`SEARCH_TABS`).
   */
  search: boolean;
  /**
   * (Owner 2026-10-22, "add a back to top to go to previous tab") On the More tab only: the tab it was opened from, when
   * that was not the Map tab. Back from More — its ‹ at the top, Android's back, the browser's — returns THERE (then
   * the Map tab, as from any tab). Absent: the Map tab.
   */
  prev?: BrowseTab;
}
export interface WaterRoute {
  mode: "water"; stack: readonly WaterFrame[]; from: BrowseRoute;
  /**
   * (T1194) The gauge page this water was opened from (the page's "Waters this gauge serves"): back from the first frame,
   * and ×, return to it, whole (`from` is still the browse state under both). Absent: opened from the map or a search.
   */
  via?: GaugeRoute;
  /**
   * (T131) A saved spot opened OVER the water — its pin tapped on the water's map: one back layer (back is the water as
   * it was). While it is open nothing of the water moves; its tab bar leaves the water for that tab. Absent: none.
   */
  spot?: SpotId;
  /** (T2099) A spot being added OVER the water, from its page's pin: one back layer too. */
  adding?: AddingSpot;
}
/** (T1194) One gauge's page: the station, over the browse state it was opened from. */
/** `over`: (T2196) the river page it was opened from, which Back returns to; absent: the browse state */
export interface GaugeRoute { mode: "gauge"; station: StationId; from: BrowseRoute; over?: WaterRoute }
export type Route = BrowseRoute | WaterRoute | GaugeRoute;

export type RouteAction =
  | { type: "tab"; tab: BrowseTab }
  /**
   * Built ONLY by `openWater` (openWater.ts). `at`: where on `tapSid` the tap landed — kept only with a `tapSid`.
   * `view`: the view in front ("regs" when absent). `item` null: an unnamed reach (Regulations or Conditions; T53).
   */
  | { type: "openWater"; item: ItemId | null; tapSid?: SectionId | null; part?: number | null; at?: LatLon | null;
      view?: View;
      /** (T58) The water's split-lake areas, itself among them (kept on the frame when there are two or more). */
      group?: readonly ItemId[];
      /**
       * (Owner 2026-10-22 late, "back from a searched water lands on the map") Opened from a search result: the search
       * is consumed — `from` is the map underneath with search CLOSED, so back and × land on the map, not the list.
       */
      fromSearch?: boolean;
      /** (T2098) The Rules button of an open spot: back and × return to that spot's page, over a water too (that water is left). */
      fromSpot?: true;
      /** (T203) The water Map opens framed on the whole water. */
      whole?: boolean;
      /** (T1516) The Conditions card opens on this gauge (a link's `gauge=`); only with view "conditions". */
      gauge?: StationId;
      /** (T1140 landing) The Map opens with its list of parts open (`WaterFrame.parts`); only with view "map". */
      parts?: true }
  /**
   * (T1194) A gauge dot tapped on the Conditions map (or `?gauge=`): that gauge's page. Built ONLY by `openGauge`
   * (openWater.ts). Only from browse mode.
   */
  | { type: "openGauge"; station: StationId; /** keep the open water under it (T2196) */ over?: true;
      /** (T2211) Picked from search's list: the search stays open under it, and Back returns to that list. */ found?: true }
  /** (T48) Open or close search over the map on screen. */
  | { type: "search"; open: boolean }
  /** `parts` (T1140): onto the Map with its list of parts open (`WaterFrame.parts`; on another view it means nothing). */
  | { type: "view"; view: View; parts?: true }
  /**
   * The frame's part (the water map's step, "Show regulations for this part"). `item`: a split lake's OTHER closure
   * area — a sibling of the same water — which becomes the frame's water; the tap it was opened by was on another water,
   * so the frame forgets it.
   */
  | { type: "part"; part: number; item?: ItemId }
  /**
   * (T369 D7) ⤢ on the water's Map: the frame's `whole` toggled — on the route (and so in the address), never held by
   * the map, so a view switch, back and a reload keep it. Nothing off the Map view.
   */
  | { type: "whole" }
  /**
   * (T369 D8, owner 2026-11-04) A NEW RELEASE APPLIED WITH A WATER OPEN: the stack the old release's frames were carried
   * to in the new one (`@app/ui` `carryRoute`: the same place on the water). An empty stack leaves water mode for
   * `from`. Built ONLY by `carryRoute`. Nothing in browse mode.
   */
  | { type: "carry"; stack: readonly WaterFrame[] }
  | { type: "flowInto"; item: ItemId; part: number }
  /**
   * (Owner 2026-10-22 late, "a river that changes its name is ONE system") ▲ / ▼ off the end of a water into the water
   * it CONTINUES AS / FROM (`water_continue`: the Vedder ↔ Chilliwack): that water at `part`, its Map in front, IN
   * PLACE of the top frame — so to and fro never stacks and one back leaves the whole system. Built ONLY by
   * `crossAction` (waterMap.ts). Nothing in browse mode. `view`: stepped from the map beside Conditions, it stays there.
   */
  | { type: "cross"; item: ItemId; part: number; view?: "conditions" }
  /** `leave` (T2168): out of the water at once, past the view held (`WaterFrame.last`): the header's ‹, Escape, a tap taken back. */
  | { type: "back"; leave?: true }
  /**
   * (Owner 2026-10-22 late) The water header's ×: leave EVERY water at once, for where the first was opened from
   * (`from`, whole). Nothing in browse mode.
   */
  | { type: "close" }
  | { type: "openSpot"; id: SpotId }
  /**
   * (T819 item 12) A SPOT JUST SAVED opens on the Spots tab, whichever map it was picked on: its ‹ says Spots and back
   * goes to the list it is now in (it opened over the Map tab, with back to the map).
   */
  | { type: "savedSpot"; id: SpotId }
  /** Start adding a spot, at a point when one was given (a long press, a tap in pick mode, the reader's location). */
  | { type: "addSpot"; at?: (LatLon & { accuracy?: number }) | null;
      /** (T2099) the pin on a water's page: over that water, which back returns to */
      water?: StartWater;
      /** (T1315) "Add a visit" on a spot's page: the add page at its step 3 for that spot; back returns to the spot */
      visitOf?: SpotId | null };

/** The water stack holds at most this many frames (APP-PREP §0 rule 4): the oldest goes first. */
export const STACK_CAP = 8;

export const HOME: BrowseRoute = { mode: "browse", tab: "map", spot: null, adding: null, search: false };

/**
 * The views a frame offers: all of them for EVERY water, named or not. An unnamed reach (T53) has its Regulations (the store
 * answers its section: `RegsTarget` kind "section"), its Conditions and Info, and (T1545) its Map: a map of its one section
 * (`reachMap.ts`), the same view a named water has.
 *
 * (T925, a tester via the owner 2026-11-19: show a map for a water's only section too) A water of ONE
 * part offers its Map too. T221 had taken it away (nothing to choose on that map), but the map is also where a reader
 * sees WHAT the rules cover: the part lit with its ends marked, the water above and below it drawn quiet. This is the
 * one gate; no frame carries a "solo" flag any more.
 */
/** (T1189) an unnamed reach also offers Info: runs are per section (PROPOSAL: the notes leave a nameless reach open). */
/** (T1545, owner 2026-12-13) and its Map: the one section lit with its ends marked, the way a named water's Map shows a part. */
export const REACH_ONLY: readonly WaterView[] = ["regs", "conditions", "info", "map"];
export function frameViews(f: Pick<WaterFrame, "item">): readonly WaterView[] {
  return f.item === null ? REACH_ONLY : WATER_VIEWS;
}

const top = (r: WaterRoute): WaterFrame => r.stack[r.stack.length - 1]!;
const withTop = (r: WaterRoute, f: Partial<WaterFrame>): WaterRoute =>
  ({ ...r, stack: [...r.stack.slice(0, -1), { ...top(r), ...f }] });
/** (T2168) `next` in place of `was`, the same water: another view remembers the one it came from, the same view keeps what it held. */
const turned = (was: WaterFrame, next: WaterFrame): WaterFrame => {
  const last = next.view === was.view ? was.last : was.view;
  return last === undefined ? next : { ...next, last };
};
/** Another water on top: the ones under it keep no view (T2168), so back goes on towards the map. */
const push = (r: WaterRoute, f: WaterFrame): WaterRoute =>
  ({ ...r, stack: [...r.stack.map(({ last: _spent, ...s }) => s), f].slice(-STACK_CAP) });
/**
 * A frame's water: its item — or (T58) any closure area of the same split lake, as either frame's `group` says — or for
 * an unnamed reach (no item) the section it stands on.
 */
const sameWater = (a: WaterFrame, b: WaterFrame) =>
  a.item !== null || b.item !== null
    ? a.item === b.item || (b.item !== null && !!a.group?.includes(b.item)) || (a.item !== null && !!b.group?.includes(a.item))
    : a.tapSid === b.tapSid;
/**
 * BACK STEPS OUT ONE LAYER (owner 2026-10-22 late): a water opened from inside water mode is ONE layer only when it is
 * a different water from every frame held. The water on screen opened again (a tap on its own section) replaces its
 * frame — a move within it; a water already under the top (A -> B -> A, ▲ then ▼ across a name change) is gone BACK
 * to, the frames above it dropped, so crossing back and forth never stacks and back from it is where A was opened from.
 */
const enter = (r: WaterRoute, f: WaterFrame): WaterRoute => {
  const i = r.stack.findIndex((s) => sameWater(s, f));
  if (i < 0) return push(r, f);
  // the water in front opened again on another view remembers the one it was on (T2168); one gone back to starts with none
  return { ...r, stack: [...r.stack.slice(0, i), i === r.stack.length - 1 ? turned(r.stack[i]!, f) : f] };
};

/** THE ONE FRAME BUILDER (an open and a flow alike); null for a frame that cannot be (an unnamed reach on Map, or none). */
const opened = (a: Extract<RouteAction, { type: "openWater" }>): WaterFrame | null => {
  const tapSid = a.tapSid ?? null;
  const f: WaterFrame = { item: a.item, part: a.part ?? null, tapSid, at: tapSid !== null ? a.at ?? null : null,
                          view: a.view ?? "regs",
                          ...(a.item !== null && a.group && a.group.length > 1 ? { group: a.group } : {}),
                          ...(a.whole && (a.view ?? "regs") === "map" ? { whole: true } : {}),
                          ...(a.gauge && a.view === "conditions" ? { gauge: a.gauge } : {}),
                          ...(a.parts && a.view === "map" ? { parts: true as const } : {}) };
  if (f.item === null && tapSid === null) return null;
  return frameViews(f).includes(f.view) ? f : null;
};

export function reduce(r: Route, a: RouteAction): Route {
  if (r.mode === "browse") {
    switch (a.type) {
      case "tab": {
        const next: BrowseRoute = { mode: "browse", tab: a.tab, spot: null, adding: null, search: false };
        // More remembers the tab it came from (kept when More is pressed again); the Map tab is the default, unsaid
        const prev = a.tab !== "more" ? undefined : r.tab === "more" ? r.prev : r.tab;
        return prev !== undefined && prev !== HOME.tab ? { ...next, prev } : next;
      }
      case "search":
        if (a.open === r.search || (a.open && !SEARCH_TABS.includes(r.tab))) return r;
        return { ...r, search: a.open };
      case "openWater": {
        const f = opened(a);
        // (T1731) a water a tap opened over the add page: that page was left (asked first), so back is what lay under it, never an empty form
        const from: BrowseRoute = r.adding === null ? r : { ...r, adding: null };
        return f === null ? r : { mode: "water", from: a.fromSearch ? { ...from, search: false } : from, stack: [f] };
      }
      // (T1194) the gauge's page over the browse state, search closed (a tap on a dot beside open results ends them; one picked from them does not)
      case "openGauge": return { mode: "gauge", station: a.station, from: r.search && !a.found ? { ...r, search: false } : r };
      // a spot opens over the map it was picked on (the rail's menu); back returns to that map
      case "openSpot": return { ...r, spot: a.id, adding: null, search: false };
      case "savedSpot": return { mode: "browse", tab: "spots", spot: a.id, adding: null, search: false };
      // a visit from the spot's own page keeps that spot under the add page (back is its page again); from anywhere else, or
      // a new spot, nothing stays open under it
      case "addSpot": return { ...r, adding: { at: a.at ?? null, visitOf: a.visitOf ?? null },
                               spot: a.visitOf && a.visitOf === r.spot ? r.spot : null, search: false };
      case "back":
        if (r.adding !== null) return { ...r, adding: null };
        if (r.spot !== null) return { ...r, spot: null };
        if (r.search) return { ...r, search: false };
        if (r.tab !== HOME.tab) return r.prev !== undefined ? { ...HOME, tab: r.prev } : HOME;
        return r;
      default: return r;            // view / part / flowInto / cross mean nothing without a water
    }
  }
  if (r.mode === "gauge") {         // (T1194) the page: back and × return to the browse state, whole; a water opens over it
    switch (a.type) {
      case "back": return r.over ?? r.from;
      case "close": return r.from;
      case "tab": return reduce(r.from, a);
      case "openGauge": return { ...r, station: a.station };
      case "openWater": {
        const f = opened(a);
        return f === null ? r : { mode: "water", from: r.from, via: r, stack: [f] };
      }
      default: return r;
    }
  }
  if (r.adding !== undefined) {     // (T2099) a spot being added over the water: back is the water as it was
    const { adding, ...water } = r;
    switch (a.type) {
      case "back": return water;
      case "tab": case "savedSpot": return reduce(r.from, a);
      case "carry": return a.stack.length ? { ...r, stack: a.stack.slice(-STACK_CAP) } : { ...r.from, spot: null, search: false, adding };
      // an alert or a link tapped, once the page let it go
      case "openWater": case "openGauge": case "openSpot": case "close": { const next = reduce(water, a); return next === water ? r : next; }
      default: return r;
    }
  }
  if (r.spot !== undefined) {       // (T131) a spot over the water: back drops it; × and a tab leave the water too
    switch (a.type) {
      case "openSpot": return { ...r, spot: a.id };
      // (T2098) "Add a visit": the add page over the spot, as from a map; back is the spot's page (the water is left, as by its Rules button)
      case "addSpot": return a.visitOf === r.spot ? reduce({ ...r.from, spot: r.spot, search: false }, a) : r;
      // (T1709) an alert or a link tapped under the spot: the spot closes and that water opens. A lookup begun before the spot opened
      // never comes here: the opener drops it when the route has moved (`settle`)
      case "openWater": {
        if (a.fromSpot) return reduce({ ...r.from, spot: r.spot, search: false }, a);
        const { spot: _gone, ...water } = r, next = reduce(water, a);
        return next === water ? r : next;
      }
      // (T1731) and a link to a gauge no card lists (T1683)
      case "openGauge": { const { spot: _gone, ...water } = r; return reduce(water, a); }
      case "back": { const { spot: _gone, ...water } = r; return water; }
      case "close": return r.via ?? r.from;
      case "tab": return reduce(r.from, a);
      default: return r;
    }
  }
  switch (a.type) {
    case "openSpot": return { ...r, spot: a.id };
    case "addSpot": return a.water ? { ...r, adding: { at: null, visitOf: null, water: a.water } } : r;
    // (T1683) a link to a gauge no card lists, with a water open: its page, over the browse state (as from the map)
    // (T2196) the river page's own "More from this gauge": back is the river page, one step deep (a page that page opened is not kept under it)
    case "openGauge": {
      const { via: _gone, ...water } = r;
      return { mode: "gauge", station: a.station, from: r.from, ...(a.over ? { over: water } : {}) };
    }
    case "view": return frameViews(top(r)).includes(a.view)
      ? { ...r, stack: [...r.stack.slice(0, -1), turned(top(r), { ...top(r), view: a.view, whole: undefined, gauge: undefined,
                                                                 parts: a.parts && a.view === "map" ? "asked" : undefined })] } : r;
    case "part": {
      const t = top(r);
      if (t.item === null) return r;
      // (T369 D1/D2) a move to ANOTHER part leaves the tapped point behind: a tap lies in one part, so the frame on
      // the new part is that part's (its middle, the release's), exactly as a reload of its address draws it
      const tap = a.part !== t.part ? { tapSid: null, at: null } : {};
      return a.item === undefined || a.item === t.item
        ? withTop(r, { part: a.part, whole: undefined, parts: undefined, gauge: undefined, ...tap })
        : withTop(r, { item: a.item, part: a.part, tapSid: null, at: null, whole: undefined, parts: undefined, gauge: undefined });
    }
    case "whole": {
      const t = top(r);
      if (t.view !== "map" || t.item === null) return r;
      return withTop(r, { whole: t.whole ? undefined : true });
    }
    case "carry":
      return a.stack.length ? { ...r, stack: a.stack.slice(-STACK_CAP) } : r.via ?? r.from;
    case "flowInto": {
      const f = opened({ type: "openWater", item: a.item, part: a.part });
      return f === null ? r : enter(r, f);
    }
    case "openWater": {
      const f = opened(a);
      return f === null ? r : enter(r, f);
    }
    case "cross": {                 // one system: the top frame is replaced (a water already under it is gone back to)
      const f = opened({ type: "openWater", item: a.item, part: a.part, view: a.view ?? "map" });
      if (f === null) return r;
      const under = { ...r, stack: r.stack.slice(0, -1) };
      return enter(under, under.stack.some((s) => sameWater(s, f)) ? f : turned(top(r), f));
    }
    case "back": {
      const { last, ...t } = top(r);   // (T2168) once to the view before; then, or by `leave`, out of the water, whatever view is in front
      if (last !== undefined && !a.leave)
        return { ...r, stack: [...r.stack.slice(0, -1), { ...t, view: last, whole: undefined, gauge: undefined, parts: undefined }] };
      if (r.stack.length > 1) return { ...r, stack: r.stack.slice(0, -1) };
      return r.via ?? r.from;       // (T1194) the gauge page it was opened from, else the browse state
    }
    case "close": return r.via ?? r.from;    // every water at once
    default: return r;              // a tab, search or adding a spot is impossible: there is no bar
  }
}

/**
 * The water on screen, or null while browsing (T01): its item, the part it was opened at and the section the reader
 * TAPPED to open it (null from search, a list or a flow) — what the Regulations page opens on. A new water is a new
 * frame, so a tap kept for one water never names the part of another.
 */
export function waterFrame(r: Route): WaterFrame | null {
  return r.mode === "water" ? top(r) : null;
}

/** The bottom bar: shown while browsing, hidden in water mode and while a spot is being added. */
export function bottomBarShown(r: Route): boolean {
  return r.mode === "browse" && r.adding === null;
}

export function useRoute(initial: Route = HOME): [Route, (a: RouteAction) => void] {
  return useReducer(reduce, initial);
}

/**
 * (T1540) WHERE THE READER IS, as one string: a browse tab (and a spot open over it, or the add page), a gauge page, or the
 * water frame in front and its view (and a spot open over it). A wait that belongs to a place (the map waiting for a water to
 * save) stops when this changes.
 */
export function placeKey(r: Route): string {
  if (r.mode === "gauge") return `gauge:${r.station}`;
  if (r.mode === "browse") return `browse:${r.tab}:${r.spot ?? ""}:${r.adding ? "add" : ""}`;
  const f = r.stack[r.stack.length - 1]!;
  return `water:${f.item ?? ""}:${f.view}:${r.spot ?? ""}${r.adding ? ":add" : ""}`;
}
