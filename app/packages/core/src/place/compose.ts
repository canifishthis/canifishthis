/**
 * (T1191, T1425, T1199 pick D) THE ONE PLACE COMPOSER. Every word that says where a part or a water is comes from here,
 * over the facts Python writes (`types.ts`, `tickets/T1191-files/place-fact.md`): a part's name, its ranked chips, the
 * closure line's area, and a water's "which one" line where its name is shared. Joins stay in the front end (owner
 * 2026-11-26: "each of those use the downstream end and upstream to get the scope. all of this happens in front end to
 * allow stuff like salmon regs to change from feeds and update cleanly"): `joinFacts` joins the pieces `mergeNav`
 * groups, and the joined fact goes through exactly the code a shipped part does. A missing fact throws (never a guess).
 *
 * The grammar (design round 2-3, with the owner's rulings of 2026-11-26/27 and 2026-12-04):
 *   1. a water with one entry: its own name, no locator (Q7/Q10: "if it is the only section it doesnt need a locator")
 *   2. several entries, each by its scope:
 *        outside        "<water> outside B.C."
 *        side           "Side channel" / "N side channels" (Q9 plain), or "Side channels inside <area>" where an area is why
 *        main line      "Main channel": a mouth → source run beside side-channel entries (Q10)
 *        stem           "Inside <area>" where a binding area is why it exists (design rule 4), or a non-binding one
 *                       is and no other entry of the water lies inside it (T1473); else "lo → hi" by the end
 *                       words, an end that is a region line saying so: "(Region 7A boundary)" (owner 2026-12-04)
 *   3. two entries alike: told apart by their km, never numbered ("no part x of n names anywhere in the app")
 *   4. chips: the area's state first in the words ("Closed: <area>", "<area> rules", "In <area>", "Partly in <area>")
 */
import { endWords, spanName, type EndsTable } from "../ends";
import { REGION_NAMES } from "../offline";
import { areaPhrase, tellApart } from "../searchIndex";
import { nameKey } from "../searchKey";
import { runNow, YIELD_EVERY, type Steps } from "../sliced";
import type { AreaKind, AreasTable, AreaWords, PlaceArea, PlaceFact, PlaceShape, PlaceWhy } from "./types";

export class PlaceError extends Error {}

/** The composer's words, whole (AGENTS 33: a test pins each finished string). */
export const PLACE_WORDS = {
  outside: (water: string) => `${water} outside B.C.`,
  side: (n: number) => (n === 1 ? "Side channel" : `${n} side channels`),
  sideInside: (n: number, area: string) => `${n === 1 ? "Side channel" : "Side channels"} inside ${area}`,
  /** (T1759, `isbug-r25-river-1`) a stretch with a closed area in its middle: "Davie River confluence → Source, except Nimpkish River Eco Reserve" */
  except: (name: string, areas: readonly string[]) => `${name}, except ${areas.join(" and ")}`,
  main: "Main channel",
  inside: (area: string) => `Inside ${area}`,
  /** (owner 2026-12-04, T1414: "Side channel below Euchiniko River (Region 7A boundary)") */
  regionLine: (codes: readonly string[]) =>
    `(Region${codes.length > 1 ? "s" : ""} ${codes.map((c) => c.toUpperCase()).join(" and ")} boundary)`,
  km: (a: number, b: number) => `(km ${fmtKm(a)}–${fmtKm(b)})`,
  closedArea: (area: string) => `Closed: ${area}`,
  closedPartly: (area: string) => `Closed all year · partly in ${area}`,
  closedAllYear: "Closed all year",
  areaRules: (area: string) => `${area} rules`,
  inArea: (area: string) => `In ${area}`,
  partlyIn: (area: string) => `Partly in ${area}`,
  drainsTo: (water: string) => `Drains to ${water}`,
  /** (T1199 pick D, owner 2026-12-07: "D: name the area in the line") */
  closureArea: (line: string, areas: readonly string[]) => `${line} (${areas.join(" and ")})`,
  /** (T1199 pick D on a reserve, owner 2026-12-08: "'No fishing in <reserve>.' (Recommended)") */
  noFishingIn: (areas: readonly string[]) => `No fishing in ${areas.join(" and ")}.`,
  /** (T1425 pick B, owner 2026-12-08: "the region + near town is good"; no same-name badge) */
  nearTown: (town: string) => `near ${town}`,
  whichOne: (region: string, line: string | null) => (line ? `${region} · ${line}` : region),
} as const;

