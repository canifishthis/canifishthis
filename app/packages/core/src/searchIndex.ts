/**
 * (T247, owner 2026-10-28, proposal P13) THE SEARCH INDEX — built once, asked on every keystroke, in memory.
 *
 * WHY IT EXISTS. Search was a contains-LIKE over the release's `core` file (`SEARCH` in @app/data), one SQL round trip per
 * keystroke and nothing but substrings: "chillwak" found nothing, "2-8" found nothing, and two waters called Elk River
 * differed only by a town. The whole searchable set is small — ~20,000 waters, ~3,000 aliases, ~2,800 towns — so it is read
 * ONCE (`WaterSource.searchIndex`) and held; a keystroke is then pure code, the same on the web, a phone and a test.
 *
 * WHAT IT ANSWERS (`queryIndex`), in the order it tries:
 *
 *  1. AN AREA IN THE QUERY. "2-8" or "mu 2-8" is a management unit; "region 2" / "r2" / "zone 7a" a region. Either narrows
 *     the waters to those in it; what is left of the query (if anything) is a name inside the area ("elk 2-8"), and with
 *     nothing left the area's biggest waters are listed.
 *  2. A NAME. The ladder is `matchTier`'s, unchanged (exact · prefix · a word · anywhere; an alias a step behind), pinned
 *     equal to it by `searchIndex.test.ts`. Quality first, then the bigger water (`sizeSignal`).
 *  3. A TYPO. Only when few waters match as typed: every query word must be within an edit of a word of the name or an
 *     alias (Damerau–Levenshtein, bounded: none up to 3 letters, one up to 6, two beyond), the last word also as the
 *     start of one (a word half-typed with a slip in it). A fuzzy match ranks below every exact one.
 *  4. A TOWN. "near Chilliwack", or a plain town name that matched no water: the waters whose "near X" town it is
 *     (`item_near`), below every name match.
 *
 * (T926, owner 2026-11-19 23:59: every entry of the name variants file finds its water) A name typed EXACTLY — a water's
 * name or one of its aliases — is never cut off by the limit: "BEAVER", a stocking record's name for three small lakes,
 * ties with the prefix matches of every Beaver Creek and lost to the bigger ones past the 40th row. And a whole query
 * that IS a name is found even when part of it reads as an area ("UNNAMED 3-20" is a lake, not MU 3-20).
 *
 * (T927, owner 2026-11-19 23:49) THE BOOK'S BOUNDARY PLACES (`cut_place`: "Ten Mile Pool", "Greendale Trestle") are
 * answered beside the waters, as `cuts`: matched by their words and other names (exact · prefix · a word — never
 * anywhere inside, nor by a typo), or with the water's own name in the query ("cowichan lower falls"). A place whose
 * words name nothing of their own ("Lower falls", `generic`) is found only that second way. Two places on one blue line
 * within `CUT_SAME_PLACE_M` of each other (a bridge and the signs 200 m below it) are one row: the better match.
 *
 * (T1702, the bug hunt of 2026-12-22, each confirmed by Dawson) FORGIVING WHAT IS PLAIN: a full stop counts for nothing ("st mary
 * river"); "ck", "crk" and "lk" are creek and lake where no name has them; a space in the wrong place is a slip like a wrong letter
 * ("white swan lake"); a name with its town after it finds the waters of that name there ("green lake lantzville"), when nothing
 * matched the whole; "near" is part of a name where a water starts with it; and a longer town's name ("Victoria Camp") stands for the
 * one typed only when no town is called exactly that.
 *
 * (T1835, r14-free-2 and r25-names-2 to -7, r31-trips-1 and -2, each confirmed by Dawson) A town's STORED LIST answers where the index's one town
 * for each water cannot ("roche lake kamloops", "near kelowna"): `askTowns` names the lists wanted, and the caller asks again with them. "saint",
 * "#", a comma and a last "bc" are read as the names have them; words that are often extra are left off when the whole names nothing.
 *
 * The towns themselves (`places`) are matched the same way, a typo included. Pure, no I/O: the data layer hands in rows.
 */
import { NEAR_KM, sizeSignal } from "./near";
import { nameKey, searchKey } from "./searchKey";
import { NICKNAMES } from "./searchNicknames";
import { runNow, YIELD_EVERY, type Steps } from "./sliced";
import { METRES_PER_DEGREE, metresApart } from "./trace";
import { HANDICAP_KM, UNKNOWN_HANDICAP_KM, type NearPlace } from "./search";

/** One searchable water, as the data layer reads it from core. */
export interface IndexWater {
  item: string;
  name: string;
  kind: string;
  /** stream magnitude, or null (every lake) */
  size: number | null;
  areaHa: number | null;
  pieces: number;
  /** the regions it lies in ("2", "7A"), in the book's order; empty: not known (a core cut before `item_area`) */
  regions: readonly string[];
  /** the management units it touches ("2-8"), numerically; empty: not known */
  mus: readonly string[];
  /** the town it is best described by (`describeBy` over `item_near`), or null */
  near: NearPlace | null;
}

export interface IndexAlias { item: string; alias: string }

export interface IndexPlace { place: string; name: string; kind: string; lat: number; lon: number; pop: number | null; apart?: string }

/**
 * (T927) One of the book's boundary places — a curated cut, where a water's rules change — on a water it stands on, as
 * core's `cut_place` holds it. `blk` + `m` is THE PLACE (the FWA stream key and metres along it, AGENTS 5): the water opens
 * at the part holding it (`@app/ui` place.ts).
 */
export interface IndexCut {
  item: string;
  /** what the place is called: the words the water's part ends say ("Greendale Trestle") */
  words: string;
  /** its other names ("fishing boundary signs at Ten Mile Pool (100 m upstream)") */
  alt: readonly string[];
  /** the words name nothing of their own ("Lower falls"): found only with the water's name in the query */
  generic: boolean;
  blk: number;
  m: number;
  /** where its map mark stands, or null (no mark there) */
  lat: number | null;
  lon: number | null;
}

/** Everything the index is built from. */
export interface SearchIndexData<W extends IndexWater = IndexWater, P extends IndexPlace = IndexPlace> {
  waters: readonly W[];
  aliases: readonly IndexAlias[];
  places: readonly P[];
  /** (T927) the boundary places; absent or empty: a core cut before `cut_place` (search finds no places) */
  cuts?: readonly IndexCut[];
}

/** A water as answered: its facts, and the alias it was found by (null: by its name). */
export type WaterMatch<W extends IndexWater> = W & { matchedAs: string | null };

/** (T927) A boundary place as answered: the place, its water's facts, the other name it was found by (null: its words). */
export type CutMatch<W extends IndexWater> = IndexCut & { water: W; matchedAs: string | null };

/** What the query asked of an area, said once for the sheet's heading. */
export interface AreaAsk { kind: "mu" | "region"; code: string }

export interface IndexAnswer<W extends IndexWater, P extends IndexPlace> {
  waters: WaterMatch<W>[];
  places: P[];
  /** the area the query named, if any */
  area: AreaAsk | null;
  /** the waters in the answer were found by a typo-tolerant match (none matched as typed) */
  fuzzy: boolean;
  /** (T2100) the `item` of each water and the `place` of each town in the answer whose very name (or other name) was typed */
  exact: ReadonlySet<string>;
  /** (T2100) some water was found by the letters typed: not only by a close spelling, nor only for the town it is near */
  named: boolean;
  /** (T927) the boundary places the query names, best first (none for an area alone or a town) */
  cuts: CutMatch<W>[];
  /** (T1835) towns typed after a name no water of which is known there: their stored lists may hold it. Read them and ask again with `lists`. */
  askTowns: P[];
}

