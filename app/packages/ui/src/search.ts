/**
 * WHAT THE MAP SHOWS WHILE YOU SEARCH — as data, so every surface shows the same thing.
 *
 * Riffle's search pane keeps a map pinned under the results: as you type it opens on the
 * best match and lights it; pick a town and it opens on the town and lights every water
 * within 25 km of it. That behaviour is a decision about WHICH water and WHICH box, and a
 * decision belongs in a hook (rule 25) — the phone draws it with a `MiniMap`, the desktop
 * will draw it with its own, and both must light the same water.
 *
 * `focusFor` is the whole decision, pure, so it is tested without a renderer. The hooks
 * below only fetch what it needs.
 */
import { useEffect, useMemo, useRef } from "react";
import {
  MAP_KEY, NEAR_KM, closeGauges, foldLakes, WATER_STATUS, SEARCH_BAR, SEARCH_FIND, boxAround, closedKey, duplicateNames, extentOf, nameKey, rankNear, seeLine, townBox, waterCaption,
  finfishOn, waterAnswers, waterStatusOn, watersNear, pointResult,
  reported, type AreaAsk, type PointResult, type Bbox, type Extent, type LatLon, type SalmonDot, type SalmonFacts, type SalmonMapStatus, type StatusIndex, type WaterStatus } from "@app/core";
import type { ItemId, NameHit, NearHit, PlaceHit, PointerHit, WaterSource, SectionId } from "@app/data";
import { useAsync, type Async } from "./async";
import { useLakeGroups, type MapAnswers } from "./hooks/lakeGroups";
import { gaugeHits, gaugeNow, type GaugeHit } from "./gaugeSearch";
import { idOfSource, sameNameLinesOf, townsOf, useSearch, warmSearchIndex, type CutHit, type SearchResults } from "./hooks";

/** (T927) How far round a boundary place's mark the map opens, km: the place and the water on each side of it. */
export const CUT_BOX_KM = 1.5;

/** (T1482) How far round a typed point the map opens, km. */
export const POINT_BOX_KM = 2;

/** What a map should do for the current search. Handed straight to `<Map fit highlight>`. */
export interface MapFocus {
  /**
   * Identity of the subject. The map moves when THIS changes and not otherwise — a
   * re-render with the same water must not yank a camera the reader has since panned.
   */
  key: string;
  /** Where to open. Null when the bundle cannot place the water — then only light it. */
  bbox: Bbox | null;
  /** Every section to draw as selected: the WHOLE water, not a point on it. */
  highlight: readonly SectionId[];
  /**
   * Whether the map should widen or tighten `bbox` against the geometry it actually loads.
   * True only for a water placed by evidence (gauges, towns — `fixOf`); false for a water placed by its own
   * outline (`extentOf`, every water in a release) and for a town, whose boxes are already exactly what is wanted.
   */
  refine: boolean;
  /** (T1742) The one lit water's own outline box, whatever `bbox` frames: where the map reads its line. None: a town, or a water placed by evidence. */
  outline?: Bbox;
  /** A point to mark — the town itself. */
  marker: LatLon | null;
  /** The caption under the map, composed here so every surface says the same thing. */
  caption: string;
}

/** A water, resolved enough to draw: its sections and where the bundle puts it. */
export interface Located {
  item: ItemId;
  name: string;
  sections: readonly SectionId[];
  extent: Extent | null;
  /** (T2200) it is a whole group of lakes, this one its biggest */
  lakes?: readonly ItemId[];
}

/** A town, and what is near it. */
export interface TownView {
  place: PlaceHit;
  near: readonly NearHit[];
  /** The sections of every water in `near`, so the map can light them all. */
  sections: readonly SectionId[];
}

const outlineOf = (w: Located): Pick<MapFocus, "outline"> => (w.extent?.basis === "outline" ? { outline: w.extent.bbox } : {});

