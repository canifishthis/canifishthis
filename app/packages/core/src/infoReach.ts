/**
 * (T1332 stage C, owner's pick R3, 2026-11-30) HOW FAR SEA-RUN FISH GET UP A STREAM: ONE line, dark where salmon and
 * steelhead both get, light where only steelhead go on; one tile "How far up?" (the farther limit, the nearer
 * under it), MODELLED (the Province's habitat accessibility model, `reach` table: the models differ on purpose, 15 % vs
 * 20 % gradient). And WHERE ON THE MAP: the main stem measured from the mouth, so a km of the water facts (a reach limit,
 * a falls) becomes a place on the water's own sections — no new data.
 *
 * THE MAIN STEM, FROM WHAT THE APP HOLDS. A stream section's line is the release's `lines` file (`@app/data`
 * `LineReads.sectionLine`: FWA stream key `blk` and route measures [from, to) in metres; `to` open on a stream's only
 * section) and its length is water `part_section.m` (`partLengths`). The main stem is the blue line carrying the most of
 * the water's length — the bundle's one main line (`lines.main_line`); on the 0.10.0 atlas this pick agrees with the
 * bundle's on-stem sections for every one of the 11,844 streams the water facts measure. Its MOUTH is the lowest
 * measure of the water's own sections on it, as the water facts measure their km from (`barriers_fwa.Stems`), so a
 * section's km from the mouth is its measure less the mouth's.
 *
 * DRAWING A LIMIT THAT FALLS MID-SECTION (most do: on 0.10.0, 6,793 of 7,342 lower limits are more than 50 m from a
 * section end, and 3,852 are on a stream with ONE section). A section wholly inside a shade is listed by id (`dark` /
 * `light`: the map lights it whole, a feature-state); a section a limit cuts is a PIECE (`pieces`: the fraction of its
 * measured span from its downstream end, 0..1), which the map draws by cutting that section's line. A limit within
 * `SNAP_M` of a section end is that end (the km are 0.1 km steps: ±50 m), so no sliver is drawn.
 */
import { INFO_CARD_WORDS } from "./infoWords";
import { kmText as km1 } from "./format";
import type { InfoTile } from "./infoCard";
import type { ReachRow } from "./waterFacts.generated";

const R = INFO_CARD_WORDS.reach;

type Fish = "salmon" | "steelhead";
interface Answer { readonly fish: Fish; readonly kind: "none" | "whole" | "lower"; readonly km: number | null }

/**
 * (T1869, Dawson 2026-12-24: "Or both from real mouth?") THE KM A PERSON READS. The water facts count from the lowest piece
 * the app holds; a river that leaves B.C. has `outsideKm` more below it, and its parts are named from the real mouth
 * ("Region 2 boundary (km 199.4)"). So every km said on Facts adds them. Places on the stem (`stemPoint`, `reachDraw`) stay
 * in the facts' own km.
 */
export const kmFromMouth = (km: number, outsideKm = 0): number => km + outsideKm;

/** The model's answers, salmon first; an unanswered fish is not in the list. */
function answers(r: ReachRow | null): Answer[] {
  if (!r) return [];
  const out: Answer[] = [];
  const add = (fish: Fish, kind: Answer["kind"] | null, km: number | null) => {
    if (!kind) return;
    // (T1688, owner 2026-12-22) falls at the mouth (Falls River): a limit that rounds to 0 km is a creek the fish cannot swim up
    out.push(kind === "lower" && km !== null && km1(km) === km1(0) ? { fish, kind: "none", km: null } : { fish, kind, km: kind === "lower" ? km : null });
  };
  add("salmon", r.salmon, r.salmon_km);
  add("steelhead", r.steelhead, r.steelhead_km);
  return out;
}

/** How far an answer reaches, to order two: none 0, a lower limit its km (an unknown one just above none), whole ∞. */
const reachOf = (a: Answer): number => (a.kind === "none" ? 0 : a.kind === "whole" ? Infinity : a.km ?? 1e-9);
const same = (a: Answer, b: Answer) => a.kind === b.kind && a.km === b.km;

