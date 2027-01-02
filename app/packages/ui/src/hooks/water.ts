/**
 * ONE WATER, AND FINDING ONE: its name and sections, the sections its Conditions map holds, its box, which water a reach
 * belongs to, and search over names, places and pointers.
 */
import { useMemo, useRef } from "react";
import type { ItemId, NameHit, PlaceHit, PointerHit, WaterSource, SectionId, Water } from "@app/data";
import { SEARCH_SLICE_MS, onePerPlace, queryIndex, rankNear, runSliced, sameNameOfOne, sameNameOfIndexSteps, searchIndexSteps, type AreaAsk, type IndexWater, type OtherName, type SearchIndex, type TownLists, loadOnceFor, nearbyWaters, regionNumbers } from "@app/core";
import type { StreamPlace } from "@app/data/regs/place";
import { useAsync, useAsyncQuiet, useDebounced, type Async } from "../async";
import { useAskAgain, useRetried } from "../askAgain";
import { askOnce, peekAnswer } from "../answers";

/**
 * One water — its name and its sections. What the water sheet titles itself with.
 *
 * No regulations: they are not integrated (see `regulations.ts` in @app/core). The sheet
 * renders a placeholder where they will go.
 */
/** (T286) Held, except in the test bed's "before" build (`EXPO_PUBLIC_REGS_ONE_BY_ONE=1`). */
const held = (): boolean => (globalThis as { __regsOneByOne?: boolean }).__regsOneByOne !== true;

export function useWater(source: WaterSource, item: ItemId | null): Async<Water | null> {
  // (T286) asked once per source and held: a water opened again (its Regulations, its Conditions, its Map) names
  // itself in the very first render
  const key = `water-item:${item}`;
  return useAsync(
    () => (!item ? Promise.resolve(null) : held() ? askOnce(source, key, () => source.water(item), Infinity) : source.water(item)),
    key,
    item !== null,
    undefined,
    () => (item && held() ? peekAnswer<Water | null>(source, key, Infinity) : null),
  );
}

/**
 * (T2096) WHETHER THE APP DOES NOT HAVE THIS WATER: true only once the release was read and does not hold it. Never while it is read, nor
 * when it cannot be (that is the view's failure, which it says and reports): it is then asked again until there is an answer.
 */
export function useWaterGone(source: WaterSource, item: ItemId | null): boolean {
  const ask = useAskAgain(), key = `water-item:${item}`;
  // the answer names its water: for one render after a step to another one, the last water's is still in hand
  const known = () => { const k = item ? peekAnswer<Water | null>(source, key, Infinity) : null; return k && { value: { item, water: k.value } }; };
  const read = useAsyncQuiet(async () => ({ item, water: item ? await askOnce(source, key, () => source.water(item), Infinity) : null }),
                             `${key}#${ask.n}`, item !== null, undefined, known);
  useRetried(ask, read.state, key);
  return item !== null && read.state === "ready" && read.value.item === item && read.value.water === null;
}

/**
 * (T175) THE SECTIONS A WATER'S CONDITIONS MAP HOLDS AT EVERY ZOOM: the named water's own (`water.sections`), or — an
 * unnamed reach — the tapped section alone. What `MapProps.waterLine` keeps from the tiles; never a geometry.
 */
export function waterLineSections(water: Water | null, item: ItemId | null,
                                  tapSid: SectionId | null): readonly SectionId[] {
  if (item !== null && water?.item === item) return water.sections;
  return tapSid !== null ? [tapSid] : [];
}

/** `waterLineSections` for a water read from the source (the named water's sections once read; the tap meanwhile). */
export function useWaterLine(source: WaterSource, item: ItemId | null, tapSid: SectionId | null): readonly SectionId[] {
  const w = useWater(source, item);
  const water = w.state === "ready" ? w.value ?? null : null;
  return useMemo(() => waterLineSections(water, item, tapSid), [water, item, tapSid]);
}