/**
 * THE DECISION. A picked town wins over the water (it is a narrower question the reader
 * asked after typing); otherwise the water is shown; otherwise nothing, and the map stays
 * where the reader left it. Which water is "the" water — the best match for a query, or
 * the one the reader chose — is the caller's to say; see the two hooks below.
 */
export function focusFor(input: {
  town: TownView | null;
  best: Located | null;
  /**
   * A town to keep marked while a WATER is shown — the reader opened "water near Smithers"
   * and is now looking at one of them. The water is the subject; the pin says where they
   * were asking from.
   */
  pin?: PlaceHit | null;
  /**
   * (T927) A boundary place on the water: the map opens on it (`CUT_BOX_KM` round its mark), marks it and lights the
   * water. Its mark null (none stands there): the water's own box, unmarked.
   */
  spot?: { key: string; point: LatLon | null; words: string } | null;
  /** (T1482) A point the reader typed: the map opens on it (`POINT_BOX_KM` round it) and marks it; no water is lit. */
  point?: PointResult | null;
}): MapFocus | null {
  const { town, best, pin = null, spot = null, point = null } = input;
  if (!town && !best && point)
    return { key: `point:${point.text}`, bbox: boxAround(point.at, POINT_BOX_KM), highlight: [], refine: false, marker: point.at,
             caption: point.label };
  if (!town && best && spot) {
    return {
      key: spot.key,
      bbox: spot.point ? boxAround(spot.point, CUT_BOX_KM) : best.extent?.bbox ?? null,
      highlight: best.sections,
      refine: !spot.point && best.extent?.basis !== "outline",
      ...outlineOf(best),
      marker: spot.point,
      caption: SEARCH_FIND.cutCaption(spot.words, best.name),
    };
  }
  if (town) {
    const far = town.near.reduce((m, n) => Math.max(m, n.km), 0);
    const p = town.place;
    return {
      key: `place:${p.place}`,
      bbox: townBox(p, far),
      highlight: town.sections,
      refine: false,
      marker: { lat: p.lat, lon: p.lon },
      caption: watersNear(town.near.length, p.name),
    };
  }
  if (best) {
    return {
      key: `${best.lakes ? "lakes" : "item"}:${best.item}`,
      bbox: best.extent?.bbox ?? null,
      highlight: best.sections,
      // the water's own outline is already its shape; only evidence (gauges, towns) is refined against the tiles
      refine: best.extent?.basis !== "outline",
      ...outlineOf(best),
      marker: pin ? { lat: pin.lat, lon: pin.lon } : null,
      caption: waterCaption(best.name, best.extent !== null),
    };
  }
  return null;
}

/** The best match's sections and extent. Idle (loading forever) when there is none. */
export function useLocated(source: WaterSource, item: ItemId | null, lakes?: readonly ItemId[]): Async<Located | null> {
  return useAsync(
    async () => {
      if (!item) return null;
      // THE WATER'S OWN SHAPE (its parts' boxes) places it; the gauge-and-town evidence is asked only where the
      // source holds no geometry — it used to be all there was, and a lake with neither (Kooryet) went unplaced.
      const [water, box] = await Promise.all([source.water(item), source.waterBox(item)]);
      if (!water) return null;
      if (lakes) {
        // (T2200) a group: all its lakes' stretches, in one box
        const sections = await source.sectionsOfAll(lakes), boxes: Bbox[] = [];
        for (const l of lakes) { const b = l === item ? box : await source.waterBox(l); if (b) boxes.push(b); }
        const all: Bbox | null = boxes.length ? [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])),
                                                 Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3]))] : null;
        return { item, name: water.name, sections: [...sections] as unknown as SectionId[], extent: extentOf(all, null), lakes };
      }
      const extent = extentOf(box, box ? null : await source.locate(item));
      return { item, name: water.name, sections: water.sections, extent };
    },
    `located:${item}${lakes ? `:${lakes.length}` : ""}`,
    item !== null,
  );
}