const fmtKm = (k: number) => (Math.round(k * 10) / 10).toString();

/** A part's facts as the map holds it, with its two end tokens (`lo` / `hi`, keys of `display.ends`) and its km span. */
export interface PlacePiece {
  readonly fact: PlaceFact;
  readonly lo: string | null;
  readonly hi: string | null;
  /** km from the mouth of its two ends, where known (a side channel has none) */
  readonly km?: readonly [number, number] | null;
}

/**
 * (T1191) The pieces `mergeNav` joined, as one: ends from the pieces that HAVE them (T1196), side channels joined to the
 * main line fold into it (a stem), channels summed, an area kept "whole" only where every piece is wholly in it. Pieces of
 * two shapes other than stem + side are a defect (`mergeNav` joins only one rule-set group and run).
 */
export function joinFacts(pieces: readonly PlacePiece[]): PlacePiece {
  if (!pieces.length) throw new PlaceError("place: no pieces to join");
  if (pieces.length === 1) return pieces[0]!;
  const shapes = new Set(pieces.map((p) => p.fact.shape));
  const shape = shapes.size === 1 ? pieces[0]!.fact.shape
    : [...shapes].every((s) => s === "stem" || s === "side") ? "stem" : null;
  if (!shape) throw new PlaceError(`place: pieces of shapes ${[...shapes].join(", ")} cannot join`);
  const loAt = pieces.findIndex((p) => p.lo !== null);
  let hiAt = -1;
  for (let i = pieces.length - 1; i >= 0; i--) if (pieces[i]!.hi !== null) { hiAt = i; break; }
  const ids = [...new Set(pieces.flatMap((p) => p.fact.areas.map((a) => a.a)))];
  const areas: PlaceArea[] = ids.map((a): PlaceArea => {
    const of = pieces.map((p) => p.fact.areas.find((x) => x.a === a));
    const binds = of.find((x) => x?.binds)?.binds ?? null;
    return { a, in: of.every((x) => x?.in === "whole") ? "whole" : "part", binds };
  }).filter((x) => x.in === "whole" || x.binds !== null);
  const seen = new Set<string>();
  const why: PlaceWhy[] = [];
  for (const w of pieces.flatMap((p) => p.fact.why)) {
    const k = JSON.stringify(w);
    if (!seen.has(k)) { seen.add(k); why.push(w); }
  }
  const around = [...new Set(pieces.flatMap((p) => p.fact.around ?? []))];
  const kms = pieces.flatMap((p) => (p.km ? [p.km[0], p.km[1]] : []));
  return {
    fact: { v: 1, shape, ch: shape === "side" ? pieces.reduce((n, p) => n + p.fact.ch, 0) : 0, areas,
            why: shape === "stem" ? why.filter((w) => w.kind !== "drains") : why,
            ...(around.length ? { around } : {}),
            rb: { lo: loAt < 0 ? null : pieces[loAt]!.fact.rb.lo, hi: hiAt < 0 ? null : pieces[hiAt]!.fact.rb.hi } },
    lo: loAt < 0 ? null : pieces[loAt]!.lo,
    hi: hiAt < 0 ? null : pieces[hiAt]!.hi,
    km: kms.length ? [Math.min(...kms), Math.max(...kms)] : null,
  };
}

function area(areas: AreasTable, id: string): AreaWords {
  const w = areas[id];
  if (!w) throw new PlaceError(`place: area ${id} is not in this release's display.areas`);
  return w;
}