/**
 * THE TILE "Salmon go up" / "Steelhead go up" (the fish whose reach the answer is): the farther answer ("Up to 33.6 km", "Whole river", "Cannot swim up"), the nearer
 * fish's under it ("salmon up to 16.1 km"), MODELLED. Null: the model answered neither fish.
 */
export function reachTile(r: ReachRow | null, noun: string, outsideKm = 0): InfoTile | null {
  const as = answers(r);
  if (!as.length) return null;
  const [near, far] = as.length === 2 && reachOf(as[0]!) > reachOf(as[1]!) ? [as[1]!, as[0]!] : [as[0]!, as[as.length - 1]!];
  const answer = far.kind === "whole" ? R.whole(noun) : far.kind === "none" ? R.cannot
    : far.km !== null ? R.lower(km1(kmFromMouth(far.km, outsideKm))) : R.lowerPart;
  const other: Fish = far.fish === "salmon" ? "steelhead" : "salmon";
  const sub = as.length === 1 ? R.onlyModelled(R[far.fish], R[other])
    : same(near, far) ? R.both
    : near.kind === "none" ? R.cannotSub(R[near.fish])
    : near.km !== null ? R.to(R[near.fish], km1(kmFromMouth(near.km, outsideKm))) : R.toPart(R[near.fish]);
  // the label names the fish whose reach the answer is: steelhead when they go farther or are the only fish modelled
  const steelheadAnswer = far.fish === "steelhead" && (as.length === 1 || !same(near, far));
  const question = steelheadAnswer ? INFO_CARD_WORDS.tiles.seaRunSteelhead : INFO_CARD_WORDS.tiles.seaRun;
  return { key: "seaRun", question, answer, sub, modelled: true, osm: false, small: null,
           label: INFO_CARD_WORDS.tileLabel(question, answer, sub, true) };
}

/** Runs the fish map speaks against (T1849). `brief` stands under the shut fold's title, `why` above the opened runs. */
export interface RunsDoubt { readonly brief: string; readonly why: string }

/**
 * (T1849, owner 2026-12-23: "yes fix it but we can make it collapsible when unsure instead? usually this means old data surveys before dams etc..")
 * THE RUNS AND THE REACH DISAGREE: the model says that a fish cannot swim up this water, and a run of that fish is listed on it (the runs are
 * a whole watershed's, or a stream count from any year). Neither is dropped: the runs start folded, with the doubt said. Null: they agree.
 */
export function runsDoubt(reach: ReachRow | null, fish: readonly { readonly code: string | null }[], noun: string): RunsDoubt | null {
  const kept = answers(reach).filter((a) => a.kind === "none"
    && fish.some((f) => f.code !== null && (f.code === "ST") === (a.fish === "steelhead"))).map((a) => R[a.fish]);
  if (!kept.length) return null;
  const who = kept.join(" and "), W = INFO_CARD_WORDS.runs;
  return { brief: W.doubt(who, noun), why: W.doubtWhy(who, noun) };
}

export interface ReachWords {
  /** the small table's heading ("How far fish can swim up") */
  readonly title: string;
  /** one row per answered fish, salmon first: { fish: "Salmon", value: "Up to 16.1 km" } */
  readonly rows: readonly { readonly fish: string; readonly value: string }[];
  /** a dam stands below a modelled limit: said, since the model counts only natural barriers */
  readonly dam: string | null;
  /** what the figures are */
  readonly note: string;
}

/** The reach in sentences (the map card, a screen reader); null: neither fish answered. */
export function reachWords(r: ReachRow | null, noun: string, outsideKm = 0): ReachWords | null {
  const as = answers(r);
  if (!as.length) return null;
  const T = R.table;
  const rows = as.map((a) => ({
    fish: a.fish === "salmon" ? "Salmon" : "Steelhead",
    value: a.kind === "whole" ? T.whole(noun) : a.kind === "none" ? T.none : a.km !== null ? T.upTo(km1(kmFromMouth(a.km, outsideKm))) : T.lowerPart,
  }));
  return { title: T.title, rows, dam: r!.salmon_dam_below || r!.steelhead_dam_below ? R.dam(noun) : null, note: R.note };
}