/** What is near a town, with every nearby water's sections for the highlight. */
export function useTown(source: WaterSource, place: PlaceHit | null): Async<TownView | null> {
  return useAsync(
    async () => {
      if (!place) return null;
      try {
        // The source answers nearest first; the list reads MOST WORTH LISTING first —
        // importance against distance, decided in core (`rankNear`).
        const near = rankNear(await source.watersNear(place.place));
        const waters = await Promise.all(near.map((n) => source.water(n.item)));
        return {
          place, near,
          sections: waters.flatMap((w) => (w ? w.sections : [])),
        };
      } catch (err) {
        // (T264) a failed near read is named (console.error → the Updates log, logcat), then said (`nearFailed`). The
        // cold-start failure it once hid was the native SQLite race fixed in `drivers/serial.ts`; nothing retries it
        console.error(`near ${place.place}: ${err instanceof Error ? `${err.name}: ${err.message}` : String(err)}`);
        throw err;
      }
    },
    `town:${place?.place ?? ""}`,
    place !== null,
  );
}

/* ────────────────────────────────────────────────────────────────────────────────────────
 * LOOK, THEN GO.
 *
 * A result row answers "where is that?" and nothing else: (T48) tapping a WATER frames it on the main map behind the
 * results sheet and lights it; tapping a PLACE shows it at once — the map flies to it, its pin drops, the waters near it
 * light and its "Water near" list opens (owner 2026-10-21: no eye for places). The reader stays in search, free to tap
 * the next row and compare. LEAVING is a separate, deliberate act: the selected water row's open action, which opens
 * the water screen through `openWater` (the one opener; back returns to these results as they were).
 *
 * Kept pure here so "a tap never leaves" is a test, not a hope.
 * ──────────────────────────────────────────────────────────────────────────────────────── */

/** Something in the results the reader can point at: a water, a town, or (T927) a boundary place on a water. */
export type SearchTarget =
  /** (T2200) `lakes`: every lake of the group this one stands for, lit and framed together */
  | { kind: "water"; item: ItemId; name: string; lakes?: readonly ItemId[] }
  | { kind: "place"; place: PlaceHit }
  | { kind: "cut"; cut: CutHit }
  /** (T1482) a point the reader typed */
  | { kind: "point"; point: PointResult };

/** The key a target's row shares with the `MapFocus` it produces — how a row knows it is lit. */
export function targetKey(t: SearchTarget): string {
  return t.kind === "water" ? (t.lakes ? `lakes:${t.item}` : `item:${t.item}`) : t.kind === "cut" ? cutKey(t.cut) : t.kind === "point" ? `point:${t.point.text}` : `place:${t.place.place}`;
}

/** (T927) A boundary place's key: its water and its place (stream key + metres). */
export const cutKey = (c: CutHit): string => `cut:${c.item}:${c.at.blk}:${c.at.m}`;

/** What the reader has in hand on the search screen. */
export interface SearchPick {
  /**
   * The SELECTED row: the one tap chose it, the pinned map frames and lights it, and it alone
   * carries the go button. Nothing navigates by selecting.
   */
  selected: SearchTarget | null;
  /** The town whose "water near" list is open — a place row tapped (T48). */
  town: PlaceHit | null;
  /** (T2100) "Show all 6 places" pressed: every place found is listed, until the text changes. */
  allPlaces?: true;
  /** (T2211) "Show all 17 gauges" pressed: every gauge found is listed, until the text changes. */
  allGauges?: true;
  /** (T2200) "Show all 72 lakes" pressed: the group (its biggest lake) whose lakes are listed, until the text changes. */
  openLakes?: ItemId;
}

export const NO_PICK: SearchPick = { selected: null, town: null };

/**
 * WHERE THE READER WAS IN SEARCH: what they typed and what they had selected. Held by the Shell, not the sheet, so a
 * water opened from the results and back returns to the same query, the same results and the same selected row, with
 * the main map on the same water.
 */