/** The binding area that is why the entry exists, wholly around it: its name says it. */
function namingArea(e: PlacePiece, areas: AreasTable): AreaWords | null {
  for (const w of e.fact.why) {
    if (w.kind !== "area") continue;
    const a = e.fact.areas.find((x) => x.a === w.a);
    if (a && a.in === "whole" && a.binds !== null) return area(areas, a.a);
  }
  return null;
}

function endSaid(ends: EndsTable, token: string, side: "lo" | "hi", rb: string | null): string {
  const w = endWords(ends, token, side);
  if (!rb) return w;
  const codes = rb.split("|");
  // an end whose own words already name the region line ("Region 5 boundary") says it once: the 0.12.0 names review
  // (2026-12-09) found 66 "Mouth → Region 5 boundary (Region 5 boundary)"
  if (codes.every((c) => new RegExp(`\\bRegion ${c}\\b`, "i").test(w))) return w;
  return `${w} ${PLACE_WORDS.regionLine(codes)}`;
}

/**
 * (T1473, owner 2026-12-16: "say inside if it is onyl one on that stream inside it if multiple parts are then use current
 * name") The area that is why a stem entry exists, wholly around it, whose rule does not bind it (no-access land), when
 * BOTH its ends are that area's boundary (`area:<name>@…` tokens) and no other entry of the water lies in it, wholly or partly.
 */
function loneInsideArea(e: PlacePiece, all: readonly PlacePiece[], ends: EndsTable, areas: AreasTable): AreaWords | null {
  const { lo, hi } = e;
  if (e.fact.shape !== "stem" || !lo?.startsWith("area:") || !hi?.startsWith("area:")) return null;
  if (lo.split("@")[0] !== hi.split("@")[0]) return null;          // both ends on ONE area's boundary (the owner's question)
  for (const w of e.fact.why) {
    if (w.kind !== "area") continue;
    const a = e.fact.areas.find((x) => x.a === w.a);
    if (!a || a.in !== "whole" || a.binds !== null) continue;
    const words = area(areas, a.a);
    // (review of #1021) the ends are THIS area's boundary: their words name it ("Camp Chilcoten boundary (km 42.5)")
    const on = (t: string) => [words.long, words.short].some((n) => endWords(ends, t, "hi").startsWith(`${n} boundary`));
    if (!on(lo) || !on(hi)) continue;
    // (review of #1021) any other part touching the area, wholly or partly, counts: the owner's "if multiple parts are
    // then use current name" errs towards today's name
    if (all.filter((o) => o.fact.areas.some((x) => x.a === w.a)).length === 1) return words;
  }
  return null;
}

/** One entry's scope words (rule 2), before telling alike entries apart; (T1759) with the closed areas that lie inside it. */
function scopeName(water: string, e: PlacePiece, all: readonly PlacePiece[], ends: EndsTable, areas: AreasTable): string {
  const name = ownScope(water, e, all, ends, areas), around = e.fact.around ?? [];
  return around.length ? PLACE_WORDS.except(name, around.map((a) => area(areas, a).short)) : name;
}

function ownScope(water: string, e: PlacePiece, all: readonly PlacePiece[], ends: EndsTable, areas: AreasTable): string {
  const f = e.fact;
  if (f.shape === "outside") return PLACE_WORDS.outside(water);
  const named = namingArea(e, areas);
  if (f.shape === "side") {
    if (f.ch < 1) throw new PlaceError(`place: a side part of ${water} with no channels`);
    return named ? PLACE_WORDS.sideInside(f.ch, named.short) : PLACE_WORDS.side(f.ch);
  }
  if (named) return PLACE_WORDS.inside(named.short);
  const lone = loneInsideArea(e, all, ends, areas);
  if (lone) return PLACE_WORDS.inside(lone.short);
  if (f.shape === "stem" && e.lo === "mouth" && e.hi === "source" && all.some((o) => o.fact.shape === "side"))
    return PLACE_WORDS.main;
  // the ends (`near:` tokens, a part with no ends: the one name function's own grammar)
  if (e.lo === null || e.hi === null || e.lo.startsWith("near:") || (!f.rb.lo && !f.rb.hi))
    return spanName(ends, water, e);
  return `${endSaid(ends, e.lo, "lo", f.rb.lo)} → ${endSaid(ends, e.hi, "hi", f.rb.hi)}`;
}

