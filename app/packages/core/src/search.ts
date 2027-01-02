/**
 * SEARCH — which water a person meant, and where on the ground it is.
 *
 * Pure: the bundle hands over candidates and facts, this decides the order and the camera.
 * It lives in core because the answer to "which Elk River did they mean" must be the same
 * on the phone, on mobile web and on the desktop, and a ranking written into a component
 * is a ranking the other two surfaces re-invent.
 *
 * TWO QUESTIONS, KEPT APART.
 *
 *  1. ORDER. A match's QUALITY comes first — exact, then prefix, then a word inside the
 *     name, then anywhere — and only among equally good matches does the bigger water win.
 *     "elk" must offer the Elk River that drains 10,000 km² before the one that drains
 *     1,000, but it must never put "Welkin Creek" (a contains match on a big water) above
 *     "Elk Lake" (a prefix match on a small one): nobody typing "elk" meant Welkin.
 *
 *  2. PLACE (`searchGeometry.ts`). The bundle carries no geometry, so where a water IS has to be worked out from
 *     what it does carry: gauges and stocking sites that sit ON the water (exact points),
 *     and the precomputed distance from every town within 25 km (a ring each). `fixOf`
 *     turns those into a box the camera can open on; the map then refines it against the
 *     real tile geometry (`refineFit`), because an estimate is a starting point, not an
 *     outline.
 */
import { NEAR_KM, sizeSignal } from "./near";
import { nameKey, searchKey } from "./searchKey";
import { areaPhrase } from "./searchIndex";
import { waterNoun } from "./regs/words";
import type { LatLon } from "./searchGeometry";

/** What search compares — the one key the SQL filter and this ranking share (T114, `./searchKey`). */
export { nameKey, searchKey } from "./searchKey";

/**
 * HOW GOOD A MATCH IS, lower is better. The ladder is the ranking's first key.
 *
 *   0 the name, exactly            "chilliwack river"
 *   2 the name starts with it      "chilliwack riv"
 *   2 an alias, exactly            "vedder river" -> Chilliwack River
 *   3 an alias starts with it
 *   4 a word in the name does      "chilliwack" -> "Upper Chilliwack River"
 *   5 a word in an alias does
 *   6 anywhere in the name         "illiwa"
 *   7 anywhere in an alias
 *   null — no match at all
 *
 * An exact ALIAS ties with a name prefix rather than beating it, and that was measured:
 * two small Elk Lakes carry the alias "Elk", so "elk" put two ponds above the Elk River
 * that drains the Rockies. Tied, size decides — which is what a reader typing "elk" meant.
 */