export interface SearchMemory { q: string; pick: SearchPick }
export const NO_SEARCH: SearchMemory = { q: "", pick: NO_PICK };

/** Is this row the selected one — the one that shows the go button? */
export function isSelected(pick: SearchPick, t: SearchTarget): boolean {
  return pick.selected !== null && targetKey(pick.selected) === targetKey(t);
}

export type SearchAction =
  /** The query changed: a selection among the old results means nothing any more. */
  | { t: "typed" }
  /** A tap (or Enter) on a row: select it. */
  | { t: "select"; target: SearchTarget }
  /** The go button, which only the selected row carries. */
  | { t: "go"; target: SearchTarget }
  /** (T2100) The line "Show all 6 places". */
  | { t: "places" }
  /** (T2211) The line "Show all 17 gauges". */
  | { t: "gauges" }
  /** (T2200) The line "Show all 72 lakes" of the group whose biggest lake is `item`. */
  | { t: "lakes"; item: ItemId }
  /** "All results" from a town's list. */
  | { t: "back" };

/**
 * One step of the search screen: SELECT, THEN GO.
 *
 * The first tap on a water row selects it — the main map frames and lights it — and never navigates; tapping another row
 * moves the selection. (T2100, owner 2026-12-28 "B: Tap twice") A second tap on the selected row opens it, as its button does
 * (`Hit`). Only the selected water row carries the open action, and
 * only `go` on the SELECTED row acts: a go aimed at any other water (a stale press, a second pointer) selects it instead.
 * `leave` is the water to open, set only by going on a water. (T48) A PLACE needs no second step: selecting it (or
 * going on it) opens the town's list at once, with every water near it lit.
 */
export function searchStep(s: SearchPick, a: SearchAction):
    { pick: SearchPick; leave: ItemId | null } {
  switch (a.t) {
    case "typed":
      return { pick: NO_PICK, leave: null };
    case "back":
      return { pick: s.allPlaces || s.allGauges || s.openLakes ? { ...NO_PICK, ...(s.allPlaces && { allPlaces: true }), ...(s.allGauges && { allGauges: true }), ...(s.openLakes && { openLakes: s.openLakes }) } : NO_PICK, leave: null };
    case "lakes":
      return { pick: { ...s, openLakes: a.item }, leave: null };
    case "places":
      return { pick: { ...s, allPlaces: true }, leave: null };
    case "gauges":
      return { pick: { ...s, allGauges: true }, leave: null };
    case "select":
      // (T1482) a point, like a town, needs no second step: the map shows it at once; there is nothing to open
      if (a.target.kind === "place") return { pick: { ...s, selected: null, town: a.target.place }, leave: null };
      return { pick: { ...s, selected: a.target }, leave: null };
    case "go":
      if (a.target.kind === "place") return { pick: { ...s, selected: null, town: a.target.place }, leave: null };
      if (a.target.kind === "point") return { pick: { ...s, selected: a.target }, leave: null };
      if (!isSelected(s, a.target)) return { pick: { ...s, selected: a.target }, leave: null };
      return { pick: s, leave: a.target.kind === "cut" ? a.target.cut.item : a.target.item };
  }
}

/**
 * WHAT THE PINNED MAP IS ABOUT, in order: the row the reader tapped; else the town whose
 * list is open. A water looked at from inside a town's list keeps that town pinned. (T48) The main map behind a full
 * sheet follows only what was PICKED, never the typing: moving it under the typing is unseen work (T81 / Q17 dropped
 * the "follow the best match" branch, which nothing asked for).
 */
