/**
 * T300 — THE MAP KEY IN FEW WORDS. The legend overlays the map (T275), so every word in it is map hidden. These are
 * the short forms of the long labels the pages and sheets keep (`WATER_STATUS`, `METHOD_WORDS.legend`, `SALMON_WORDS.legend`,
 * `waterLegend`): same meanings, fewer and plainer words, one table for the strip, the Runs key and the obstacle row.
 * The long labels are not touched; they still head the rows of the sheets and the search.
 */
import { dayLabel } from "./day";
import type { GearMark } from "./method";
import type { SalmonMapStatus } from "./salmon";
import type { WaterStatus } from "./status";
import type { LakeFacts, StockRecency } from "./lakeFacts";
import { DEPTH_FINE_BELOW_M, DEPTH_FINE_STEPS_M } from "./depthFine.generated";
import type { WaterColour } from "./layers";
import type { ObstacleIconKind } from "./obstacleIcons";
import type { RunState } from "./runTiming";

export const MAP_KEY = {
  // (T1211, owner 2026-11-26: "Its own rules / Region rules only") the same words as the status's own label (`WATER_STATUS`)
  status: { own: "Its own rules", base: "Region rules only", no_access: "No access" } satisfies Record<Exclude<WaterStatus, "closed">, string>,
  /** (T1211) the key floating over the map: its chip's word, what it says aloud, and what a press does. T1189 (prototype S1a: "Key"): the chip's
 *  printed word is "Key" (PROPOSAL: the owner has not ruled the word) so the picker, the chip and the © fit one line at 390 px; it is still named "Map key" aloud */
  chip: { word: "Key", label: "Map key", hintOpen: "Shows what the colours and lines mean", hintClose: "Hides the map key",
          /** (T1211) a class shown alone (T377) is said ON the chip, open or closed, so a grey map is never unexplained.
           *  A PREFIX, never a suffix: "Region rules only only", "Closed Oct 10 only" (closed ONLY on Oct 10) misstated the rules */
          showing: (label: string) => `Showing: ${label}`,
          /** what the chip says aloud while one class is shown alone */
          showingAloud: (label: string) => `Map key. Showing ${label} alone on the map`,
          showAll: "Show all", showAllHint: "Shows every class on the map again" },
  /** (T1208) the region boundary's entry: the dash-dot grey line with its band, the line between two regulation regions */
  region: "Region boundary",
  gear: { fly: "Fly only", bait: "Bait ban" } satisfies Record<GearMark, string>,
  notFishing: "Not fishable",
  /** (T759) the issue stripe's entry (Salmon key only): the banner on the water's page says what the rule is */
  issue: "Check rule",
  /** (T882, the owner's pick 2026-11-18 ~22:50: "Check DFO") the check colour is DFO's "To be determined" OR a DFO row the
   *  app could not read, and "Check DFO" is true of both; the long label (`SALMON_WORDS.legend.check`) names the two */
  salmon: { open: "Keep salmon", release: "Release only", closed: "Closed", check: "Check DFO" } satisfies Record<SalmonMapStatus, string>,
  stocked: { season: "This season", year: "This year", recent: "1–3 years ago", decade: "3–10 years ago", old: "Over 10 years ago" } satisfies Record<StockRecency, string>,
  stockedNone: "Not stocked",
  /** (T1269) the Depth colouring's states in few words: lines drawn, a chart with no lines, neither (never "Not surveyed":
   *  a plain lake may have a paper chart nobody has placed) */
  depth: { digitised: "Depth lines", sheet: "Chart only", none: "No depth lines" },
  /** (T1269) the depth lines' entries while they are drawn: the thin line with its number in metres, the heavier 10 m line */
  depthLine: { line: "Depth line, in metres", index: "Every 10 m" },
  /** (T1189 lane ii) the depth credit under the Info map's Depth key: AGREED WORDING (owner 2026-11-28: the permission is "an email or letter"), no link; the map's own © credit (`DEPTH_CREDIT_PARTS`) reads the same one source */
  depthCredit: { label: "Lake depth", source: "Province of British Columbia (used with the Province's written permission)" },
  /** the fish obstacles' marks, by icon kind */
  obstacle: { falls: "Falls", cascade: "Cascade", canyon: "Canyon", velocity: "Fast water", culvert: "Culvert", dam: "Dam", other: "Other" } satisfies Record<ObstacleIconKind, string>,
  /** the Runs map's vertical key: the colour a stream wears, top (most to say) to bottom, and what it says */
  runs: {
    title: "Fish runs",
    rows: [
      { state: "spawn", label: "In the water now" },
      { state: "pass", label: "Passing through" },
      { state: "off", label: "Run, not now" },
      { state: "none", label: "None recorded" },
    ] as const satisfies readonly { state: RunState | "none"; label: string }[],
    describe: "Key to the colours: in the water now, passing through, a run here but not now, none recorded",
  },
} as const;