export function matchTier(query: string, name: string, alias: string | null = null):
    number | null {
  const q = searchKey(query);
  if (!q) return null;
  const tierOf = (text: string, isAlias: boolean): number | null => {
    const t = searchKey(text);
    const a = isAlias ? 1 : 0;
    if (t === q) return isAlias ? 2 : 0;
    if (t.startsWith(q)) return 2 + a;
    if (t.split(/[\s\-(/]+/).some((w) => w.startsWith(q))) return 4 + a;
    if (t.includes(q)) return 6 + a;
    return null;
  };
  const byName = tierOf(name, false);
  const byAlias = alias ? tierOf(alias, true) : null;
  if (byName === null) return byAlias;
  if (byAlias === null) return byName;
  return Math.min(byName, byAlias);
}

/** What the ranking needs to know about one candidate. */
export interface Candidate {
  name: string;
  /** stream | lake | wetland — which size figure speaks for it (`sizeSignal`). */
  kind: string;
  /** The alias that matched, if the query found it by another name. */
  matchedAs: string | null;
  /**
   * How notable a STREAM is — the FWA stream magnitude of its biggest reach. Null when the
   * bundle has no such figure (lakes carry none). Null sorts as small, never as big.
   */
  size: number | null;
  /** How big a LAKE is, in hectares (`item.area_ha`). Null for a stream. */
  areaHa: number | null;
  /** How many reaches it is drawn as. A tie-break after size: more water, more notable. */
  pieces: number;
}

/**
 * Order candidates for a query: match tier, then size (`sizeSignal` — a lake by its area, a
 * stream by its magnitude, on one log scale, the SAME signal the near-place list ranks by),
 * then pieces, then the shorter name, then alphabetically — so the order is total and a
 * re-render never reshuffles equals. Candidates that do not match at all are dropped rather
 * than sorted last.
 */
export function rankWaters<T extends Candidate>(query: string, hits: readonly T[]): T[] {
  const scored = hits
    .map((h) => ({ h, tier: matchTier(query, h.name, h.matchedAs),
                   size: sizeSignal(h.kind, h.size, h.areaHa) }))
    .filter((x): x is { h: T; tier: number; size: number } => x.tier !== null);
  scored.sort((a, b) =>
    a.tier - b.tier
    || b.size - a.size
    || b.h.pieces - a.h.pieces
    || a.h.name.length - b.h.name.length
    || a.h.name.localeCompare(b.h.name));
  return scored.map((x) => x.h);
}

/**
 * Which hits share a display name with another hit — the ones that need a "where".
 *
 * Two rows reading "Elk River" with nothing else on them are one choice presented twice;
 * the reader cannot pick. So a duplicate always carries its location line, and a unique
 * name does not have to.
 */
export function duplicateNames(hits: readonly { name: string }[]): Set<string> {
  const seen = new Map<string, number>();
  for (const h of hits) { const k = nameKey(h.name); seen.set(k, (seen.get(k) ?? 0) + 1); }
  return new Set([...seen].filter(([, n]) => n > 1).map(([k]) => k));
}

/** One town near a water, and how far the water comes to it. */
export interface NearPlace extends LatLon {
  name: string;
  kind: string;
  km: number;
}

/**
 * The town to describe a water by — "near Fernie".
 *
 * Not simply the nearest named place: that is often a locality nobody has heard of — the
 * Elk River's nearest name is "Mosquito Flats", 100 m off, while it runs through Fernie
 * 440 m further on. So each kind of place carries a handicap in km, and the smallest
 * handicapped distance wins: a city a few km off beats a hamlet on the bank, but a
 * locality ON the water still beats a city 20 km away.
 */
export const HANDICAP_KM: Readonly<Record<string, number>> = {
  city: 0, town: 0.5, village: 3, suburb: 3, neighbourhood: 4, quarter: 4,
  hamlet: 5, locality: 6,
};
/** A kind not listed above. (T182) The release cuts core's `item_near` by these two — held equal by a test. */
export const UNKNOWN_HANDICAP_KM = 6;
/**
 * (T1815, owner 2026-12-23) Names a water is never "near": a launch, a beach or a camp that tells nobody where it is, and the
 * plateaus and plains as big as a region. The next place names the water. The release leaves them out too — held equal by a test.
 */
export const NEAR_NEVER: readonly string[] = [
  "Boat Launch", "Cat Lake Dog Beach", "Cayoosh Resort Protest Camp", "Dease Plateau", "Fraser Plateau",
  "Interior Plateau", "Liard Plain", "Liard Plateau", "Mid Valley Fisheries Enhancement", "Nechako Plateau",
  "Nisutlin Plateau", "Squamish Riverside Day Use Area", "Stikine Plateau", "Teslin Plateau", "Thompson Plateau",
];
export function describeBy(near: readonly NearPlace[]): NearPlace | null {
  const cost = (p: NearPlace) => p.km + (HANDICAP_KM[p.kind] ?? UNKNOWN_HANDICAP_KM);
  return near.filter((p) => !NEAR_NEVER.includes(p.name)).sort((a, b) => cost(a) - cost(b) || a.name.localeCompare(b.name))[0] ?? null;
}

/** "3 km from Fernie", "at Hope", or "under 1 km from Fernie" (T2211: "3 km away" was read as the distance from the reader). */
export function wherePhrase(p: { name: string; km: number } | null): string | null {
  if (!p) return null;
  if (p.km < 0.05) return `at ${p.name}`;
  return `${p.km < 1 ? "under 1 km" : `${Math.round(p.km)} km`} from ${p.name}`;
}

/*
 * THE SEARCH ROWS' DISTANCE WORDS (P12). These were composed inline in `SearchScreen.tsx`, with the 25 km ring typed a
 * second time as "no town within 25 km" beside `NEAR_KM`. One place now, pinned whole in search.test.ts.
 */

/** What the atlas calls a water, said in a row: `waterNoun`'s row form (T116). An unknown kind is said as spelled. */
const kindWord = (kind: string): string => waterNoun(kind, "row");

/** (T2144) A distance in a near-list row: "under 1 km away", or one decimal ("7.9 km away"). */
export function kmWords(km: number): string {
  return `${km < 1 ? "under 1 km" : `${km.toFixed(1)} km`} away`;
}

/** The line under a water in "Water near <town>": "Stream · 1.5 km away". */
export function nearRowSub(kind: string, km: number): string {
  return `${kindWord(kind)} · ${kmWords(km)}`;
}

/**
 * The line under a searched water: "Stream · Region 4 · MU 4-1 · 3 km from Fernie" (T247: where it is, from `areaPhrase`; two waters of one name differ by it). A name shared by several waters with no town to
 * tell it apart says so ("Stream · no town within 25 km"); a unique name needs no where.
 */
export function waterRowSub(kind: string, near: { name: string; km: number } | null, dup: boolean,
                            area: string = ""): string {
  const where = wherePhrase(near) ?? (dup && !area ? `no town within ${NEAR_KM} km` : null);
  return [kindWord(kind), area || null, where].filter(Boolean).join(" · ");
}

/** A searched water's name with its where, as spoken (the "·" is noise read aloud): "Elk River, 3 km from Fernie". */
export function spokenName(name: string, near: { name: string; km: number } | null, area: string = ""): string {
  const where = wherePhrase(near);
  return [name, area ? area.replace(/ · /g, ", ") : null, where].filter(Boolean).join(", ");
}

/**
 * (T1425 pick B) The line under a searched water whose name another shares: its kind, the card's line (core
 * `sameNameLines`: "Cariboo · near 100 Mile House"), then its management units (`mus`, `areaPhrase([], mus)`): "Lake ·
 * Cariboo · near 100 Mile House · MU 5-2". The region and the town are said once, by the card's words, never "Region 5"
 * and "near 100 Mile House · 20 km" beside them (a proposal: the owner picks how the row reads).
 */
function sharedRowSub(kind: string, line: string, mus: string): string {
  return [kindWord(kind), line, mus || null].filter(Boolean).join(" · ");
}

/** (T1425) `sharedRowSub` as spoken: "Moose Lake, Cariboo, near 100 Mile House, MU 5-2". */
function sharedSpokenName(name: string, line: string, mus: string): string {
  return [name, line.replace(/ · /g, ", "), mus ? mus.replace(/ · /g, ", ") : null].filter(Boolean).join(", ");
}

/**
 * A searched water's row words, whole: the line under its name (`sub`) and its name as spoken (`spoken`). (T1425) Where
 * another water has its name (`same`, its `sameNameLines` line) the card's line says where it is (`sharedRowSub`); else
 * the where words as before (`waterRowSub`, `spokenName`).
 */
export function waterRowWords(h: { name: string; kind: string; near: { name: string; km: number } | null;
                                   regions?: readonly string[] | null; mus?: readonly string[] | null },
                              dup: boolean, same: string | null): { sub: string; spoken: string } {
  if (same) {
    const mus = areaPhrase([], h.mus ?? []);
    return { sub: sharedRowSub(h.kind, same, mus), spoken: sharedSpokenName(h.name, same, mus) };
  }
  const area = areaPhrase(h.regions ?? [], h.mus ?? []);
  return { sub: waterRowSub(h.kind, h.near, dup, area), spoken: spokenName(h.name, h.near, area) };
}

/** The near-list header's count: "12 within 25 km". */
export function nearCount(n: number): string {
  return `${n} within ${NEAR_KM} km`;
}

/**
 * A GROUP NAME THAT ONLY POINTS (owner 2026-10-22): a book row whose only words are "See …" — "TEE PEE LAKES  See
 * Friday, Saturday, and Sunday Lakes". It states no regulation and is drawn on no water; what it gives a reader who
 * looks the group up is the way to the waters it names, each under its own name. The rows are the pipeline's
 * (`see_pointer`); this only says them.
 */
export interface Pointer {
  name: string;
  see: readonly { name: string }[];
}

/** A pointer in words: "Tee Pee Lakes: see Friday Lake, Saturday Lake, Sunday Lake". */
export function seeLine(p: Pointer): string {
  return `${p.name}: see ${p.see.map((s) => s.name).join(", ")}`;
}

/**
 * Which pointers a query finds, in order: a group name that IS the query or STARTS with it (`matchTier` 0 and 2) — a
 * word somewhere inside one is no reason to show it ("lake" would list every group). Exact first, then the shorter
 * name, then alphabetically, so a re-render never reshuffles equals.
 */
export function rankPointers<T extends { name: string }>(query: string, hits: readonly T[]): T[] {
  return hits
    .map((h) => ({ h, tier: matchTier(query, h.name) }))
    .filter((x): x is { h: T; tier: number } => x.tier !== null && x.tier <= 2)
    .sort((a, b) => a.tier - b.tier || a.h.name.length - b.h.name.length || a.h.name.localeCompare(b.h.name))
    .map((x) => x.h);
}

/** What is near a town, said whole: "2 waters within 25 km of Smithers", or that there is none. */
export function watersNear(n: number, town: string): string {
  return n ? `${n} ${n === 1 ? "water" : "waters"} within ${NEAR_KM} km of ${town}`
           : `No named water within ${NEAR_KM} km of ${town}`;
}

/**
 * (T48) THE TOP BAR'S SEARCH — the always-open field over the browse maps and the results sheet it raises over the SAME
 * map (no preview map of its own any more: the main map frames what the reader looks at). One copy of the words.
 *
 * THE PLACEHOLDER is one line, picked by `placeholderFor` at the opening of the app and again by `nextPlaceholder` each
 * time the angler comes back to the Map tab (owner 2026-12-04); never cycled while it is on screen. Each says what the
 * field finds; none promises fish. The eight lines are the owner's pick (T1401, "A: 8 clearer lines").
 */
export const SEARCH_BAR = {
  /** What the field is called aloud, whatever its placeholder says. */
  label: "Search waters and towns",
  /**
   * What closes search and restores the map: on a phone the ‹ that replaces the magnifier while search is open; on a
   * wide screen the results panel's ✕ at its top-right (owner 2026-10-22 late — the close sits by the results).
   */
  close: "Close search",
  /** The ✕ inside the field: empties what was typed and NEVER closes search (owner 2026-10-22 late). */
  clear: "Clear search text",
  /** A selected water row's action: the water screen, through `openWater` (the one opener). */
  open: (name: string) => `Open ${name}`,
  /** (T2100, owner 2026-12-28 "B: Tap twice") the word on that action's button */
  go: "Open",
  /** (T2100, owner 2026-12-28 "A: Best match") the line that lists every place found, and the waters under the places */
  allPlaces: (n: number) => (n === 1 ? "Show 1 place" : `Show all ${n} places`),
  otherWaters: "Other waters",
  /** (T2211) the line that lists every gauge found */
  allGauges: (n: number) => `Show all ${n} gauges`,
  /** The heading over the group names that only point (`seeLine`): names the regulations print, not waters. */
  seeHead: "In the regulations",
  /** The sheet before two letters are typed. */
  start: "Type 2 letters of a river, lake or town name. Other names work too: “Vedder” finds the Chilliwack.",
  none: "Nothing found with that name.",
  /** (T2144) under it: what to try next (then the help as before anything is typed) */
  noneTry: ["Try fewer letters, or a town near it.", "You can also close search and tap the water on the map."],
  /** (T2125, look-speak-change) said aloud: how many waters are listed, and that a pick is on the map */
  found: (n: number) => (n === 1 ? "1 water found" : `${n} waters found`),
  shown: (name: string) => `${name}, shown on the map`,
  failed: "Search could not load its data.",
  /** (T180) The sheet's head: what the count counts, and the spinner's name aloud while search reads. */
  namedWaters: "named waters",
  searching: "Searching",
  /** (T180) A town picked: the way back to every result, its heading, and a town it could not read. */
  allResults: "All results",
  backToAll: "Back to all results",
  near: (town: string) => `Water near ${town}`,
  nearFailed: "Could not read what is near this town.",
  /** (T180) A place row's line under its name (`kind`: the place's kind, capitalised), and any row's action aloud. Tidal water is in no town's list (T1839), so the line
   *  says freshwater (q-words-83, Dawson 2026-12-24: a). */
  placeSub: (kind: string, apart?: string) => `${kind}${apart ? ` · ${apart}` : ""} · every named freshwater lake and river around it`,
  show: (name: string) => `Show ${name} on the map`,
  /** (T972) a place row's action aloud: the visible line's `apart` is said too, as the label replaces the row's text */
  showPlace: (name: string, apart?: string) => `Show ${name}${apart ? `, ${apart},` : ""} on the map`,
  placeholders: [
    "Cast for a lake or river",
    "Reel in a river or town",
    "Hook a lake by its name",
    "Net a lake near a town",
    "Find a creek to fish",
    "Where to fish today?",
    "Find your next fish spot",
    "Name a lake to fish",
  ],
  /** (T1418, owner 2026-12-06 "Shorter hint") the hint at a large text size, where a line above would be cut (`fieldHint`) */
  shortHint: "Lake or river",
} as const;

/**
 * THE LONGEST PLACEHOLDER, in characters, that fits the field at 390 px. (owner 2026-10-29) The bell and the refresh
 * button now sit inside the bar, which leaves about 230 px of text box; Archivo at 16 px averages 7 px a character, so 24
 * keeps a margin for the widest glyphs (36-character lines were cut off on a phone).
 */
export const PLACEHOLDER_MAX = 24;

/**
 * (T1418) HOW MUCH HINT FITS THE FIELD, in characters times the text scale: at 2x, 15 characters showed before the cut
 * ("Find a creek to…", Android at its largest size, display size large), so 28 keeps a margin; at the default size every
 * line fits (24 characters, `PLACEHOLDER_MAX`).
 */
export const HINT_FIT = 28;

/** (T1418) The hint drawn in the field: this opening's line, or `shortHint` when that line would be cut at `scale` (the OS text size, capped). */
export function fieldHint(line: string, scale: number): string {
  return [...line].length * Math.max(scale, 1) <= HINT_FIT ? line : SEARCH_BAR.shortHint;
}

/** The placeholder for one opening: `seed` (any number; the app passes a random one, a test a fixed one) picks the line. */
export function placeholderFor(seed: number): string {
  const lines = SEARCH_BAR.placeholders;
  const i = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) % lines.length : 0;
  return lines[i]!;
}