export function subjectOf(pick: SearchPick):
    { item: ItemId | null; place: PlaceHit | null; pin: PlaceHit | null; cut: CutHit | null; point?: PointResult } {
  const p = pick.selected;
  if (p?.kind === "water") return { item: p.item, place: null, pin: pick.town, cut: null };
  if (p?.kind === "point") return { item: null, place: null, pin: null, cut: null, point: p.point };
  // (T927) a boundary place: its water is the subject, the place where the map opens and its mark
  if (p?.kind === "cut") return { item: p.cut.item, place: null, pin: null, cut: p.cut };
  if (p?.kind === "place") return { item: null, place: p.place, pin: null, cut: null };
  if (pick.town) return { item: null, place: pick.town, pin: null, cut: null };
  return { item: null, place: null, pin: null, cut: null };
}

/** One group of results, in the order they are drawn. */
export type ResultGroup =
  /** (T2100) `places`: the ones listed (none: the line alone). `more`: the line that lists them all, null when they are. */
  | { kind: "places"; title: string; note: string; places: readonly PlaceHit[]; more: string | null }
  /** Group names that only point, each with its line (`seeLine`) and the waters it opens. */
  | { kind: "see"; title: string; pointers: readonly { hit: PointerHit; line: string }[] }
  | { kind: "waters"; title: string;
      /** (T2200) `lakes`: a group of lakes as one result, the biggest (`hit`) first */
      waters: readonly { hit: NameHit; dup: boolean; lakes?: readonly NameHit[] }[] }
  /** (T927) the book's boundary places: where a water's rules change */
  | { kind: "cuts"; title: string; cuts: readonly CutHit[] };

/** (T2100) How many places are listed before "Show all 6 places". */
const PLACES_FIRST = 2;

/**
 * THE BEST MATCH FIRST (T2100, owner 2026-12-28 "A: Best match"; until then every place stood above the waters): the waters
 * whose very name (or other name) was typed, then the places of that name, then the other waters. A place of another name is
 * behind "Show all 6 places" — unless no water was found by the letters typed (none, a close spelling, or the waters near a town: "near
 * hope", "prince geor"): then the first two are listed. What was typed exactly is the index's to say (`queryIndex`). A town stays APART from the
 * rivers: it is a question about the ground around it. Each water carries whether its name is shared with another in the list, which is
 * what earns it a "near Fernie".
 */
export function resultGroups(r: { waters: readonly NameHit[]; places: readonly PlaceHit[];
                                  pointers?: readonly PointerHit[]; area?: AreaAsk | null; fuzzy?: boolean;
                                  cuts?: readonly CutHit[]; exact?: ReadonlySet<string>; named?: boolean }, allPlaces = false,
                             groups: ReadonlyMap<ItemId, string> | null = null):
    ResultGroup[] {
  const out: ResultGroup[] = [];
  const dups = duplicateNames(r.waters), fold = (of: readonly NameHit[]) => foldLakes(of, (i) => groups?.get(i as ItemId) ?? null);
  const waters = (title: string, of: readonly NameHit[]) => {
    if (of.length) out.push({ kind: "waters", title, waters: fold(of).map((w) => ({ ...w, dup: dups.size > 0 && dups.has(nameKey(w.hit.name)) })) });
  };
  const n = fold(r.waters).length;
  // (T247) a unit or region asked for says so; a typo forgiven says so; else the count as before
  const title = r.area ? (r.area.code.endsWith("-") ? SEARCH_FIND.inUnits(r.area.code, n) : SEARCH_FIND.inArea(r.area, n))
    : r.fuzzy ? SEARCH_FIND.closeSpellings(n) : `${n} named ${n === 1 ? "water" : "waters"}`;
  // with no place to stand between them the waters are one list
  const best = r.places.length ? r.waters.filter((w) => r.exact?.has(w.item)) : [];
  waters(title, best);
  if (r.places.length) {
    const places = allPlaces ? r.places : (r.named ? r.places.filter((p) => r.exact?.has(p.place)) : r.places).slice(0, PLACES_FIRST);
    out.push({ kind: "places", title: places.length === 1 ? "Place" : "Places", note: `water within ${NEAR_KM} km`, places,
               more: places.length < r.places.length ? SEARCH_BAR.allPlaces(r.places.length) : null });
  }
  // A GROUP NAME THAT ONLY POINTS (owner 2026-10-22) comes before the waters: "Tee Pee Lakes" typed is a question the
  // book answers with "see Friday, Saturday and Sunday Lakes", and the three Tepee polygons below it are those waters.
  if (r.pointers?.length)
    out.push({ kind: "see", title: SEARCH_BAR.seeHead,
               pointers: r.pointers.map((hit) => ({ hit, line: seeLine(hit) })) });
  waters(best.length ? SEARCH_BAR.otherWaters : title, r.waters.filter((w) => !best.includes(w)));
  // (T927) THE BOUNDARY PLACES come after the waters, always, even when the waters were found only by a close spelling
  // (owner 2026-12-17: "In search where rules change should show up below the waterbodies")
  if (r.cuts?.length) out.push({ kind: "cuts", title: SEARCH_FIND.cutsHead, cuts: r.cuts });
  return out;
}