/**
 * (T1289, owner 2026-11-28: "a color spectrum for depth then the fills for each band are on the spectrum showing depth";
 * "finer steps in the shallow non linear scale") THE DEPTH BANDS' 13 FIXED STEPS, finer in the shallows, the shallow edge of
 * each in metres: the style's `depth_band` stops are these (a test holds the
 * two equal), so a colour means the same depth on every chart, metres or feet.
 */
export const DEPTH_BAND_STEPS_M = [0, 2, 5, 10, 15, 20, 30, 45, 60, 90, 120, 150, 200] as const;
const FT_PER_M = 1 / 0.3048;

/** (T1289) The depth bands' key, one entry per step, shallow to deep: its metres, its feet, and what it says aloud.
 *  (T1296) `steps`: the shallow lakes' own steps (`DEPTH_FINE_STEPS_M`) for their key; the 13 fixed steps otherwise. */
export function depthBandKey(steps: readonly number[] = DEPTH_BAND_STEPS_M): readonly { readonly m: string; readonly ft: string; readonly said: string }[] {
  return steps.map((lo, i) => {
    const hi = steps[i + 1];
    const lf = Math.round(lo * FT_PER_M);
    if (hi === undefined) return { m: `${lo}+ m`, ft: `${lf}+ ft`, said: `deeper than ${lo} m, ${lf} ft` };
    const hf = Math.round(hi * FT_PER_M);
    return { m: `${lo}–${hi} m`, ft: `${lf}–${hf} ft`, said: `${lo} to ${hi} m, ${lf} to ${hf} ft` };
  });
}

/** (T1289) The strip's two rows of numbers: each step's shallow edge in metres, then in feet ("150+" / "492+" last). */
export function depthBandTicks(steps: readonly number[] = DEPTH_BAND_STEPS_M): { readonly m: readonly string[]; readonly ft: readonly string[] } {
  const last = steps.length - 1;
  const tick = (v: number, i: number) => `${v}${i === last ? "+" : ""}`;
  return { m: steps.map((v, i) => tick(v, i)), ft: steps.map((v, i) => tick(Math.round(v * FT_PER_M), i)) };
}

/**
 * (T1296, owner 2026-11-30, from the pictures: "B: whole ramp") THE SHALLOW LAKES' OWN STEPS. A lake whose deepest depth line
 * is under `DEPTH_FINE_BELOW_M` colours its bands every 0.5 m (`DEPTH_FINE_STEPS_M`) on the first seven colours of the ramp: the
 * tiles mark its bands `fine` (decided once, in Python: `pipeline/deliver/tiles/depth_fine.py`, emitted to
 * `depthFine.generated.ts`), and the style's `depth_band_fine` steps on these (a test holds the two equal). On such a lake a colour
 * does not mean the depth it means elsewhere, so while one is on the Info map its key says so and shows that lake's steps.
 */
export { DEPTH_FINE_BELOW_M, DEPTH_FINE_STEPS_M };

/** (T1296) A lake with this deepest charted line (metres; null: the chart says none) wears the fine steps. */
export function isFineDepth(deepestM: number | null): boolean {
  return deepestM !== null && deepestM < DEPTH_FINE_BELOW_M;
}

/** (T1296) Is a lake that wears the fine steps among these sections (the Info map's sections on screen)? By the release's lake
 *  file: each section's chart, its deepest line (the number the tiles were marked by). No file: no. */