/**
 * (T1191 rule 3) Each part's km span from the mouth, from the release's `part.km` (km from the mouth to the part's top on
 * the main stem): from the next lower stem part's top (0 for the lowest) to its own. ONLY A STEM PART HAS ONE: the
 * release gives a side channel (or a lake piece) a km too, where it meets the stem (`part_km`'s fallback), and counted as
 * a stem point it would cut a stem part's span short (review 2026-12-08). Null where the part has none.
 */
export function kmSpans(parts: readonly { readonly km: number | null; readonly shape: PlaceShape | null }[]):
    readonly (readonly [number, number] | null)[] {
  const kms = parts.map((p) => (p.shape === "stem" ? p.km : null));
  return kms.map((k) => {
    if (k === null) return null;
    let lo = 0;
    for (const o of kms) if (o !== null && o < k && o > lo) lo = o;
    return [lo, k] as const;
  });
}

/**
 * (T1191) THE NAMES of a water's entries, all at once so alike ones are told apart (rule 3). One entry: the water's name
 * (no locator line, `locator` false).
 */
export function composeNames(water: string, entries: readonly PlacePiece[], ends: EndsTable, areas: AreasTable):
    { readonly names: readonly string[]; readonly locator: boolean } {
  if (entries.length < 2) return { names: entries.map(() => water), locator: false };
  const names = entries.map((e) => scopeName(water, e, entries, ends, areas));
  const out = names.map((n, i) => {
    if (!names.some((m, j) => j !== i && m === n)) return n;
    const km = entries[i]!.km;
    return km ? `${n} ${PLACE_WORDS.km(km[0], km[1])}` : n;
  });
  return { names: out, locator: true };
}

/**
 * (T1612) THE ONE LIST A WATER'S ENTRIES ARE NAMED OVER, for both callers: the Regulations header (`regs/header.ts`, a part's name
 * where the map's names are not at hand) and the water map (`waterNav.ts` `placeName`). `entries` are the water's entries in order,
 * each with the key its caller reads its name by (a part index, an entry's index). Every entry is named against the others
 * (`composeNames`: rule 3's km, T1473's "only one part inside it"), so a caller that handed a longer or shorter list (the raw
 * parts, or the entries `mergeNav` has joined) would name the same part two ways. The owner's 2026-11-26 rule is that joins
 * happen in the front end, so the list is the joined one wherever a reading joins pieces; with none (not read yet) nothing joins.
 */
export function nameEntries(water: string, entries: readonly { readonly key: number; readonly piece: PlacePiece }[],
                            ends: EndsTable, areas: AreasTable): ReadonlyMap<number, string> {
  const { names } = composeNames(water, entries.map((e) => e.piece), ends, areas);
  return new Map(entries.map((e, i) => [e.key, names[i]!] as const));
}

export type ChipTone = "closed" | "area" | "partly" | "reason";
/** `land`: the area's kind when the map draws it in a colour of its own (a park), so the chip can wear that colour like a land tag (T1554) */
export interface PlaceChip { readonly text: string; readonly tone: ChipTone; readonly rank: number; readonly land?: "park" }
/** (T1722, owner 2026-12-22: "color should be better here.") a National Wildlife Area wears the park green too: the map draws one with its
 *  own fishing rules in it. Read from the area's key (its catalogue layer), because an app already out refuses a kind it does not know. */
const WILDLIFE_AREA = /^area:wildlife_areas_/;
const landOf = (kind: AreaKind, key: string): { land: "park" } | Record<string, never> =>
  kind === "provincial_park" || kind === "national_park" || WILDLIFE_AREA.test(key) ? { land: "park" } : {};

