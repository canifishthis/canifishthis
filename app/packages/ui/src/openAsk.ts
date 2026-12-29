/**
 * (T1794, owner 2026-12-22: "Do all 1-6") ONE DESCRIPTION OF WHAT TO OPEN, whoever asks: a link on the web or tapped on the phone, a flow
 * alert, a new-version notice, a notice in the bell, a gauge's dot, the place a restart for an update left. Each of them only MAKES the
 * description (`askOf…`); one reader acts on it (`openAsked`), and where a water's ask lands on its river is worked out in one place for the
 * web and the phone (`place.ts` `landWater`). The five ways of asking had their own steps, and a fix to one was missing in the others.
 *
 * `tools/one-open.test.ts` holds the web and the phone to it, over one list of links.
 */
import type { Horizon, SharedSpot } from "@app/core";
import { reportFailure } from "@app/core";
import type { ItemId, NotifyData, StationId } from "@app/data";
import type { StreamPlace } from "@app/data/regs/place";
import type { AppLinkOpen } from "./appLink";
import { boxOfSpot } from "./mapSpot";
import { openGauge, type WaterOpener } from "./openWater";
import type { BrowseTab, LatLon, RouteAction, View } from "./route";
import { placeMissLine, type FitBox, type RegsStart, type StartLink } from "./startLink";
import { waterFrame } from "./route";

/** A WATER, AND WHERE ON IT. At most one of `part`, `place`, `covers` says where; `gauge` alone says the section it stands on. */
export interface WaterAsk {
  /** null: an unnamed reach, which its `place` alone names */
  readonly item: ItemId | null;
  readonly view: View;
  /** (T1034, T1609) the part's own number, checked against the water's parts in the open release */
  readonly part?: number | null;
  /** (T369, T1698) a place on the stream: the part that holds it in the open release */
  readonly place?: StreamPlace;
  /** (T1516, T1683) the gauge its Conditions card opens on: at the section it stands on, unless a part or a place names another */
  readonly gauge?: StationId;
  /** (T1698) the gauge is the one that RANG (a flow alert set on this water): standing on another water, its own page opens instead */
  readonly rang?: true;
  /** (T1698) the parts a notice covers, read from the release; null: all of them, or not known */
  readonly covers?: () => Promise<readonly number[] | null>;
  /** (T369 D5) the link was a tapped frame's: where the tap was (null: a tap with no point) */
  readonly tap?: { readonly at: LatLon | null };
  /** (T203) its Map framed on the whole water */
  readonly whole?: boolean;
  /** (T1140) a plain link names the water alone: one of several parts opens on its Map, the list of parts open */
  readonly plain?: true;
  /** (T1698) the view a water opens on when its place is not found; absent: `view` */
  readonly missedView?: View;
}

export type OpenWhat =
  | { readonly to: "water"; readonly water: WaterAsk; /** where its Regulations page starts */ readonly regs?: RegsStart | null; /** a lost place is not said: no link was tapped */ readonly quiet?: true }
  /** (T1194) a gauge's own page, over the Conditions map */
  | { readonly to: "gauge"; readonly station: StationId }
  /** (T605) the map, framed on a box; (T2090) `tab`: the tab a link names, absent: the Map */
  | { readonly to: "box"; readonly box: FitBox; readonly tab?: BrowseTab }
  /** (T1038) the map */
  | { readonly to: "map"; readonly tab?: BrowseTab }
  /** (T1572) a shared spot, asked about over the screen the reader is on; null: the link could not be read */
  | { readonly to: "spot"; readonly spot: SharedSpot | null }
  /** (T234) the bell, on its App update */
  | { readonly to: "appUpdate" };
/** `day` (null: today) and `horizon`: absent, they are left as they are. */
export type OpenAsk = OpenWhat & { readonly day?: Date | null; readonly horizon?: Horizon };
/** An ask and its number, never used twice while the app's code runs: the Shell opens each once (T1694). */
export type NumberedAsk = OpenAsk & { readonly n: number };

/** What a tapped link opens, and (T1330) the place the app left to restart for an update. Its theme, angler and "day gone by" line are the app's. */
export function askOfLink(o: AppLinkOpen): OpenAsk {
  if ("spotLink" in o) return { to: "spot", spot: o.spotLink };
  const days = { day: o.day, horizon: o.horizon ?? 0 } as const;
  if ("home" in o) return { to: "map", ...(o.tab ? { tab: o.tab } : {}), ...days };
  if ("fit" in o) return { to: "box", box: o.fit, ...(o.tab ? { tab: o.tab } : {}), ...days };
  if ("gauge" in o) return { to: "gauge", station: o.gauge, ...days };
  return { to: "water", ...days, regs: o.regs, ...(o.resumed ? { quiet: true as const } : {}),
           water: { item: o.item, view: o.view, part: o.part, whole: o.whole, ...(o.place ? { place: o.place } : {}), ...(o.pick ? { gauge: o.pick } : {}),
                    // the restart's lost place opens the Map, whose card lists the parts: no line is said
                    ...(o.plain ? { plain: true as const } : {}), ...(o.resumed ? { missedView: "map" as const } : {}) } };
}