/**
 * The search screen's map and its town list, from what the reader has picked. ONE town fetch serves both the open
 * list and the map: inside a town's list the subject is that town or a water near it.
 */
export function useSearchView(source: WaterSource, pick: SearchPick):
    { focus: MapFocus | null; town: Async<TownView | null> } {
  const subject = subjectOf(pick);
  const lakes = pick.selected?.kind === "water" ? pick.selected.lakes : undefined;
  const located = useLocated(source, subject.item, lakes);
  const townPlace = pick.town ?? subject.place;
  const town = useTown(source, townPlace);
  const best = located.state === "ready" ? located.value : null;
  const tv = town.state === "ready" ? town.value : null;
  const focus = useMemo(
    () => focusFor({
      town: subject.place && tv?.place.place === subject.place.place ? tv : null,
      // Only the located water that IS the current subject — a slow answer for the
      // previous keystroke must not light the wrong river.
      best: best && best.item === subject.item && best.lakes?.length === lakes?.length ? best : null,
      pin: subject.pin,
      spot: subject.cut ? { key: cutKey(subject.cut), point: subject.cut.point, words: subject.cut.words } : null,
      point: subject.point ?? null,
    }),
    [subject.place, subject.item, lakes, subject.pin, subject.cut, subject.point, tv, best]);
  // A town list reads only ITS town's answer, never a stale one for another.
  const stale = pick.town !== null && tv !== null && tv.place.place !== pick.town.place;
  const mine: Async<TownView | null> = stale ? { state: "loading", value: null, error: null }
                                             : town;
  return { focus, town: mine };
}

/**
 * (T48) HOW HIGH THE RESULTS SHEET STANDS over the main map: FULL while the reader is choosing (nothing picked — the
 * keyboard up, the map dimmed under it), HALF while they look (a water framed, a town's list open — the map clear above,
 * the list below). Typing again forgets the pick (`searchStep` "typed"), so the sheet rises again.
 */
export type SearchSheetSize = "full" | "half";
export function searchSheet(pick: SearchPick): SearchSheetSize {
  return pick.selected !== null || pick.town !== null ? "half" : "full";
}

/** Everything search draws, from what the reader typed and picked: the rows' answers, and what the main map shows. */
export interface SearchSession {
  /** The results the rows draw (the last answer held while the next loads, so neither the list nor the map flashes). */
  results: SearchResults;
  /** At least two letters typed. */
  typed: boolean;
  /** Typed, the first answer not in yet: the spinner. */
  busy: boolean;
  /** The search could not read the source. */
  failed: boolean;
  /** Typed, answered, nothing found. */
  none: boolean;
  /** What the main map frames, lights and pins (`focusFor`), or null: the map stays where the reader left it. */
  focus: MapFocus | null;
  /** The open town's list. */
  town: Async<TownView | null>;
  size: SearchSheetSize;
  /** (T1425 pick B) the lines of the waters whose name another shares (`sameNameLinesOf`): item -> "Cariboo · near 100 Mile
   *  House"; null until read (a row then reads as before) */
  sameNames: ReadonlyMap<string, string> | null;
  /** (T2200) the found lakes that are one result with others -> their group (`useLakeGroups`); absent or empty: none known */
  lakeGroups?: ReadonlyMap<ItemId, string>;
  /** (T1482) the point the search text reads as ("49.0975, -121.9671", the town it is near); null: none */
  point: PointResult | null;
  /** (T2196) the river gauges whose name or number matches, all of them (T2211) */
  gauges: readonly GaugeHit[];
}