/** (T1835) A town's stored waters (every named water within `NEAR_KM` of it, measured to its shore), best first (`rankNear`), by the town's id. */
export type TownLists = ReadonlyMap<string, readonly string[]>;

// ── what a name and a query are compared by ───────────────────────────────────────────────────────────────────────────

/** the word people type for the other: "tranquille creek" is the Tranquille River (not a water's noun: that is `waterNoun`'s) */
const OTHER_WORD: ReadonlyMap<string, string> = new Map([["creek", "river"], ["river", "creek"]]);

/** (T1702) Short ways to write a kind of water. */
const SHORT_KINDS: ReadonlyMap<string, string> = new Map([["ck", "creek"], ["crk", "creek"], ["lk", "lake"]]);
/** (T1835, r32-names-4, Dawson 2026-12-24: "yes") Figures in a name, as the names spell them: "10 mile lake" is Ten Mile Lake (and not 101 Mile Lake).
 *  Whatever stands after them (r44-merged-1): "Colliery #1" is one key alone, before "lake" and before a town. */
const FIGURES: ReadonlyMap<string, string> = new Map(["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen",
  "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"].map((x, i) => [String(i + 1), x]));
/** What a number after it is an area's, not a name's ("region 2 elk", "2 - 8 elk"). */
const AREA_WORDS: ReadonlySet<string> = new Set(["region", "reg", "zone", "r", "mu", "wmu", "unit", "-", "–"]);
/**
 * (T1702) The search key with its full stops off: "St. Mary River" is "st mary river". (T1835, Dawson 2026-12-24) A "#" counts for nothing, a
 * comma is a space, a short kind is written out and "saint" with a name after it is "st", in the names as in what is typed: "clearwater lk"
 * is every Clearwater Lake, a record's "PETE LK" among them. (T2126) Double quotes count for nothing: the book's “Diana” Creek is Diana Creek. In memory only; the stored keys keep them.
 */