export function fineLakeAmong(sections: readonly number[], facts: Pick<LakeFacts, "chart"> | null): boolean {
  return facts !== null && sections.some((s) => isFineDepth(facts.chart(s)?.deepestM ?? null));
}

/** (T1296) The line over a shallow lake's own steps in the Info map's key: plain words (an English-second-language reader), whole. */
export const DEPTH_FINE_NOTE =
  `A very shallow lake is on this map. Its deepest line is ${DEPTH_FINE_STEPS_M[DEPTH_FINE_STEPS_M.length - 1]} m or less. ` +
  "On that lake, the colours mean these depths:";

/** (T1296) What the shallow lakes' strip says aloud: the line, then each step. */
export function depthFineKeyAloud(): string {
  return `${DEPTH_FINE_NOTE} ${depthBandKey(DEPTH_FINE_STEPS_M).map((e) => e.said).join("; ")}.`;
}

/** (T1289, owner 2026-11-29: "a hatched fill in the uncharted part") the key's entry for a charted lake's water the chart
 *  does not cover: the hatch with its dotted shore */
export const DEPTH_UNCHARTED = "Not charted";

/** (T1294, owner 2026-11-30: "A only") the key's entry for a chart larger than its Atlas lake (Og Lake): its bands run past the dotted
 *  Atlas shore. One line; the chart itself is drawn as it is. */
export const DEPTH_PAST_SHORE = "Chart reaches past the Atlas shore";

/** (T1289) What the whole depth-colour strip says aloud. */
export function depthBandKeyAloud(): string {
  return `Depth colours, pale to dark: ${depthBandKey().map((e) => e.said).join("; ")}. Hatched: ${DEPTH_UNCHARTED.toLowerCase()}`;
}

/** The Closed row: "Closed" for today, "Closed Oct 10" for another day. */
export function closedKey(day: Date | null): string {
  return day ? `Closed ${dayLabel(day)}` : "Closed";
}

/** The water-colouring key's rows in few words (the lake measures; the regulations key is the status rows). */
export function waterKeyWords(drawn: WaterColour): readonly string[] {
  if (drawn === "stocked") return [...(Object.keys(MAP_KEY.stocked) as StockRecency[]).map((k) => MAP_KEY.stocked[k]), MAP_KEY.stockedNone];
  return [];
}

/** (T1288) The Info map's Depth key in few words: lines drawn, a chart with no lines only where the release has one, none. */
export function depthKeyWords(sheets: number): readonly string[] {
  return [MAP_KEY.depth.digitised, ...(sheets > 0 ? [MAP_KEY.depth.sheet] : []), MAP_KEY.depth.none];
}

/**
 * (T377) A TAPPABLE KEY: a tap on a regulations class shows that class alone on the map, a second tap (or a tap on the one
 * shown) shows them all again. What a reader of the screen hears for an entry, whole.
 */
export const KEY_ISOLATE_WORDS = {
  /** the entry's name, then what a tap does from here (`alone`: this class is the one shown) */
  entry: (label: string, alone: boolean) =>
    alone ? `${label}, shown alone on the map. Tap to show every class.` : `${label}. Tap to show only this on the map.`,
} as const;

/**
 * (T377) THE DAY WITH ONE CLASS ALONE: every other class's labels move to `none`, which the map paints its neutral
 * "not asked" grey (the profile modes' `missing`), and which the gear marks and the no-access dots never ride. `only`
 * null (or a class the day does not hold) returns the day unchanged. For the status day and the salmon day alike.
 */
export function isolateDay<K extends string>(day: Readonly<Record<K | "none", readonly string[]>>, only: NoInfer<K> | null):
    Readonly<Record<K | "none", readonly string[]>> {
  if (only === null || !(only in day) || only === "none") return day;
  const out = {} as Record<K | "none", readonly string[]>;
  const none: string[] = [...day.none];
  for (const k of Object.keys(day) as (K | "none")[]) {
    if (k === "none") continue;
    if (k === only) out[k] = day[k];
    else { out[k] = []; none.push(...day[k]); }
  }
  out.none = none;
  return out;
}