/** The water a web start link names, still to be placed in the release; null: it names none (a map, a gauge, a spot). */
export function waterOfStart(l: StartLink): WaterAsk | null {
  const f = waterFrame(l.route);
  if (!f && !l.place) return null;
  return { item: f?.item ?? null, view: l.place?.view ?? f!.view, part: f?.part ?? null, whole: !!f?.whole,
           ...(l.place ? { place: { blk: l.place.blk, m: l.place.m } } : {}), ...(f?.gauge ? { gauge: f.gauge } : {}),
           ...(l.tap ? { tap: l.tap } : {}), ...(l.plain ? { plain: true as const } : {}) };
}

/** What a tapped notification opens; null: only the app ("new data ready", which the app takes by itself). (T1698) An alert made from the
 *  gauge list names no water: the gauge's own page. */
export function askOfAlert(d: NotifyData): OpenAsk | null {
  switch (d.kind) {
    case "gauge": return d.item === null ? askOfGauge(d.station as StationId)
      : { to: "water", water: { item: d.item as ItemId, view: "conditions", gauge: d.station as StationId, rang: true } };
    case "app": return { to: "appUpdate" };
    case "update": return null;
    // (T200) a stocked lake's Facts; an alert that names several lakes opens the app alone
    case "stocking": return d.item === null ? null : { to: "water", water: { item: d.item as ItemId, view: "info" } };
  }
}

/** (T1698) A notice pressed in the bell: its water, at the parts it covers. */
export const askOfNotice = (item: string, covers: () => Promise<readonly number[] | null>): OpenAsk =>
  ({ to: "water", water: { item: item as ItemId, view: "regs", covers } });

/** A gauge's dot on the Conditions map, and its link. */
export const askOfGauge = (station: StationId): OpenAsk => ({ to: "gauge", station });

/** Opens over the screen the reader is on and moves nothing: no unsaved work is asked about first. */
export const staysPut = (a: OpenAsk): boolean => a.to === "spot" || a.to === "appUpdate";

/** What the reader moves: the Shell's own. */
export interface AskDeps {
  readonly opener: Pick<WaterOpener, "ask">;
  readonly go: (a: RouteAction) => void;
  readonly toTab: (t: BrowseTab) => void;
  readonly closeSearch: () => void;
  /** (T1964) every page and sheet the Shell holds open over its screens (a page of More, the bell, Layers, "Which day?") */
  readonly closeSheets: () => void;
  /** after a close that waits for the map to be drawn */
  readonly afterClose: (f: () => void) => void;
  /** (T989) leaving the water opened frames the map on it */
  readonly landOn: (item: ItemId) => void;
  readonly landOnBox: (box: FitBox) => void;
  readonly setDay: (d: Date | null) => void;
  readonly setHorizon: (h: Horizon) => void;
  /** (T1038) the page start of the water that opened; `item` null: an unnamed reach's */
  readonly setStart: (regs: RegsStart, item: ItemId | null) => void;
  readonly askSpot: (spot: SharedSpot | null) => void;
  readonly showAppUpdate: () => void;
  /** (T1698) the line to say over the app */
  readonly say: (line: string) => void;
}

/** (T1981) A creek with no name has no framing of its own, and search cannot find it: the map behind a link to it stands at the link's own point. */
export const creekBox = (at: LatLon): FitBox => boxOfSpot({ ...at, zoom: 13 });

/** THE ONE READER. */
export function openAsked(a: OpenAsk, d: AskDeps): void {
  if (a.to === "spot") return d.askSpot(a.spot);
  if (a.to === "appUpdate") return d.showAppUpdate();
  // (T1964) what was asked for opens in front: under an open page the tap looked dead
  d.closeSheets();
  d.closeSearch();
  if (a.day !== undefined) d.setDay(a.day);
  if (a.horizon !== undefined) d.setHorizon(a.horizon);
  switch (a.to) {
    case "water": {
      const { water, regs, quiet } = a;
      // the page start is handed over once the open has ROUTED, and to that water's page: a part is looked up first, and the page still on
      // screen never takes it (T1038); an open overtaken or gone stale hands none
      void d.opener.ask(water).then((o) => {
        if (o.missed && !quiet) d.say(placeMissLine(o.missed, water.item !== null));
        if (!o.routed) return;
        // the map is framed on it once its page is over the map, never while the reader still looks at the map or has gone elsewhere
        if (o.arrive) d.landOn(o.arrive);
        else if (water.item === null && water.tap?.at) d.landOnBox(creekBox(water.tap.at));
        if (regs && o.paged) d.setStart(regs, o.arrive);
      }, reportFailure);
      return;
    }
    case "gauge": d.go({ type: "close" }); d.toTab("conditions"); d.go(openGauge(a.station)); return;
    case "box": { d.go({ type: "close" }); d.toTab(a.tab ?? "map"); const box = a.box; d.afterClose(() => d.landOnBox(box)); return; }
    case "map": d.go({ type: "close" }); d.toTab(a.tab ?? "map");
  }
}