/**
 * (T1191, owner P3: "area names plus ranked chips") A part's area chips, ranked (the access tags, Python's whole, draw
 * before these: "No public access", "On … reserve"). An area that is the name still gets its chip: the chip says the
 * state. No-access land's chip is the access tag's, so its area is left to it here.
 */
export function placeChips(fact: PlaceFact, areas: AreasTable, closedAllYear: boolean,
                           waterName: (item: string) => string): readonly PlaceChip[] {
  const out: PlaceChip[] = [];
  for (const a of fact.areas) {
    const w = area(areas, a.a);
    if (w.kind === "no_access") continue;
    if (a.binds === "closes") out.push(a.in === "whole" ? { text: PLACE_WORDS.closedArea(w.short), tone: "closed", rank: 4 }
                                                         : { text: PLACE_WORDS.closedPartly(w.short), tone: "closed", rank: 4 });
    else if (a.in === "whole") out.push(a.binds === "rules" ? { text: PLACE_WORDS.areaRules(w.short), tone: "area", rank: 5, ...landOf(w.kind, a.a) }
                                                            : { text: PLACE_WORDS.inArea(w.short), tone: "area", rank: 6, ...landOf(w.kind, a.a) });
    else if (a.binds === "rules") out.push({ text: PLACE_WORDS.partlyIn(w.short), tone: "partly", rank: 7, ...landOf(w.kind, a.a) });
  }
  if (closedAllYear && !out.some((c) => c.tone === "closed")) out.push({ text: PLACE_WORDS.closedAllYear, tone: "closed", rank: 4 });
  for (const w of fact.why) if (w.kind === "drains") out.push({ text: PLACE_WORDS.drainsTo(waterName(w.w)), tone: "reason", rank: 11 });
  return out.map((c, i) => [c, i] as const).sort((x, y) => x[0].rank - y[0].rank || x[1] - y[1]).map(([c]) => c);
}

/** The rule place words (`rule.parts.where`) that close a kind of area, the area kind each is, and how the line says it:
 *  the reserve rule ("No fishing in ecological reserves") closes ALL fishing, so its line is the owner's sentence with the
 *  reserve in place of the kind ("No fishing in Skeena River Eco Reserve."); a park's line has its own words (the
 *  permit), so the park follows in brackets. An "unless opened" line keeps its words either way. */
const CLOSURE_KINDS: readonly (readonly [RegExp, AreaWords["kind"], "in" | "after"])[] = [
  [/^in national parks$/i, "national_park", "after"],
  [/^in ecological reserves$/i, "eco_reserve", "in"],
  // (T1611) the Province's row closing named park reserves outright ("Pacific Rim, Gwaii Haanas and Gulf Islands National
  // Park Reserves", p.9): the reserve of those that closes this part is named, as an eco reserve's is
  [/national park reserves$/i, "national_park", "in"],
];

/**
 * (T1199 pick D, owner 2026-12-07: "D: name the area in the line") A closure line whose rule closes a KIND of area (its
 * place words `where`: "in national parks", "in ecological reserves") names the area of that kind that closes this
 * part: "Closed unless opened by Parks Canada — a national park fishing permit is required. (Yoho National Park)"; a
 * reserve closure reads "No fishing in Skeena River Eco Reserve." (`unless`: the line is the rule's "unless opened"
 * words, kept). The line as it is where no area of that kind closes the part, or with no facts.
 */
export function closureLine(line: string, where: string | null | undefined, fact: PlaceFact | null, areas: AreasTable,
                            unless = false): string {
  const hit = closingAreas(where, fact, areas);
  if (!hit) return line;
  return hit.form === "in" && !unless ? PLACE_WORDS.noFishingIn(hit.names) : PLACE_WORDS.closureArea(line, hit.names);
}