/**
 * (T48) ONE SEARCH SESSION, read by the Shell: the sheet's rows and the main map behind it come from this one value, so
 * the list and the map can never disagree about which water is lit. `open` false asks nothing (search is closed).
 */
const NO_ANSWERS: MapAnswers = { index: null, salmon: null };
export function useSearchSession(source: WaterSource, memory: SearchMemory, open: boolean, map: MapAnswers = NO_ANSWERS, feed?: { index(): Promise<{ stations: Record<string, { percentile: number | null }> } | null> }): SearchSession {
  const { q, pick } = memory;
  // (T247) the index is built the moment search opens, so the first keystroke finds it ready
  useEffect(() => { if (open) warmSearchIndex(source); }, [open, source]);
  const hits = useSearch(source, open ? q : "");
  const last = useRef<SearchResults>({ waters: [], places: [], pointers: [] });
  if (hits.state === "ready") last.current = hits.value;
  const typed = open && q.trim().length >= 2;
  const results = typed ? last.current : EMPTY_RESULTS;
  // (T247) answered = the hook has answered THIS query (it waits out the debounce and, the first time, the index's build):
  // until then an older answer is on screen and "nothing found" is not yet true
  const answered = hits.state === "ready" && hits.value.query === q.trim();
  const lakeGroups = useLakeGroups(source, results.waters, open, map);
  const { focus, town } = useSearchView(source, open ? pick : NO_PICK);
  // (T1425) read once per source, when search opens (the index it reads is being built then too)
  const same = useAsync(() => sameNameLinesOf(source), `same-names:${idOfSource(source)}`, open);
  // (T1482) a point typed or pasted: the towns it may be near come from the index search already builds
  const towns = useAsync(() => townsOf(source), `point-towns:${idOfSource(source)}`, open);
  const point = useMemo(() => (typed ? pointResult(q.trim(), towns.value ?? []) : null), [typed, q, towns.value]);
  // (T2196) only gauges that report: one that closed has nothing to open
  const points = useAsync(async () => {
    const [all, idx] = await Promise.all([source.gaugePoints(), feed?.index().catch(reported(null)) ?? null]);
    return idx ? all.filter((g) => idx.stations[g.station]).map((g) => ({ station: g.station, name: g.name, now: gaugeNow(idx.stations[g.station]) })) : [];
  }, `search-gauges:${idOfSource(source)}`, open && !!feed);
  // for the words the list was answered for, so the rows change together and not at every letter
  const asked = typed ? last.current.query ?? "" : "";
  // (T2211) a slip is forgiven only where nothing has the very name typed: "elk lake" is not a slip for a gauge
  const close = useMemo(() => { let of: ((q: string, limit: number) => GaugeHit[]) | null = null;
    return (q: string, limit: number) => (of ??= closeGauges((points.value ?? []).flatMap((g) => (g.name ? [{ ...g, name: g.name }] : []))))(q, limit); }, [points.value]);
  const sure = !!results.named || !!results.exact?.size;
  const gauges = useMemo(() => (asked ? gaugeHits(asked, points.value ?? [], sure ? null : close) : NO_GAUGES), [asked, points.value, sure, close]);
  const held = last.current;
  const busy = typed && !answered && hits.state !== "failed" && !held.waters.length && !held.places.length
    && !held.pointers.length && !held.cuts?.length;
  const failed = typed && hits.state === "failed";
  const none = typed && answered && point === null && !results.waters.length && !results.places.length
    && !results.pointers.length && !results.cuts?.length && !gauges.length;
  const size = searchSheet(pick), sameNames = same.value ?? null;
  // one value while nothing in it changes, so a letter typed does not draw a list of thousands again before its answer is in
  return useMemo(() => ({ results, typed, town, focus, sameNames, lakeGroups, point, gauges, busy, failed, none, size }),
    [results, typed, town, focus, sameNames, lakeGroups, point, gauges, busy, failed, none, size]);
}