/** (T175) A water's box from the release (`WaterSource.waterBox`): where its map frames it and (T1742) reads its line. With its state (T1535): a page that holds its map's place waits on `loading`. */
export function useWaterBoxRead(source: WaterSource, item: ItemId | null) {
  return useAsync(() => (item ? source.waterBox(item) : Promise.resolve(null)), `water-box:${item}`, item !== null);
}

/**
 * (T927) A boundary place found by search: where a water's rules change ("Greendale Trestle" on the Cowichan River). `at`
 * is THE PLACE (stream key + metres, AGENTS 5) its water opens at; `point` where its map mark stands (null: none).
 */
export interface CutHit {
  item: ItemId;
  /** the water's name */
  water: string;
  /** the place's words */
  words: string;
  /** the other name of the place the query matched (null: its words) */
  matchedAs: string | null;
  at: StreamPlace;
  point: { lat: number; lon: number } | null;
}

export interface SearchResults {
  waters: readonly NameHit[];
  places: readonly PlaceHit[];
  /** (T927) the book's boundary places the query names (absent: none asked) */
  cuts?: readonly CutHit[];
  /** Group names that only point ("Tee Pee Lakes: see Friday Lake, …"), each leading to the waters it names. */
  pointers: readonly PointerHit[];
  /** (T247) the management unit or region the query named ("2-8", "region 2"): the waters are that area's */
  area?: AreaAsk | null;
  /** (T247) the waters were found through a typo-tolerant match: nothing matched as typed */
  fuzzy?: boolean;
  /** (T2100) the waters and places whose very name was typed, and whether any water was found by the letters typed (`queryIndex`) */
  exact?: ReadonlySet<string>;
  named?: boolean;
  /** (T247) the (debounced, trimmed) query these answer, so a screen can tell "answered, nothing found" from "not answered yet" */
  query?: string;
}

/**
 * (T247) THE SEARCH INDEX, once per source: read the searchable set from the source (`WaterSource.searchIndex`) and build
 * it (`buildSearchIndex`); every keystroke after is an in-memory question (`queryIndex`). A failed read is not cached: it
 * fails the search asked then (T368), and the next keystroke asks again.
 */
export type WaterIndex = SearchIndex<IndexWater, PlaceHit>;
const INDEXES = loadOnceFor<WaterSource, WaterIndex>();
export const searchIndexOf = (source: WaterSource): Promise<WaterIndex> => INDEXES.get(source, () =>
  // (T1578) built in slices: on a phone the build held the JS thread about a second while the first card of a session opened
  searchable(source).then((d) => runSliced(searchIndexSteps(d), SEARCH_SLICE_MS)));
/** What the index is built from, read once. */
const SEARCHABLE = loadOnceFor<WaterSource, Awaited<ReturnType<WaterSource["searchIndex"]>>>();
const searchable = (source: WaterSource) => SEARCHABLE.get(source, () => Promise.resolve().then(() => source.searchIndex()));
/** Every town as the release has it, from that same read. */
export const townsOf = (source: WaterSource): Promise<readonly PlaceHit[]> => searchable(source).then((d) => d.places);
/**
 * (T1425 pick B) THE SHARED-NAME LINES, once per source: item -> "Cariboo · near 100 Mile House" for every water whose
 * name another shares (`sameNameOfIndex` over the search index and `itemPoints`). A water of its own name is absent. A
 * failed read is not cached (as the index).
 */
/** a source's number in a hook's key: a new source (another release) asks again */
const SOURCE_IDS = new WeakMap<WaterSource, number>();
let nextSourceId = 0;
export const idOfSource = (s: WaterSource): number => {
  let i = SOURCE_IDS.get(s);
  if (i === undefined) SOURCE_IDS.set(s, i = ++nextSourceId);
  return i;
};
const SAME_NAMES = loadOnceFor<WaterSource, ReadonlyMap<string, string>>();
export const sameNameLinesOf = (source: WaterSource): Promise<ReadonlyMap<string, string>> => SAME_NAMES.get(source, () =>
  // the points after the index: a first search waits for the index alone, never for these thousands of rows
  searchIndexOf(source).then(async (ix) => [ix, await source.itemPoints()] as const).then(([ix, pts]) => runSliced(sameNameOfIndexSteps(ix.waters, pts, ix.places)))
    .then((lines) => { WHOLE.set(source, lines); return lines; }));