/** The areas of the kind a rule closes (its place words `where`, `CLOSURE_KINDS`) that close this part, by their short
 *  names, and how a line says them; null where the rule closes no kind of area, or no such area closes the part (the
 *  part's facts name none: the screen then names nothing). */
export function closingAreas(where: string | null | undefined, fact: PlaceFact | null, areas: AreasTable):
    { readonly names: readonly string[]; readonly form: "in" | "after" } | null {
  if (!fact || !where) return null;
  const hit = CLOSURE_KINDS.find(([re]) => re.test(where.trim()));
  if (!hit) return null;
  const [, kind, form] = hit;
  const names = fact.areas.filter((a) => a.binds === "closes").map((a) => area(areas, a.a))
    .filter((w) => w.kind === kind).map((w) => w.short);
  return names.length ? { names, form } : null;
}

/** A search water of a shared name: its regions, the town it is described by (`describeBy`, the search row's), its point. */
export interface NamedWater {
  readonly item: string;
  readonly name: string;
  readonly regions: readonly string[];
  /** (T1636) the management units it touches ("6-12"); absent / empty: not known (the region names it alone) */
  readonly mus?: readonly string[];
  /** the town it is best described by (`describeBy` over `item_near`), or null (no town near) */
  readonly town: string | null;
  /** `item_place.pt`: needed only where region and town still read alike */
  readonly pt: { readonly lat: number; readonly lon: number } | null;
}

/** (T1636) Haida Gwaii's management units. The synopsis prints its waters in Region 1 (Vancouver Island), so the region alone says the wrong place. */
const HAIDA_GWAII_MUS: ReadonlySet<string> = new Set(["6-12", "6-13"]);

/**
 * (T1636) THE ONE PLACE A WATER'S REGION IS PUT INTO WORDS: the region's name ("Cariboo"), except a water whose management
 * units are all Haida Gwaii's (6-12, 6-13), which is "Haida Gwaii" and not the "Vancouver Island" its Region 1 names.
 * (Owner 2026-12-18: "Sandy Creek's subtitle says "Vancouver Island · near Lockeport", but Lockeport is on Haida Gwaii".)
 */
export function waterRegionWords(regions: readonly string[], mus: readonly string[] = []): string {
  if (mus.length && mus.every((m) => HAIDA_GWAII_MUS.has(m))) return "Haida Gwaii";
  if (regions.length === 1) {
    const n = REGION_NAMES[regions[0]!.toLowerCase()];
    return n ?? areaPhrase(regions, []);
  }
  return areaPhrase(regions, []);
}

/**
 * (T1425 pick B, owner 2026-12-08: "B but we should dont the same name banner the region + near town is good") Every water
 * of a shared name says its region and the town it is near: "Cariboo · near 100 Mile House" (the region alone where no
 * town is near). Where those words still read alike (two Peace Moose Lakes near one town), the km line from the nearest
 * town (`tellApart`, the one way places are told apart) takes the town's place: "Peace · 12 km NE of Fort Nelson". A water
 * whose name no other shares gets nothing (absent from the map); no count, no badge.
 */
export function sameNameLines(waters: readonly NamedWater[],
                              towns: readonly { name: string; kind: string; lat: number; lon: number }[]):
    ReadonlyMap<string, string> {
  return runNow(sameNameLinesSteps(waters, towns));
}