/**
 * (T1401) The line to show after coming back to the Map tab: never `last`, whatever `seed` is. `seed` picks among the
 * other lines (a random number from the app, a fixed one in a test). A `last` that is not a line counts as none.
 */
export function nextPlaceholder(last: string, seed: number): string {
  const lines = SEARCH_BAR.placeholders;
  const others = lines.filter((l) => l !== last);
  const i = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) % others.length : 0;
  return others[i]!;
}

/** The caption under the preview for a water: its name, or — only where the source holds no geometry — that it cannot. */
export function waterCaption(name: string, placed: boolean): string {
  return placed ? name : `${name}: the map cannot show this water yet`;
}

/** A result's alias line: "also Kilgard Creek". */
export const searchAlsoLine = (matchedAs: string): string => `also ${matchedAs}`;

/** (T1889) The line under a search result's name: the other name the query matched ("also Kilgard Creek"); null: nothing to say. */
export const searchNameLine = (h: { matchedAs: string | null }): string | null => h.matchedAs === null ? null : searchAlsoLine(h.matchedAs);

/** A result row aloud: "Lake X. Closed" (its name, then its status word); the name alone with no status. */
export const hitAria = (label: string, statusLabel: string | null | undefined): string =>
  statusLabel ? `${label}. ${statusLabel}` : label;