/** Those lines once they are in: a water opened from search says its own in its first render. */
const WHOLE = new WeakMap<WaterSource, ReadonlyMap<string, string>>();
/** One water's line, read for the waters of its name alone: a page that opens does not wait for search's whole list. */
const sameNameLineOf = async (source: WaterSource, item: ItemId): Promise<string | null> => {
  const whole = WHOLE.get(source);
  if (whole) return whole.get(item) ?? null;
  const same = await source.sameNames(item);
  if (!same) return null;
  let towns = ONCE_EACH.get(same.places);
  if (!towns) ONCE_EACH.set(same.places, towns = onePerPlace(same.places));
  return sameNameOfOne(same.waters, same.points, towns).get(item) ?? null;
};
/** A release's towns with the doubled ones out, worked out once. */
const ONCE_EACH = new WeakMap<readonly PlaceHit[], readonly PlaceHit[]>();
/** (T1425 pick B) The line under a water's name where its name is shared, else null (`sameNameLinesOf`). */
export function useSameNameLine(source: WaterSource, item: ItemId | null): Async<string | null> {
  const key = `same-name:${idOfSource(source)}:${item ?? ""}`;
  return useAsync(() => (item ? askOnce(source, key, () => sameNameLineOf(source, item), Infinity) : Promise.resolve(null)), key, item !== null, undefined,
                  () => { const whole = WHOLE.get(source); return !item ? null : whole ? { value: whole.get(item) ?? null } : peekAnswer<string | null>(source, key, Infinity); });
}
/**
 * (T1923) The other names a water's page says ("Also called Jones Lake"), held per source as the water itself; empty until
 * read, and where a release has none.
 */
export function useOtherNames(source: WaterSource, item: ItemId | null): readonly OtherName[] {
  return useAsync(() => (item ? source.otherNames(item) : Promise.resolve(NO_NAMES)),
                  `other-names:${idOfSource(source)}:${item ?? ""}`, item !== null).value ?? NO_NAMES;
}
/** (T1152) The waters named at the foot of a water's Rules page, and the region pages it is in; null: none to name, or not read yet. */
export function useNearbyWaters(source: WaterSource, item: ItemId | null, part: number): { readonly waters: readonly { readonly item: ItemId; readonly name: string; readonly part: number }[]; readonly regions: readonly number[] } | null {
  return useAsync(async () => {
    const near = item && source.nearbyWaters ? await source.nearbyWaters(item, part) : null;
    return near && { waters: nearbyWaters(near, near.hits).map((h) => ({ item: h.item as ItemId, name: h.name, part: h.part })), regions: regionNumbers(near.regions) };
  }, `nearby:${idOfSource(source)}:${item ?? ""}:${part}`, item !== null).value ?? null;
}
const NO_NAMES: readonly OtherName[] = [];
/** Start building the index before the reader types (search opens): the first keystroke then finds it ready. */
export function warmSearchIndex(source: WaterSource): void {
  searchIndexOf(source).catch(() => {});
}

/** One index answer as the rows draw it: `NameHit`s (the alias it was found by, where each name came from, the area). */
function indexHits(ix: WaterIndex, q: string, limit: number, placeLimit: number, lists: TownLists | null = null): Omit<SearchResults, "pointers" | "query"> & { askTowns: readonly PlaceHit[] } {
  const a = queryIndex(ix, q, limit, placeLimit, lists);
  return {
    askTowns: a.askTowns,
    waters: a.waters.map((w): NameHit => ({
      item: w.item as ItemId, name: w.name, kind: w.kind, matchedAs: w.matchedAs,
      pieces: w.pieces, size: w.size, areaHa: w.areaHa, near: w.near,
      regions: w.regions, mus: w.mus })),
    places: a.places, area: a.area, fuzzy: a.fuzzy, exact: a.exact, named: a.named,
    cuts: a.cuts.map((c): CutHit => ({
      item: c.item as ItemId, water: c.water.name, words: c.words, matchedAs: c.matchedAs, at: { blk: c.blk, m: c.m },
      point: c.lat !== null && c.lon !== null ? { lat: c.lat, lon: c.lon } : null })),
  };
}