/** (T1578) `sameNameLines` as steps (`sliced.ts`): it offers to yield every `YIELD_EVERY` waters and every 32 shared names. */
export function* sameNameLinesSteps(waters: readonly NamedWater[],
                                    towns: readonly { name: string; kind: string; lat: number; lon: number }[]): Steps<ReadonlyMap<string, string>> {
  const groups = new Map<string, NamedWater[]>();
  let n = 0;
  for (const w of waters) {
    const k = nameKey(w.name).replace(/\s+/g, " ");
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(w);
    if (++n % YIELD_EVERY === 0) yield;
  }
  const out = new Map<string, string>();
  let shared = 0;
  for (const [k, g] of groups) {
    if (g.length < 2) continue;
    if (++shared % 32 === 0) yield;
    const said = g.map((w) => PLACE_WORDS.whichOne(waterRegionWords(w.regions, w.mus), w.town ? PLACE_WORDS.nearTown(w.town) : null));
    const alike = new Map<string, number[]>();
    said.forEach((s, i) => (alike.get(s) ?? alike.set(s, []).get(s)!).push(i));
    // (T1425, 0.12.0 site build 2026-12-09) every water that needs a km line is told apart in ONE run per region words, never
    // one run per alike set: two sets of one region (the Wild Goose Lakes near Spilmouse 4 and those with no town near) each
    // came out unique inside, and "38.2 km W of 70 Mile House" twice across them (8 such pairs; the web build refused them)
    const byRegion = new Map<string, NamedWater[]>();
    for (const ix of alike.values()) {
      if (ix.length < 2) { out.set(g[ix[0]!]!.item, said[ix[0]!]!); continue; }
      for (const i of ix) { const r = waterRegionWords(g[i]!.regions, g[i]!.mus); (byRegion.get(r) ?? byRegion.set(r, []).get(r)!).push(g[i]!); }
    }
    for (const [r, need] of byRegion) {
      const lost = need.find((w) => !w.pt);
      if (lost) throw new PlaceError(`place: a water called ${lost.name} has no point to tell it apart`);
      const lines = tellApart(need.map((w) => w.pt!), towns, k);
      need.forEach((w, n) => out.set(w.item, PLACE_WORDS.whichOne(r, lines[n] || null)));
    }
  }
  return out;
}

/**
 * (T1425 pick B) THE SHARED-NAME LINES OF A RELEASE, from what search already reads: each search water's regions and the
 * town it is described by (`IndexWater.near`, `describeBy`), its point (`item_place`, `WaterSource.itemPoints`) and the
 * index's places. One map, item -> line; every surface (card, search row, web title) reads it. A release cut before
 * `item_place` (no points at all) says nothing: an empty map, as before T1425.
 */
export function sameNameOfIndex(
    waters: readonly { readonly item: string; readonly name: string; readonly regions: readonly string[]; readonly mus?: readonly string[];
                       readonly near: { readonly name: string } | null }[],
    points: ReadonlyMap<string, readonly [number, number]>,
    places: readonly { name: string; kind: string; lat: number; lon: number }[]): ReadonlyMap<string, string> {
  return runNow(sameNameOfIndexSteps(waters, points, places));
}

/** (T1578) `sameNameOfIndex` as steps (`sliced.ts`): a phone runs it in slices (`runSliced`), never holding the JS thread while a card opens. */
export function* sameNameOfIndexSteps(
    waters: readonly { readonly item: string; readonly name: string; readonly regions: readonly string[]; readonly mus?: readonly string[];
                       readonly near: { readonly name: string } | null }[],
    points: ReadonlyMap<string, readonly [number, number]>,
    places: readonly { name: string; kind: string; lat: number; lon: number }[]): Steps<ReadonlyMap<string, string>> {
  if (!points.size) return new Map();
  return yield* pointedLinesSteps(waters, points, places);
}

/** The lines of the waters of ONE name (`WaterSource.sameNames`), the release known to hold points: a point it lacks is said, as in the whole. */
export function sameNameOfOne(...of: Parameters<typeof sameNameOfIndex>): ReadonlyMap<string, string> {
  return runNow(pointedLinesSteps(...of));
}

function* pointedLinesSteps(...[waters, points, places]: Parameters<typeof sameNameOfIndex>): Steps<ReadonlyMap<string, string>> {
  const named: NamedWater[] = [];
  for (const w of waters) {
    const p = points.get(w.item);
    named.push({ item: w.item, name: w.name, regions: w.regions, mus: w.mus, town: w.near?.name ?? null, pt: p ? { lon: p[0], lat: p[1] } : null });
    if (named.length % YIELD_EVERY === 0) yield;
  }
  return yield* sameNameLinesSteps(named, places);
}