// ---- the main stem ---------------------------------------------------------------------------------------------------

/** A km of the water facts is rounded to 0.1 km: a limit or mark within this many metres of a section end is that end. */
export const SNAP_M = 50;

/** One stream section of the water as the app holds it: `lines`' stream key and measures, `part_section.m`'s length.
 *  `to` null: open (the release's `LINE_OPEN`, a stream's only section): it ends at `from + length`. */
export interface StemSection {
  readonly sid: number;
  readonly blk: number;
  readonly from: number;
  readonly to: number | null;
  readonly length: number | null;
}

/** A main-stem section's span in metres from the mouth, [lo, hi). */
export interface StemSpan { readonly sid: number; readonly lo: number; readonly hi: number }

export interface Stem {
  readonly blk: number;
  /** the main stem's sections, mouth first */
  readonly spans: readonly StemSpan[];
  /** the water's other line sections (side channels, forks): no place on the stem */
  readonly off: readonly number[];
  /** (T1363) the water's own polygons (`mainStem`'s `polys`): no line, no measure, so no place on the stem */
  readonly polys: readonly number[];
}

/**
 * THE WATER'S MAIN STEM: the stream key carrying the most of the water's length (ties: the lower key), its sections
 * measured from the mouth. Null: no section, or a main-stem section whose end is not known (open, with no length) — the
 * stem is then not measured, and nothing is placed on it (said, never guessed).
 *
 * (T1363) `polys`: the water's sections with NO line in `lines`, its own polygons (a canal, a river's wide reach: the
 * registry folds them into their river, AGENTS 55). The Vedder Canal is one: 4.7 km of the Vedder River's own blue line
 * inside a manmade waterbody, which `lines` does not hold, so the reach line stopped at both ends of it. The release has
 * no measure for a polygon (and a gap in the stem may be a lake), so it has no place on the stem and is never placed by
 * guess: `reachDraw` lights it only when EVERY answer is "whole" (any shade else would claim a fish it cannot place), and
 * the map draws the route the tiles carry under its id (`pipeline/deliver/tiles/export.py` writes a stream's own polygon's
 * route to the `stream` layer under the polygon's section id).
 */
export function mainStem(sections: readonly StemSection[], polys: readonly number[] = []): Stem | null {
  const end = (s: StemSection): number | null => s.to ?? (s.length !== null ? s.from + s.length : null);
  const total = new Map<number, number>();
  for (const s of sections) total.set(s.blk, (total.get(s.blk) ?? 0) + (s.length ?? (s.to !== null ? s.to - s.from : 0)));
  let blk: number | null = null;
  for (const [k, v] of total) if (blk === null || v > total.get(blk)! || (v === total.get(blk)! && k < blk)) blk = k;
  if (blk === null) return null;
  const main = sections.filter((s) => s.blk === blk);
  if (main.some((s) => end(s) === null)) return null;
  const mouth = Math.min(...main.map((s) => s.from));
  const spans = main.map((s) => ({ sid: s.sid, lo: s.from - mouth, hi: end(s)! - mouth })).sort((a, b) => a.lo - b.lo);
  return { blk, spans, off: sections.filter((s) => s.blk !== blk).map((s) => s.sid), polys: [...polys] };
}

/** A place on the stem: the section and the fraction of its measured span from its downstream end (0..1). */
export interface StemPoint { readonly sid: number; readonly f: number }

/**
 * Where `km` from the mouth is on the stem; within `SNAP_M` of a section end (or of the stem's ends) it is that end.
 * Null: off the measured stem (past its top, or in a gap: a lake or a river polygon on the way, which has no line).
 */