const NO_GAUGES: readonly GaugeHit[] = [];
const EMPTY_RESULTS: SearchResults = { waters: [], places: [], pointers: [] };

/**
 * THE STATUS A RESULT ROW WEARS — a water in the search results or in the list of water near a
 * town, on `on` — ALWAYS passed, the day the map is on (T620 G1: a default of today is how a row once disagreed with its line). The same answer the map colours its line by: the status
 * index, read through `waterStatusOn` in @app/core. Null when there is no index (not loaded, or
 * refused for another atlas) — the row then draws no status at all, never a guessed one.
 */
export function rowStatus(item: ItemId, index: StatusIndex | null,
                          on: Date): WaterStatus | null {
  return waterStatusOn(index, item, on);
}

/** A row's dot (`status`), or the Salmon view's (`salmon`: one per answer the map draws the water in; null: the view is Game fish). */
export interface RowDots { readonly status: WaterStatus | null; readonly salmon: readonly SalmonDot[] | null }

/**
 * (T2100) THE WORD BESIDE A ROW'S DOT, on screen and aloud: the map key's own. With another day picked (`day`; null: today) closed names
 * it, as the key does ("Closed Jan 5"), and the open answers have no word: nothing in search's sheet says the day they are for. No access is so every day.
 */
export function dotWord(dot: WaterStatus | SalmonDot, salmon: boolean, day: Date | null): string | null {
  if (dot === "no_access") return MAP_KEY.status.no_access;
  if (day) return dot === "closed" ? closedKey(day) : null;
  return salmon ? MAP_KEY.salmon[dot as SalmonMapStatus] : WATER_STATUS[dot as WaterStatus].label;
}

/** What the rows of one list read their dots from: `facts` the salmon the map holds (null: none read, and the map draws the book alone
 *  too), `salmon` the map is in the Salmon view, `on` its day,
 *  `day` that day when another than today is picked (null: today). */
export interface DotReads {
  readonly source: WaterSource; readonly index: StatusIndex | null; readonly facts: SalmonFacts | null; readonly salmon: boolean; readonly on: Date; readonly day: Date | null;
}

/**
 * (T1733, T1734) THE ROW'S DOTS AS THE MAP DRAWS THE WATER. Game fish: `rowStatus`, with the day's DFO closures of all fishing over it.
 * Salmon: the answers of the water's stretches in the Salmon map. The water's sections are read only when they decide (the Salmon view, or
 * a day DFO closes some stretch to all fishing); until they are in, the row says nothing rather than another view's answer.
 */
export function useRowDots(item: ItemId, r: DotReads): RowDots {
  const book = rowStatus(item, r.index, r.on);
  const asks = r.salmon ? r.facts !== null : r.index !== null && book !== "closed" && finfishOn(r.facts, r.on);
  const water = useAsync(() => r.source.water(item), `row-sections:${idOfSource(r.source)}:${item}`, asks);
  if (!asks) return r.salmon ? { status: null, salmon: [] } : { status: book, salmon: null };
  // a read that failed is reported by `useAsync`; a water this release does not hold has no sections to ask about
  const sections = water.state === "ready" ? (water.value?.sections ?? []).map(Number) : null;
  const both = sections && waterAnswers(r.index, item, sections, r.facts, r.on);
  return r.salmon ? { status: null, salmon: both ? both.salmon : [] } : { status: both && both.gameFish, salmon: null };
}