function foldKey(s: string): string {
  const own = searchKey(s);
  if (PLAIN_KEY.test(own) && !REWORDED.test(own)) return own;
  const t = searchKey(own.replace(/[.#"“”]/g, "").replace(/,/g, " ")).replace(/(^| )saint (?=\S)/g, "$1st ").split(" ");
  // an area's figures stay figures ("region 2", "(region 2", "2 - 8", "2- 8"), and so does one typed alone: "10" may become "100 mile"
  const ofArea = (i: number) => { const last = (t[i - 1] ?? "").replace(/^\(/, ""); return AREA_WORDS.has(last) || /[-–]$/.test(last) || /^[-–]/.test(t[i + 1] ?? ""); };
  return t.map((x, i) => {
    const n = t.length > 1 ? FIGURES.get(x) : undefined;
    return n !== undefined && !ofArea(i) ? n : SHORT_KINDS.get(x) ?? x;
  }).join(" ");
}
/** A key of plain words, none of which `foldKey` writes another way: most names, and theirs is the search key itself. */
const PLAIN_KEY = /^[a-z0-9]+(?: [a-z0-9]+)*$/;
const REWORDED = new RegExp(`(?:^| )(?:saint|${[...SHORT_KINDS.keys(), ...FIGURES.keys()].join("|")})(?: |$)`);
/** (T1835) The province after a name says nothing here: "okanagan lake bc". */
const PROVINCE_RE = / (?:bc|british columbia)$/;
/** (T1702) A key with its spaces, hyphens and brackets out: "white swan lake" and "whiteswan lake" are one. */
const unspaced = (key: string): string => key.replace(/[\s\-(/]+/g, "");
/** (T1702) The words between a water's name and its town ("green lake near lantzville"). */
const TOWN_JOIN = new Set(["near", "by", "at", "in"]);

// ── the key tiers: `matchTier`, over precomputed keys ────────────────────────────────────────────────────────────────

/** The separators `matchTier` splits a name into words by. */
const SEP = /[\s\-(/]+/;
const hasSep = (q: string) => SEP.test(q);

/** `matchTier`'s ladder for one key against a query key; `wordKey` is the key with separators as spaces, led by one. */
function tierOf(q: string, qWord: boolean, key: string, wordKey: string, isAlias: boolean): number | null {
  const a = isAlias ? 1 : 0;
  if (key === q) return isAlias ? 2 : 0;
  if (key.startsWith(q)) return 2 + a;
  if (qWord && wordKey.includes(` ${q}`)) return 4 + a;
  if (key.includes(q)) return 6 + a;
  return null;
}

/** The tier the fuzzy matches start at; one edit is 8 + 2, a name beating an alias by 1. */
const FUZZY_BASE = 8;
/** A water found only because it is the "near X" town's: below every name, fuzzy or not. */
const TOWN_TIER = 30;
/** (T1814) A water that passes more towns than the one it is described by: a lake of this many hectares, or a stream of this magnitude. */
const LONG_WATER = { areaHa: 1000, size: 500 } as const;
/** (T1814) How far from the town a big water says may the town typed be: the province's longest lakes are 110 to 150 km. A big river may pass a
 *  town farther off, unless a smaller stream of its name could be the one meant. */
const LONG_REACH_KM = 150;
const isLong = (w: IndexWater): boolean => (w.kind === "lake" ? (w.areaHa ?? 0) >= LONG_WATER.areaHa : (w.size ?? 0) >= LONG_WATER.size);

/** (T1835) A town half typed can be many: only the lists of this many are asked for, the biggest towns first. */
const ASK_TOWNS = 4;

/** Fuzzy matching runs only when fewer than this many waters matched as typed. */
const FUZZY_BELOW = 8;
/** At most this many waters are added for a town matched by a plain name. */
const TOWN_ADD = 15;
/** (T927) At most this many boundary places in an answer. */
export const CUT_LIMIT = 6;
/** (T927) Two boundary places on one blue line nearer than this are one row (a bridge and the signs 200 m below it). */
export const CUT_SAME_PLACE_M = 500;
/** (T927) Query words that name no water of their own: "creek falls" names no water. */
const KIND_WORDS = new Set(["river", "rivers", "creek", "creeks", "lake", "lakes", "the", "of", "slough", "channel"]);
/** (T927 review) A one-word query that is only a kind of place ("bridge", "falls") names no place: it does not find
 *  places by "a word in it" (hundreds of bridges); a place whose words START with it still does ("Bridge River …"). */
const PLACE_KIND_WORDS: ReadonlySet<string> = new Set([...KIND_WORDS, "bridge", "bridges", "falls", "confluence", "signs", "sign", "boundary",
                                  "mouth", "outlet", "inlet"]);

/** (T1702) Words that name no place when a place is asked by its words in any order: one more is needed ("mission bridge"). */
const NO_PLACE_WORDS: ReadonlySet<string> = new Set([...PLACE_KIND_WORDS, "dam", "dams", "at", "near", "and"]);

// ── edit distance ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** How many edits a word of this length may be from the one typed: none up to 3 letters, one for 4–6, two beyond. */
export const editsAllowed = (len: number): number => (len < 4 ? 0 : len <= 6 ? 1 : 2);

/**
 * Optimal-string-alignment (Damerau–Levenshtein with adjacent swaps) distance between `a` and `b`, or `max + 1` as soon as
 * it must exceed `max`. Rows of two prior generations are kept, in three arrays used again by every call; it exits early.
 */
export function boundedEdits(a: string, b: string, max: number): number {
  const n = a.length, m = b.length;
  if (Math.abs(n - m) > max) return max + 1;
  if (n === 0) return m <= max ? m : max + 1;
  if (m === 0) return n <= max ? n : max + 1;
  let [prev2, prev, cur] = ROWS;   // kept between calls: a half-typed name asks this of thousands of words
  for (let j = 0; j <= m; j++) { prev2[j] = 0; prev[j] = j; }
  for (let i = 1; i <= n; i++) {
    cur[0] = i;
    let rowMin = i;
    const ai = a.charCodeAt(i - 1);
    for (let j = 1; j <= m; j++) {
      const bj = b.charCodeAt(j - 1);
      let v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (ai === bj ? 0 : 1));
      if (i > 1 && j > 1 && ai === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === bj) v = Math.min(v, prev2[j - 2]! + 1);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    [prev2, prev, cur] = [prev, cur, prev2];
  }
  return prev[m]! <= max ? prev[m]! : max + 1;
}
const ROWS: [number[], number[], number[]] = [[], [], []];

/** Which letters and figures a word holds, a bit each (others share one): `lacks` counts on it. */
function lettersOf(w: string): number {
  let bits = 0;
  for (let i = 0; i < w.length; i++) {
    const c = w.charCodeAt(i);
    bits |= 1 << (c >= 97 && c <= 122 ? c - 97 : 26 + (c >= 48 && c <= 57 ? c % 5 : 5));
  }
  return bits;
}
/** Does `have` lack more than `k` of the letters of `want`? Each edit mends one at most, so the words are then more than `k` edits apart. */
function lacks(want: number, have: number, k: number): boolean {
  let miss = want & ~have;
  for (let n = 0; miss !== 0; miss &= miss - 1) if (++n > k) return true;
  return false;
}
/** Each vocabulary's words with their letters, once. */
const LETTERS = new WeakMap<ReadonlyMap<string, readonly number[]>, { words: readonly string[]; bits: Int32Array }>();
function lettersIn(vocab: ReadonlyMap<string, readonly number[]>) {
  let v = LETTERS.get(vocab);
  if (!v) { const words = [...vocab.keys()]; LETTERS.set(vocab, v = { words, bits: Int32Array.from(words, lettersOf) }); }
  return v;
}

// ── the query's area ──────────────────────────────────────────────────────────────────────────────────────────────────

const MU_RE = /(?:^|[\s,(])(?:wmu|mu|unit)?\s*(\d{1,2})\s*[-–]\s*(\d{1,2})(?=$|[\s,)])/;
const MU_PREFIX_RE = /^(?:wmu|mu|unit)?\s*(\d{1,2})\s*[-–]$/;
const REGION_RE = /(?:^|[\s,(])(?:region|reg|zone|r)\s*(\d)\s*([ab])?(?=$|[\s,)])/;
/** A leading "near" — the words that say the rest is a town. */
const NEAR_RE = /^(?:near|by|around|close to) (\S.*)$/;   // a folded key: single spaces, none at its ends

interface Parsed {
  area: AreaAsk | null;
  /** MU prefix ("2-"): every unit of a region */
  muPrefix: string | null;
  /** the name words left once the area is taken out, as a search key */
  rest: string;
  /** "near X": the town words, else null */
  town: string | null;
}

/** `named`: some water's name starts with these words, so a leading "near" may be part of it ("Near Creek"). */
function parseQuery(key: string, named: (words: string) => boolean): Parsed {
  const near = NEAR_RE.exec(key);
  if (near) {
    const plain = parseArea(key);
    if (!named(plain.rest)) return { area: null, muPrefix: null, rest: "", town: near[1]!.trim() };
    return plain;
  }
  return parseArea(key);
}

function parseArea(key: string): Parsed {
  const pre = MU_PREFIX_RE.exec(key);
  if (pre) return { area: null, muPrefix: `${Number(pre[1])}-`, rest: "", town: null };
  let rest = key, area: AreaAsk | null = null;
  const mu = MU_RE.exec(rest);
  if (mu) {
    area = { kind: "mu", code: `${Number(mu[1])}-${Number(mu[2])}` };
    rest = rest.replace(mu[0], " ");
  } else {
    const rg = REGION_RE.exec(rest);
    if (rg) {
      area = { kind: "region", code: `${rg[1]}${(rg[2] ?? "").toUpperCase()}` };
      rest = rest.replace(rg[0], " ");
    }
  }
  return { area, muPrefix: null, rest: rest.replace(/\s+/g, " ").trim(), town: null };
}

// ── the index ─────────────────────────────────────────────────────────────────────────────────────────────────────────

interface Entry { water: number; key: string; wordKey: string; alias: string | null }

export interface SearchIndex<W extends IndexWater = IndexWater, P extends IndexPlace = IndexPlace> {
  readonly waters: readonly W[];
  readonly places: readonly P[];
  /** how many names and aliases are searchable (a sheet's head, a test) */
  readonly entries: number;
  /** @internal names first (entry i is water i), then aliases */ readonly _e: readonly Entry[];
  /** @internal each water's size signal, once */ readonly _size: Float64Array;
  /** @internal each water's town key ("" none) */ readonly _town: readonly string[];
  /** @internal distinct words → the entries holding them */ readonly _vocab: ReadonlyMap<string, readonly number[]>;
  /** @internal place keys */ readonly _pk: readonly string[];
  /** @internal place words → places */ readonly _pvocab: ReadonlyMap<string, readonly number[]>;
  /** @internal (T927) the boundary places, keyed */ readonly _c: readonly CutEntry[];
}

/** (T927) A boundary place, keyed: its words first, then its other names; every word of them, for "water + place". */
interface CutEntry {
  cut: IndexCut; water: number;
  keys: readonly { key: string; wordKey: string; alt: string | null }[];
  words: readonly string[];
}

const wordsOf = (key: string): string[] => key.split(SEP).filter(Boolean);
const wordKeyOf = (key: string) => ` ${key.replace(/[\-(/]+/g, " ")}`;
/** (T927) A key's words with every mark off ("(100 m upstream)," → "100 m upstream"): what "water + place" compares. */
const cutWordsKey = (key: string) => key.replace(/[^\p{L}\p{N}\s]+/gu, " ");

/**
 * Build the index from the rows the data layer read. Once per source; the cost is a few tens of ms on 20,000 waters on a laptop,
 * about ten times that on a phone (Hermes): (T1578) so it is built IN SLICES there (`searchIndexSteps`, `runSliced`), never holding
 * the JS thread while a card opens. Same index either way.
 */
export function buildSearchIndex<W extends IndexWater, P extends IndexPlace>(data: SearchIndexData<W, P>): SearchIndex<W, P> {
  return runNow(searchIndexSteps(data));
}

/** (T1578) `buildSearchIndex` as steps (`sliced.ts`): it offers to yield every `YIELD_EVERY` rows. */
export function* searchIndexSteps<W extends IndexWater, P extends IndexPlace>(data: SearchIndexData<W, P>): Steps<SearchIndex<W, P>> {
  const byItem = new Map<string, number>();
  const entries: Entry[] = [];
  const size = new Float64Array(data.waters.length);
  const town: string[] = [];
  const townKeys = new Map<string, string>();   // a few thousand towns stand by all these waters
  const townKey = (name: string) => townKeys.get(name) ?? townKeys.set(name, foldKey(name)).get(name)!;
  let n = 0;
  for (let i = 0; i < data.waters.length; i++) {
    const w = data.waters[i]!;
    byItem.set(w.item, i);
    const key = foldKey(w.name);
    entries.push({ water: i, key, wordKey: wordKeyOf(key), alias: null });
    size[i] = sizeSignal(w.kind, w.size, w.areaHa);
    town.push(w.near ? townKey(w.near.name) : "");
    if (++n % YIELD_EVERY === 0) yield;
  }
  for (const a of data.aliases) {
    if (++n % YIELD_EVERY === 0) yield;
    const i = byItem.get(a.item);
    if (i === undefined) continue;
    const key = foldKey(a.alias);
    if (!key) continue;
    entries.push({ water: i, key, wordKey: wordKeyOf(key), alias: a.alias });
  }
  const vocab = new Map<string, number[]>();
  for (let ei = 0; ei < entries.length; ei++) {
    for (const t of new Set(wordsOf(entries[ei]!.key))) (vocab.get(t) ?? vocab.set(t, []).get(t)!).push(ei);
    if (++n % YIELD_EVERY === 0) yield;
  }
  const pk: string[] = [];
  const pvocab = new Map<string, number[]>();
  const places = onePerPlace(data.places);
  yield;
  for (let pi = 0; pi < places.length; pi++) {
    const k = foldKey(places[pi]!.name);
    pk.push(k);
    for (const t of new Set(wordsOf(k))) (pvocab.get(t) ?? pvocab.set(t, []).get(t)!).push(pi);
    if (++n % YIELD_EVERY === 0) yield;
  }
  const cuts: CutEntry[] = [];
  for (const c of data.cuts ?? []) {
    if (++n % 256 === 0) yield;
    const w = byItem.get(c.item);
    if (w === undefined) continue;
    // (T1738) "Bridge below Chehalis Lk": a place's own short words are written out as the typed ones are
    const keys = [{ key: foldKey(c.words), alt: null as string | null },
                  ...c.alt.map((a) => ({ key: foldKey(a), alt: a }))]
      .filter((k) => k.key).map((k) => ({ ...k, wordKey: wordKeyOf(k.key) }));
    cuts.push({ cut: c, water: w, keys, words: [...new Set(keys.flatMap((k) => wordsOf(cutWordsKey(k.key))))] });
  }
  yield;
  const apart = yield* tellPlacesApartSteps(places);
  return { waters: data.waters, places: apart, entries: entries.length, _e: entries, _size: size, _town: town,
           _vocab: vocab, _pk: pk, _pvocab: pvocab, _c: cuts };
}

/**
 * Which of `vocab`'s words each query word may stand for, with the edits it costs; the last word may also be the START of
 * a word (typed so far). Returns, per query word, word → edits.
 */
function fuzzyWords(qWords: readonly string[], vocab: ReadonlyMap<string, readonly number[]>): Map<string, number>[] {
  return qWords.map((qw, qi) => {
    const k = editsAllowed(qw.length);
    const out = new Map<string, number>();
    if (qw.length < 4 && qi !== qWords.length - 1) {            // a short whole word is exact or nothing
      if (vocab.has(qw)) out.set(qw, 0);
      return out;
    }
    const last = qi === qWords.length - 1;
    const { words, bits } = lettersIn(vocab), asked = lettersOf(qw);
    for (let at = 0; at < words.length; at++) {
      const w = words[at]!;
      if (w === qw) { out.set(w, 0); continue; }
      if (lacks(asked, bits[at]!, k)) continue;   // too many letters typed that the word (and so any start of it) has not
      if (!last && (w.length - qw.length > k || qw.length - w.length > k)) continue;   // too far in length to be near
      if (k === 0) { if (last && w.startsWith(qw)) out.set(w, 0); continue; }
      let d = boundedEdits(qw, w, k);
      if (last && d > k && w.length > qw.length) {
        const p = boundedEdits(qw, w.slice(0, qw.length), k);   // half typed, with a slip in what is typed
        if (p <= k) d = p;
      }
      if (d <= k) out.set(w, d);
    }
    return out;
  });
}

/** Entries whose every query word is some word of theirs within an edit; value: the edits it took (≥ 1 — exact is done). */
function fuzzyEntries(qWords: readonly string[], vocab: ReadonlyMap<string, readonly number[]>): Map<number, number> {
  if (!qWords.length) return new Map();
  const per = fuzzyWords(qWords, vocab);
  let acc: Map<number, number> | null = null;
  for (const words of per) {
    const here = new Map<number, number>();
    for (const [w, d] of words) for (const ei of vocab.get(w) ?? []) {
      const had = here.get(ei);
      if (had === undefined || d < had) here.set(ei, d);
    }
    if (acc === null) acc = here;
    else {
      const next = new Map<number, number>();
      for (const [ei, d] of here) { const a = acc.get(ei); if (a !== undefined) next.set(ei, a + d); }
      acc = next;
    }
    if (!acc.size) return acc;
  }
  return acc ?? new Map();
}

/** Group waters of one name together, at the place the best of them ranks: two Elk Rivers are one choice, side by side. */
export function clusterByName<T extends { name: string }>(ranked: readonly T[]): T[] {
  const slots = new Map<string, T[]>();
  const order: string[] = [];
  for (const h of ranked) {
    const k = nameKey(h.name);
    const s = slots.get(k);
    if (s) s.push(h); else { slots.set(k, [h]); order.push(k); }
  }
  return order.flatMap((k) => slots.get(k)!);
}

/** (T1702) A water's region ("7a", as the release writes it) against the one asked: "7A" is that half, "7" is both. */
const inRegion = (region: string, asked: string): boolean => {
  const r = region.toUpperCase();
  return r === asked || (!/[A-Z]$/.test(asked) && r.replace(/[A-Z]$/, "") === asked);
};

/** (T1702) How a typed town stands for a water's: 0 the same name, 1 the start of it, and that only when no town has it exactly; null: not. */
const townTier = (t: string, q: string, exactTown: boolean): 0 | 1 | null => (t === q ? 0 : !exactTown && t.startsWith(q) ? 1 : null);

const BY_SIZE = (size: Float64Array) => (a: { w: number; tier: number }, b: { w: number; tier: number }) =>
  a.tier - b.tier || size[b.w]! - size[a.w]!;

/** (T1835) Words an angler adds that a water's name may not hold, the likeliest to be extra first; each step takes off the ones before it too. */
const EXTRA_WORDS: readonly (readonly string[])[] = [["the"], ["the", "reservoir"], ["the", "reservoir", "upper", "lower", "middle"]];
/** The query with its brackets off, then without these words and without what the brackets held (never an area: "elk creek (region 2)"); the ones
 *  that name something of their own and are new. */
function withoutExtras(key: string): string[] {
  const open = (t: string) => t.replace(/[()]/g, " ");
  const inside = key.replace(/\(([^)]*)\)?/g, (_, held: string) => { const a = parseArea(held); return a.area || a.muPrefix ? ` ${held} ` : " "; });
  const out: string[] = [];
  for (const [text, extra] of [[open(key), []], ...EXTRA_WORDS.map((x) => [open(inside), x] as const)] as const) {
    const left = text.split(" ").filter((x) => x && !extra.some((e) => e === x));
    const rest = left.join(" ");
    if (rest !== key && !out.includes(rest) && left.some((x) => x.length >= 3 && !KIND_WORDS.has(x))) out.push(rest);
  }
  return out;
}

/**
 * Answer one query: the waters (best first, same-named waters together), the towns, and the area asked for, if any.
 * (T1835, r31-trips-1, Dawson 2026-12-24: "yes") Where it names no water and no town, it is asked again without the words that are often
 * extra: "Stave Lake Reservoir" as BC Hydro prints it, "the Elk River", "Upper Pitt River". A close spelling is looked for once, in the words
 * left at the end. Where it did name a boundary place, only a water of exactly the name left joins it ("lower fraser river", not "lower falls").
 */
export function queryIndex<W extends IndexWater, P extends IndexPlace>(
    ix: SearchIndex<W, P>, query: string, limit = 40, placeLimit = 6, lists: TownLists | null = null): IndexAnswer<W, P> {
  const first = askIndex(ix, query, limit, placeLimit, lists);
  if (first.waters.length || first.places.length) return first;
  const tries = withoutExtras(foldKey(query)).filter((less) => !first.cuts.length || ix._e.some((e) => e.key === less));
  for (const [i, less] of tries.entries()) {
    const next = askIndex(ix, less, limit, placeLimit, lists, i === tries.length - 1);
    if (next.waters.length || next.places.length || next.askTowns.length)
      return { ...next, cuts: first.cuts.length ? first.cuts : next.cuts, askTowns: [...new Set([...first.askTowns, ...next.askTowns])] };
  }
  return first;
}

/** `queryIndex` for the words as they stand; `spelling`: a close spelling of a name counts too. */
function askIndex<W extends IndexWater, P extends IndexPlace>(
    ix: SearchIndex<W, P>, query: string, limit: number, placeLimit: number, lists: TownLists | null, spelling = true): IndexAnswer<W, P> {
  const typed = foldKey(query);
  const key = ix._e.some((e) => e.key === typed) ? typed : typed.replace(PROVINCE_RE, "");
  if (key.length < 2) return { waters: [], places: [], area: null, fuzzy: false, exact: new Set(), named: false, cuts: [], askTowns: [] };
  // "near creek" is Near Creek; "near cr" is still a town being typed
  const parsed = parseQuery(key, (words) => words.length >= 9 && ix._e.some((e) => e.alias === null && e.key.startsWith(words)));
  const waters = ix.waters;
  const inArea = (w: W): boolean =>
    parsed.muPrefix !== null ? w.mus.some((m) => m.startsWith(parsed.muPrefix!))
    : parsed.area === null ? true
    : parsed.area.kind === "mu" ? w.mus.includes(parsed.area.code) : w.regions.some((r) => inRegion(r, parsed.area!.code));
  const areaOnly = parsed.muPrefix !== null || (parsed.area !== null && parsed.rest === "");
  const areaAsk: AreaAsk | null = parsed.area ?? (parsed.muPrefix !== null ? { kind: "mu", code: parsed.muPrefix } : null);
  const sizeOf = ix._size;
  const placeKey = parsed.town ?? NEAR_RE.exec(key)?.[1] ?? key;
  /** (T926) the waters found by a name or alias typed EXACTLY: never cut off by the limit */
  const exact = new Set<string>();
  const finish = (best: Map<number, { w: number; tier: number; e: Entry }>, fuzzy: boolean, places: P[],
                  cuts: CutMatch<W>[] = [], askTowns: P[] = []): IndexAnswer<W, P> => {
    const ranked = [...best.values()].sort((a, b) =>
      a.tier - b.tier || sizeOf[b.w]! - sizeOf[a.w]! || waters[b.w]!.pieces - waters[a.w]!.pieces
      || waters[a.w]!.name.length - waters[b.w]!.name.length || waters[a.w]!.name.localeCompare(waters[b.w]!.name));
    const hits = ranked.map((r): WaterMatch<W> => ({ ...waters[r.w]!, matchedAs: r.e.alias }));
    const all = clusterByName(hits);
    let shown = all.slice(0, limit);
    if (exact.size && all.length > limit) {
      // (T926) the limit is taken from the rows NOT typed exactly: every exact row is kept, in the list's own order, and
      // only non-exact rows give way to an exact one past the limit. More exact rows than the limit (72 "Jennings Lakes"):
      // the first `limit` of them, nothing else.
      const exactRows = all.filter((h) => exact.has(h.item));
      if (exactRows.length >= limit) shown = exactRows.slice(0, limit);
      else {
        let room = limit - exactRows.length;
        shown = all.filter((h) => exact.has(h.item) || room-- > 0);
      }
    }
    for (const p of places) if (foldKey(p.name) === placeKey) exact.add(p.place);
    return { waters: shown, places, area: areaAsk, fuzzy, exact, named: ranked.some((r) => r.tier < FUZZY_BASE), cuts, askTowns };
  };

  // AN AREA ALONE: its biggest waters.
  if (areaOnly) {
    const best = new Map<number, { w: number; tier: number; e: Entry }>();
    waters.forEach((w, i) => { if (inArea(w)) best.set(i, { w: i, tier: 0, e: ix._e[i]! }); });
    return finish(best, false, []);
  }

  const places = queryPlaces(ix, placeKey, placeLimit);
  // A TOWN named: "near Chilliwack".
  if (parsed.town !== null) {
    const best = new Map<number, { w: number; tier: number; e: Entry }>();
    const take = (q: string) => {
      const exactTown = isTown(ix, q);
      ix._town.forEach((t, i) => {
        const tier = t ? townTier(t, q, exactTown) : null;
        if (tier !== null) best.set(i, { w: i, tier: TOWN_TIER + tier, e: ix._e[i]! });
      });
    };
    take(parsed.town);
    // (T1702) no water may say the city itself ("near Victoria"): then those whose own town is within `NEAR_KM` of it, after its own
    const here = ix._pk.flatMap((k, i) => (k === parsed.town ? [ix.places[i]!] : []));
    if (here.length) waters.forEach((w, i) => {
      if (w.near && !best.has(i) && here.some((p) => metresApart(p, w.near!) <= NEAR_KM * 1000)) best.set(i, { w: i, tier: TOWN_TIER + 1, e: ix._e[i]! });
    });
    // a slip in the town's name: the town the places index means
    const slip = !best.size && !here.length && places.length ? places[0]! : null;
    if (slip) take(foldKey(slip.name));
    // (T1835, r25-names-2) the town's own stored list, in its order, is the answer: a big water says one town and passes many
    const towns = (slip ? [slip] : here).slice(0, ASK_TOWNS);
    if (!lists || !towns.length) return finish(best, false, places, [], towns);
    best.clear();
    const byItem = new Map(waters.map((w, i) => [w.item, i]));
    const rows = towns.map((p) => lists.get(p.place) ?? []);
    for (let i = 0, n = 0; i < Math.max(...rows.map((x) => x.length)); i++) for (const row of rows) {
      const w = row[i] === undefined ? undefined : byItem.get(row[i]!);
      if (w !== undefined && !best.has(w)) best.set(w, { w, tier: TOWN_TIER + n++ / 10_000, e: ix._e[w]! });
    }
    return finish(best, false, places);
  }

  // A NAME (inside the area, if one was given).
  const q = parsed.rest || key;
  const qWord = !hasSep(q);
  const river = q.replace(/ r$/, " river");   // (T2100) "fraser r" is the Fraser River's name too
  const best = new Map<number, { w: number; tier: number; e: Entry }>();
  const offer = (e: Entry, tier: number) => {
    const had = best.get(e.water);
    if (!had || tier < had.tier) best.set(e.water, { w: e.water, tier, e });
  };
  const scoped = parsed.area !== null;
  for (const e of ix._e) {
    if (e.key === key) {
      // (T926) the whole query is this name or alias: found as typed, whatever part of it reads as an area
      offer(e, e.alias !== null ? 2 : 0);
      exact.add(waters[e.water]!.item);
      continue;
    }
    if (scoped && !inArea(waters[e.water]!)) continue;
    const t = tierOf(q, qWord, e.key, e.wordKey, e.alias !== null);
    if (t !== null) offer(e, t);
    if (e.key === q || e.key === river) exact.add(waters[e.water]!.item);
  }
  // (T1835, r31-trips-2) a lake's other name that has no kind word, typed with it: "LOWER CAMPBELL" is Lower Campbell Lake
  if (!best.size && q.endsWith(" lake")) for (const e of ix._e) {
    const water = waters[e.water]!;
    if (e.alias === null || water.kind !== "lake" || e.key !== q.slice(0, -5) || (scoped && !inArea(water))) continue;
    offer(e, 2);
    exact.add(water.item);
  }
  // (T2126) a lake whose NAME has no kind word, typed with it: "churchill lake" is Churchill; above another lake that only once had the name
  if (q.endsWith(" lake")) for (const e of ix._e) {
    const water = waters[e.water]!;
    if (e.alias !== null || water.kind !== "lake" || e.key !== q.slice(0, -5) || (scoped && !inArea(water))) continue;
    offer(e, 1);
    exact.add(water.item);
  }
  // (T1835, r32-names-5, Dawson 2026-12-24: "yes") creek for river, or river for creek: the water of that very name, below what fits as typed
  const other = / (creek|river)$/.exec(q);
  if (other) {
    const swapped = q.slice(0, -5) + OTHER_WORD.get(other[1]!)!;
    for (const e of ix._e) if (e.key === swapped && !(scoped && !inArea(waters[e.water]!))) offer(e, FUZZY_BASE + (e.alias !== null ? 1 : 0));
  }
  // (T1702) an everyday name ("kal lake"): the water it means, said as that name
  for (const nick of NICKNAMES) {
    const said = foldKey(nick.say);
    // whole, half typed, or with its kind after it ("middle shuswap river")
    const whole = said === q || (q.startsWith(`${said} `) && q.slice(said.length + 1).split(" ").every((x) => KIND_WORDS.has(x)));
    if (!whole && !(q.length >= 5 && said.startsWith(q))) continue;
    const of = foldKey(nick.name);
    for (const e of ix._e) {
      const water = waters[e.water]!;
      if (e.alias !== null || e.key !== of || !water.regions.includes(nick.region) || (scoped && !inArea(water))) continue;
      offer({ ...e, alias: nick.say }, whole ? 2 : 3);
      if (whole) exact.add(water.item);
    }
  }
  const cuts = queryCuts(ix, q, scoped ? inArea : null);
  let fuzzy = false;
  if (spelling && best.size < FUZZY_BELOW && q.length >= 3) {
    const had = new Set(best.keys());
    const slip = (e: Entry, edits: number) => {
      if (had.has(e.water) || (scoped && !inArea(waters[e.water]!))) return;
      offer(e, FUZZY_BASE + 2 * edits + (e.alias !== null ? 1 : 0));
      fuzzy = true;
    };
    for (const [ei, d] of fuzzyEntries(wordsOf(q), ix._vocab)) slip(ix._e[ei]!, d);
    // (T1702) the spaces are the slip: the whole name with none, or the start of it, half typed
    const bare = unspaced(q);
    if (bare.length >= 5) for (const e of ix._e) {
      const k = e.key.charCodeAt(0) === bare.charCodeAt(0) ? unspaced(e.key) : "";
      if (k.startsWith(bare)) slip(e, k === bare ? 0 : 1);
    }
  }
  // A TOWN's name where no water matched as typed: the waters that town describes.
  if (!scoped && q.length >= 3 && best.size < FUZZY_BELOW) {
    let added = 0;
    const exactTown = isTown(ix, q);
    for (let i = 0; i < ix._town.length && added < TOWN_ADD * 4; i++) {
      const t = ix._town[i]!;
      if (t && !best.has(i) && townTier(t, q, exactTown) !== null) { best.set(i, { w: i, tier: TOWN_TIER, e: ix._e[i]! }); added++; }
    }
    // keep the biggest few: the rest of the town's waters are one tap away on the town's own row
    if (added > TOWN_ADD) {
      const extra = [...best.values()].filter((r) => r.tier === TOWN_TIER).sort(BY_SIZE(sizeOf)).slice(TOWN_ADD);
      for (const r of extra) best.delete(r.w);
    }
  }
  // (T1702) A NAME AND ITS TOWN, where the whole text named nothing
  // (T1814) with places only on it found ("fraser river mission": its bridges), the river itself too
  let askTowns: P[] = [];
  if (!best.size && !places.length) {
    const found = nameAndTown(ix, q, cuts.length > 0, lists);
    for (const { e, tier } of found.out) if (!scoped || inArea(waters[e.water]!)) offer(e, tier);
    askTowns = found.ask;
  }
  return finish(best, fuzzy, places, cuts, askTowns);
}

/** (T1702) Is there a town of exactly this name? */
const isTown = (ix: SearchIndex<IndexWater, IndexPlace>, q: string): boolean => ix._pk.includes(q);

/**
 * (T1702) "green lake lantzville": the last words are a town and the first a name. The longest town that answers wins. First the waters of the
 * name described by that town, then those described by another town within `NEAR_KM` of it (each row says its own). The last word may
 * be half typed. The name is matched from its start, so "lake" alone is not every lake there.
 * (T1814, Dawson 2026-12-23) "okanagan lake kelowna": a big water passes many towns and says one, which may be far from the town typed. With no
 * water of exactly that name found so, the big one of it (`isLong`) nearest to the town follows, with the place it says; a small lake far away never
 * does, unless the town's stored list holds it (T1835, `lists`). A lake reaches `LONG_REACH_KM` at most: "trout lake vancouver" is not the Trout Lake of the Kootenays. `whole`: those of exactly that name alone.
 * (T1835, r14-free-2, Dawson 2026-12-23) "roche lake kamloops": a lake 20 km from Kamloops may say a nearer town that is itself farther off. The town's
 * stored list is measured to the lake's own shore, so it knows. It is not in the index: `ask` names the towns whose list is wanted.
 */
function nameAndTown<P extends IndexPlace>(ix: SearchIndex<IndexWater, P>, q: string, whole: boolean,
                                           lists: TownLists | null): { out: { e: Entry; tier: number }[]; ask: P[] } {
  const ask = new Set<P>();
  const listed = lists && new Map([...lists].map(([place, items]) => [place, new Set(items)]));
  const words = q.split(" ");
  for (let n = 1; n < words.length; n++) {
    const town = words.slice(n).join(" ");
    const head = words.slice(0, n);
    if (head.length > 1 && TOWN_JOIN.has(head[head.length - 1]!)) head.pop();
    const name = head.join(" ");
    if (town.length < 3 || name.length < 3 || head.every((x) => KIND_WORDS.has(x))) continue;
    const exactTown = isTown(ix, town);
    const at = ix._pk.flatMap((k, i) => (townTier(k, town, exactTown) !== null ? [ix.places[i]!] : []));
    const out: { e: Entry; tier: number }[] = [];
    for (const e of ix._e) {
      if (whole ? e.key !== name : !e.key.startsWith(name)) continue;
      const { near, item } = ix.waters[e.water]!;
      const own = near ? townTier(ix._town[e.water]!, town, exactTown) : null;
      if (own === null && !at.some((p) => (near && metresApart(p, near) <= NEAR_KM * 1000) || listed?.get(p.place)?.has(item))) continue;
      out.push({ e, tier: TOWN_TIER + (own === null ? 4 : 0) + (e.key === name ? 0 : 2) + (e.alias !== null ? 1 : 0) });
    }
    // (T1834) the biggest lakes are listed by their parts alone ("babine lake — main body"): a part answers for its lake
    const named = (e: Entry) => e.key === name || e.key.startsWith(`${name} — `);
    if (at.length && !out.some((r) => named(r.e))) {
      if (!lists && ix._e.some((e) => (whole ? e.key === name : e.key.startsWith(name))))
        for (const p of [...at].sort((a, b) => (b.pop ?? 0) - (a.pop ?? 0)).slice(0, ASK_TOWNS)) ask.add(p);
      const far = (e: Entry) => { const near = ix.waters[e.water]!.near; return near ? Math.min(...at.map((p) => metresApart(p, near))) : Infinity; };
      // a smaller stream of the name with no town known may be the one meant: then none is offered from farther off
      const unplaced = ix._e.some((e) => e.key === name && !ix.waters[e.water]!.near && !isLong(ix.waters[e.water]!));
      const reaches = (w: IndexWater, m: number) => m <= LONG_REACH_KM * 1000 || (w.kind !== "lake" && !unplaced);
      const big = ix._e.filter((e) => named(e) && isLong(ix.waters[e.water]!)).map((e) => ({ e, m: far(e) }))
        .filter(({ e, m }) => reaches(ix.waters[e.water]!, m)).sort((a, b) => a.m - b.m);
      // the nearest water of the name; of a lake in parts, each big part in reach (their order is `offer`'s: the biggest first)
      for (const { e } of big[0]?.e.key === name ? big.slice(0, 1) : big.filter((b) => b.e.key !== name)) out.push({ e, tier: TOWN_TIER + 10 });
    }
    if (out.length) return { out, ask: [...ask] };
  }
  return { out: [], ask: [...ask] };
}

/**
 * (T927) THE BOUNDARY PLACES a query names, best first (`CUT_LIMIT`): by the place's words or another name of it — exact ·
 * prefix · a word, the `matchTier` ladder without "anywhere inside" (a place is a name of its own; three letters inside
 * one is no ask) — or, for every place and the only way for a `generic` one, every query word starting a word of the
 * place or of its water's name, at least one of each, the water's being more than a kind ("cowichan lower falls", not
 * "creek falls"). Quality first, then the bigger water; two places on one blue line within `CUT_SAME_PLACE_M` are one row.
 * `inArea`: the area the query named, if any. Never by a typo: a place is found as typed. (T1702, Dawson 2026-12-22) Its words may be
 * typed in any order and with some left out ("mission bridge" is "CPR Bridge at Mission"), one of them naming more than a kind of place.
 */
export function queryCuts<W extends IndexWater, P extends IndexPlace>(
    ix: SearchIndex<W, P>, asked: string, inArea: ((w: W) => boolean) | null = null, limit = CUT_LIMIT): CutMatch<W>[] {
  const q = foldKey(asked);
  if (q.length < 3 || !ix._c.length) return [];
  const qWord = !hasSep(q);
  const qWords = wordsOf(cutWordsKey(q));
  const kindOnly = qWords.length === 1 && PLACE_KIND_WORDS.has(qWords[0]!);
  const found: { c: CutEntry; tier: number; as: string | null }[] = [];
  const nameWords = new Map<number, readonly string[]>();
  const wordsOfWater = (w: number) => {
    let n = nameWords.get(w);
    if (!n) nameWords.set(w, n = wordsOf(cutWordsKey(ix._e[w]!.key)));
    return n;
  };
  for (const c of ix._c) {
    const water = ix.waters[c.water]!;
    if (inArea && !inArea(water)) continue;
    let tier: number | null = null, as: string | null = null;
    if (!c.cut.generic) {
      for (const k of c.keys) {
        const t = tierOf(q, qWord, k.key, k.wordKey, k.alt !== null);
        if (t !== null && t < (kindOnly ? 4 : 6) && (tier === null || t < tier)) { tier = t; as = k.alt; }
      }
    }
    if (tier === null && qWords.length >= 2) {
      const name = wordsOfWater(c.water);
      let inPlace = false, inName = false, every = true;
      for (const qw of qWords) {
        const p = c.words.some((w) => w.startsWith(qw)), n = name.some((w) => w.startsWith(qw));
        if (!p && !n) { every = false; break; }
        if (p && !name.some((w) => w === qw)) inPlace = true;
        if (n && !KIND_WORDS.has(qw) && qw.length >= 3) inName = true;
      }
      if (every && inPlace && inName) tier = 4;
      if (tier === null && !c.cut.generic && qWords.some((x) => x.length >= 3 && !NO_PLACE_WORDS.has(x))) {
        const hit = c.keys.find((k) => { const own = wordsOf(cutWordsKey(k.key)); return qWords.every((x) => own.some((w) => w.startsWith(x))); });
        if (hit) { tier = 5; as = hit.alt; }
      }
    }
    if (tier !== null) found.push({ c, tier, as });
  }
  const size = ix._size;
  found.sort((a, b) => a.tier - b.tier || size[b.c.water]! - size[a.c.water]!
    || a.c.cut.words.length - b.c.cut.words.length || a.c.cut.words.localeCompare(b.c.cut.words) || a.c.cut.m - b.c.cut.m);
  const out: CutMatch<W>[] = [];
  for (const f of found) {
    if (out.length >= limit) break;
    const near = out.some((o) => o.blk === f.c.cut.blk && Math.abs(o.m - f.c.cut.m) < CUT_SAME_PLACE_M);
    const twin = out.some((o) => o.item === f.c.cut.item && searchKey(o.words) === searchKey(f.c.cut.words));
    if (near || twin) continue;
    out.push({ ...f.c.cut, water: ix.waters[f.c.water]!, matchedAs: f.as });
  }
  return out;
}

/** The towns a query means: the name as typed (exact · prefix · word · anywhere), else within an edit. Biggest first. */
export function queryPlaces<W extends IndexWater, P extends IndexPlace>(
    ix: SearchIndex<W, P>, query: string, limit = 6): P[] {
  const q = foldKey(query);
  if (q.length < 2 || limit < 1) return [];
  const qWord = !hasSep(q);
  const found: { p: number; tier: number }[] = [];
  ix._pk.forEach((k, p) => {
    const tier = k === q ? 0 : k.startsWith(q) ? 1 : qWord && wordKeyOf(k).includes(` ${q}`) ? 2 : k.includes(q) ? 3 : null;
    if (tier !== null) found.push({ p, tier });
  });
  if (!found.length && q.length >= 4) {
    const per = fuzzyEntries(wordsOf(q), ix._pvocab);
    for (const [p, d] of per) found.push({ p, tier: 3 + d });
  }
  return found
    .sort((a, b) => a.tier - b.tier || (ix.places[b.p]!.pop ?? 0) - (ix.places[a.p]!.pop ?? 0)
      || ix._pk[a.p]!.length - ix._pk[b.p]!.length)
    .slice(0, limit).map((f) => ix.places[f.p]!);
}

/**
 * The words a row says for where a water is: "Region 2 · MU 2-8", "Regions 2 and 5 · MUs 2-8, 2-9", or the first units and
 * a count when it spans many ("MUs 2-8, 2-9 +12"). Empty when the release states no area.
 */
export function areaPhrase(regions: readonly string[], mus: readonly string[], showMus = 2): string {
  const parts: string[] = [];
  if (regions.length)
    parts.push(regions.length === 1 ? `Region ${regions[0]}`
      : `Regions ${regions.slice(0, -1).join(", ")} and ${regions[regions.length - 1]}`);
  if (mus.length) {
    const head = mus.slice(0, showMus).join(", ");
    parts.push(`${mus.length === 1 ? "MU" : "MUs"} ${head}${mus.length > showMus ? ` +${mus.length - showMus}` : ""}`);
  }
  return parts.join(" · ");
}

/** the towns a repeated place name is placed against (T972) */
const ANCHOR_KINDS = new Set(["city", "town", "village"]);
const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

/** how far, by how fine a reading: 0 whole km, 1 tenths of a km, 2 to ten metres, 3 to the metre. From 1 km on it is written in
 *  km ("128.07 km", never "128070 m"; Dawson 2027-01-02, pick A: the same fineness, so the lines stay apart) */
const distanceWords = (m: number, fine: 0 | 1 | 2 | 3): string => {
  if (fine === 0) return m < 500 ? "under 1 km" : `${Math.round(m / 1000)} km`;
  if (fine === 1) return `${(m / 1000).toFixed(1)} km`;
  const near = fine === 2 ? Math.round(m / 10) * 10 : Math.round(m);
  return near < 1000 ? `${near} m` : `${(near / 1000).toFixed(fine)} km`;
};
const NEAREST_TOWNS = 4;

/** (T1835) Two points of one name nearer than this are one place, drawn twice in the source: West Kelowna's are 2.7 km apart. */
const ONE_PLACE_KM = 3;

/**
 * (T1835, r25-names-6, Dawson 2026-12-24: "yes") ONE ROW FOR A PLACE: of the points of one name within `ONE_PLACE_KM` of each other, the one
 * with the most people, else the bigger kind, else the first. Their lists of waters are the same but for the edge.
 */
export function onePerPlace<P extends IndexPlace>(places: readonly P[]): readonly P[] {
  const rank = (p: P) => HANDICAP_KM[p.kind] ?? UNKNOWN_HANDICAP_KM;
  const same = new Map<string, P[]>();
  for (const p of places) { const k = foldKey(p.name); (same.get(k) ?? same.set(k, []).get(k)!).push(p); }
  const drop = new Set<P>();
  for (const group of same.values()) {
    if (group.length < 2) continue;
    const kept: P[] = [];
    for (const p of [...group].sort((a, b) => (b.pop ?? 0) - (a.pop ?? 0) || rank(a) - rank(b)))
      if (kept.some((k) => metresApart(k, p) <= ONE_PLACE_KM * 1000)) drop.add(p); else kept.push(p);
  }
  return drop.size ? places.filter((p) => !drop.has(p)) : places;
}

/**
 * (T972) Places that share a name ("Thompson Plateau" is ten gazetteer points) read as alike rows, also when their kinds differ
 * (T1835, r39-lists-1, Dawson 2026-12-24: "yes"): Summit Lake is a village, a hamlet and a locality, two of them 570 km apart. Each of
 * them gets where it lies (distance and compass bearing from a city, town or village) so a reader can tell them apart.
 * The reference is never the place itself nor a town of its own name (two "North Vancouver" cities are not each other's
 * reference). Where lines still collide inside a group, the colliding ones read finer (tenths of a km, tens of
 * metres, the metre) and then from the next town out. Places with a name of their own are left as they are; no row is dropped.
 */
export function tellPlacesApart<P extends TownRow>(places: readonly P[]): readonly P[] { return runNow(tellPlacesApartSteps(places)); }
type TownRow = { name: string; kind: string; lat: number; lon: number; apart?: string };

/** `tellPlacesApart` as steps (`sliced.ts`): it offers to yield after every shared name. */
function* tellPlacesApartSteps<P extends TownRow>(places: readonly P[]): Steps<readonly P[]> {
  const groups = new Map<string, number[]>();
  places.forEach((p, i) => {
    const k = searchKey(p.name);
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(i);
  });
  const out = places.slice() as P[];
  // (T1835) nor a village whose name is shared: "24 km S of Bear Lake" asks which Bear Lake (there are two)
  const anchors = places.filter((p) => p.kind !== "village" || groups.get(searchKey(p.name))!.length === 1);
  for (const [name, ix] of groups) {
    if (ix.length < 2) continue;
    const lines = tellApart(ix.map((i) => places[i]!), anchors, name);
    ix.forEach((i, m) => { if (lines[m]) out[i] = { ...places[i]!, apart: lines[m] }; });
    yield;
  }
  return out;
}

/**
 * (T972; T1425 shares it) THE ONE WAY a point is told from others of the same name: each member's line from the nearest
 * city, town or village of `anchors` ("12 km NE of Williams Lake"), never a town whose name is `own` (a search key);
 * where lines collide, the colliding ones read finer (tenths of a km, tens of metres, the metre) and then from the next
 * town out, read the same way. One line per member, in order; "" where no anchor is known.
 */
export function tellApart(members: readonly { lat: number; lon: number }[],
                          anchors: readonly { name: string; kind: string; lat: number; lon: number }[],
                          own: string): readonly string[] {
  const pool = anchors.filter((a) => ANCHOR_KINDS.has(a.kind) && searchKey(a.name) !== own);
  // each member's readings, plainest first: the nearest town whole km, tenths, tens of m, then each next town out read the same way
  const readings = members.map((p) => {
    // the nearest few, kept in order as the towns pass (of two as far, the first): sorting them all took most of a second on a phone
    const near: { a: (typeof pool)[number]; d: number }[] = [];
    for (const a of pool) {
      const worst = near.length < NEAREST_TOWNS ? Infinity : near[near.length - 1]!.d;
      if (Math.abs(p.lat - a.lat) * METRES_PER_DEGREE > worst) continue;   // farther by its latitude alone
      const d = metresApart(p, a);
      if (!(d < worst)) continue;
      if (near.length === NEAREST_TOWNS) near.pop();
      let i = near.length;
      while (i > 0 && near[i - 1]!.d > d) i--;
      near.splice(i, 0, { a, d });
    }
    const lines: string[] = [];
    near.forEach(({ a, d }, n) => {
      const bearing = (Math.atan2((p.lon - a.lon) * Math.cos((p.lat * Math.PI) / 180), p.lat - a.lat) * 180) / Math.PI;
      const dir = COMPASS[Math.round(((bearing + 360) % 360) / 45) % 8]!;
      // (T1425, 0.12.0 site build) the next towns out read finer too: 72 Jennings Lakes ran out of readings with two still
      // "191 km N of Telegraph Creek" (alike to the metre from the nearest town, and to the km from the next three)
      for (const fine of [0, 1, 2, 3] as const) lines.push(`${distanceWords(d, fine)} ${dir} of ${a.name}`);
    });
    return lines;
  });
  const at = members.map(() => 0);
  const line = (m: number) => readings[m]![Math.min(at[m]!, readings[m]!.length - 1)] ?? "";
  for (let guard = 0; guard < 20; guard++) {
    const clash = members.map((_, m) => members.some((__, o) => o !== m && line(o) === line(m)));
    if (!clash.some(Boolean)) break;
    clash.forEach((c, m) => { if (c && at[m]! < readings[m]!.length - 1) at[m]!++; });
  }
  return members.map((_, m) => line(m));
}