export function stemPoint(stem: Stem, km: number): StemPoint | null {
  const m = km * 1000;
  let best: { p: StemPoint; d: number } | null = null;
  for (const s of stem.spans) {
    const d = m < s.lo ? s.lo - m : m > s.hi ? m - s.hi : 0;
    if (d > SNAP_M || (best && best.d <= d)) continue;
    const len = s.hi - s.lo;
    let f = len > 0 ? Math.min(1, Math.max(0, (m - s.lo) / len)) : 0;
    if (len > 0 && f * len <= SNAP_M) f = 0;
    else if (len > 0 && (1 - f) * len <= SNAP_M) f = 1;
    best = { p: { sid: s.sid, f }, d };
  }
  return best?.p ?? null;
}

// ---- drawing the reach (R3) ------------------------------------------------------------------------------------------

export type ReachShade = "dark" | "light";

/** A cut section's lit part: fractions [from, to) of its measured span from its downstream end. */
export interface ReachPiece { readonly sid: number; readonly shade: ReachShade; readonly from: number; readonly to: number }

export interface ReachDraw {
  /** sections lit whole, dark: salmon and steelhead both get (or, one fish answered, that fish) */
  readonly dark: readonly number[];
  /** sections lit whole, light: only the farther fish goes on */
  readonly light: readonly number[];
  /** the sections a limit cuts: each lit part */
  readonly pieces: readonly ReachPiece[];
  /** the key: each shade drawn, named ("salmon and steelhead", "steelhead only"); MODELLED is said beside it */
  readonly legend: readonly { readonly shade: ReachShade; readonly words: string }[];
}

/**
 * WHAT THE MAP DRAWS for R3, from the reach and the stem. A "lower" limit falls on the MAIN STEM only (the model's km);
 * the water's other sections are lit only by a "whole" answer (dark when both fish reach the whole water, light when only
 * the farther one does). Null: nothing to draw — no answer, both "none", or a "lower" limit with no km (the model put it
 * off the main stem): the tile and sentences still say it.
 */
export function reachDraw(r: ReachRow | null, stem: Stem): ReachDraw | null {
  const as = answers(r);
  if (!as.length || as.some((a) => a.kind === "lower" && a.km === null)) return null;
  const sorted = [...as].sort((a, b) => reachOf(a) - reachOf(b));
  const near = sorted[0]!, far = sorted[sorted.length - 1]!;
  const lim = (a: Answer) => (a.kind === "none" ? 0 : a.kind === "whole" ? Infinity : a.km! * 1000);
  const snap = (m: number) => {
    if (!Number.isFinite(m) || m === 0) return m;
    for (const s of stem.spans) for (const e of [s.lo, s.hi]) if (Math.abs(e - m) <= SNAP_M) return e;
    return m;
  };
  const D = snap(lim(near));
  const L = as.length === 2 ? snap(lim(far)) : D;
  const dark: number[] = [], light: number[] = [], pieces: ReachPiece[] = [];
  for (const s of stem.spans) {
    const len = s.hi - s.lo;
    const part = (shade: ReachShade, a: number, b: number) => {
      const lo = Math.max(a, s.lo), hi = Math.min(b, s.hi);
      if (hi <= lo) return;
      if (lo === s.lo && hi === s.hi) (shade === "dark" ? dark : light).push(s.sid);
      else pieces.push({ sid: s.sid, shade, from: (lo - s.lo) / len, to: (hi - s.lo) / len });
    };
    part("dark", 0, D);
    part("light", D, L);
  }
  // (T1363) every answer "whole" (the nearer is): the water's own polygons too; any other answer leaves them unlit (no measure)
  if (D === Infinity) dark.push(...stem.off, ...stem.polys);
  else if (L === Infinity) light.push(...stem.off);
  const lit = (shade: ReachShade) => (shade === "dark" ? dark.length : light.length) + pieces.filter((p) => p.shade === shade).length > 0;
  const G = R.legend;
  const legend: { shade: ReachShade; words: string }[] = [];
  if (lit("dark")) legend.push({ shade: "dark", words: as.length === 1 ? G[near.fish] : G.both });
  if (lit("light")) legend.push({ shade: "light", words: far.fish === "steelhead" ? G.steelheadOnly : G.salmonOnly });
  return legend.length ? { dark, light, pieces, legend } : null;
}