/**
 * (T1835) THE INDEX'S ANSWER, with the towns' stored lists read where it asks for them ("roche lake kamloops": the index holds one
 * town for each water, the list every water near the town; "near kelowna": that list itself, in the order its own row shows). A list that cannot be read fails the search, as the index does.
 */
export async function searchWaters(source: WaterSource, q: string, limit: number, placeLimit: number): Promise<Omit<SearchResults, "pointers" | "query">> {
  const ix = await searchIndexOf(source);
  const { askTowns, ...first } = indexHits(ix, q, limit, placeLimit);
  if (!askTowns.length) return first;
  const lists = new Map(await Promise.all(askTowns.map(async (p) =>
    [p.place as string, rankNear(await source.watersNear(p.place)).map((n) => n.item as string)] as const)));
  const { askTowns: _read, ...full } = indexHits(ix, q, limit, placeLimit, lists);
  return full;
}

/** How many group names that only point a search shows: a few, above the waters (`resultGroups`). */
export const POINTER_LIMIT = 3;

/**
 * HOW LONG THE SEARCH BOX WAITS after the last keystroke before it asks: 100 ms (owner 2026-12-31; 200 ms from 2026-10-20 until then).
 *
 * (T247) A search is the in-memory index's (`searchIndexOf`), some 55-65 ms in a phone's engine (Hermes, a cloud machine), so the wait
 * was most of what a reader waited for. A burst of letters under 100 ms apart is ONE query; a slower typist gets one per letter.
 * Pinned with fake timers in search.debounce.render.test.tsx (a burst of keystrokes -> exactly one search).
 */
export const SEARCH_DEBOUNCE_MS = 100;

/** Names and aliases, plus the towns you can ask "what is near here" about. Debounced: see `SEARCH_DEBOUNCE_MS`. */
export function useSearch(
  source: WaterSource,
  query: string,
  // (T1981, Dawson 2026-12-25 on r75-walk-3: "Show all please. Maybe with pagnination?") every water found, so the number over the list is true;
  // the list draws its rows a screen at a time, as the reader scrolls
  limit = Infinity,
  debounceMs = SEARCH_DEBOUNCE_MS,
): Async<SearchResults> {
  const q = useDebounced(query.trim(), debounceMs);
  const asked = useRef(q);
  asked.current = q;
  return useAsync(
    async () => {
      if (q.length < 2) return { waters: [], places: [], pointers: [], query: q };
      // (T368, owner Q3) ONE search: an index that cannot be read FAILS the search (said, reported) — never a silent
      // fall back to a weaker exact/substring search that answers differently
      // letters typed while the index is still built: only the newest is answered then, not each in turn before it
      await searchIndexOf(source);
      if (asked.current !== q) return { waters: [], places: [], pointers: [], query: q };
      const [indexed, pointers] = await Promise.all([searchWaters(source, q, limit, 6), source.searchPointers(q, POINTER_LIMIT)]);
      return { ...indexed, pointers, query: q };
    },
    `search:${q}:${limit}`,
  );
}

/**
 * Which water a reach belongs to, by name.
 *
 * One indexed read, so a screen can put a TITLE on itself without listing the whole water.
 * The Conditions screen once had no title at all because the only thing that knew a water's
 * name also read everything else about it.
 */
export function useWaterName(
  source: WaterSource, section: SectionId | null,
): Async<{ item: ItemId; name: string; kind: string } | null> {
  return useAsync(
    () => (section ? source.waterFor(section) : Promise.resolve(null)),
    `water:${section ?? ""}`,
    section !== null,
  );
}
