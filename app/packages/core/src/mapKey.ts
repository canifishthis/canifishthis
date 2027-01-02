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
import type { StockRecency } from "./lakeFacts";
import { DEPTH_FINE_BELOW_M, DEPTH_FINE_STEPS_M } from "./depthFine.generated";
import { DEFAULT_DEPTH_UNIT, depthUnitMark, feetOf, type DepthUnit } from "./depthUnits";
import type { WaterColour } from "./layers";
import type { ObstacleIconKind } from "./obstacleIcons";
import type { RunState } from "./runTiming";

export const MAP_KEY = {
  // (T1211, owner 2026-11-26: "Its own rules / Region rules only") the same words as the status's own label (`WATER_STATUS`)
  status: { own: "Its own rules", base: "Region rules only", no_access: "No public access" } satisfies Record<Exclude<WaterStatus, "closed">, string>,
  /** (T1211) the key floating over the map: what its chip says aloud, and what a press does. (T1408, owner 2026-12-04 "key with hamburger icon with
   *  different colors") the chip is a three-bar icon in the key's colours and PRINTS NO WORD (the word did not fit one line at 320 px beside a picker whose
   *  cells stay 44 px); it is named aloud "Key" (`chipLabel`) and its open state is `aria-expanded`, said once. `label` names the card. */
  chip: { chipLabel: "Key", label: "Map key", hintOpen: "Shows what the colours and lines mean", hintClose: "Hides the map key",
          /** (T1211) a class shown alone (T377) is said ON the chip, open or closed, so a grey map is never unexplained.
           *  A PREFIX, never a suffix: "Region rules only only", "Closed Oct 10 only" (closed ONLY on Oct 10) misstated the rules */
          showing: (label: string) => `Showing: ${label}`,
          /** what the chip says aloud while one class is shown alone */
          showingAloud: (label: string) => `Map key. Showing ${label} alone on the map`,
          showAll: "Show all", showAllHint: "Shows all the colours on the map again" },
  /** (T1208) the region boundary's entry: the dash-dot grey line with its band, the line between two regulation regions */
  region: "Region boundary",
  gear: { fly: "Fly fishing only", bait: "Bait ban" } satisfies Record<GearMark, string>,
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
  depth: { digitised: "Depth lines", sheet: "Chart only", none: "No depth lines",
           /** (T2125, ui-water-5v2) the map's marks: a lake with both, and far out the numbers */
           both: "Depth lines and chart", far: "The numbers say how many lakes. Tap to zoom in." },
  /** (T1401) the key row for private land, while the Layers sheet's "Private land" switch has it drawn */
  privateLand: "Private land",
  /** (T1822) the land areas the map always draws, in the key's own small group: one word or two for each */
  landTitle: "Land",
  land: { park: "Park", indigenous: "Indigenous land", closed: "No entry or no fishing", permit: "Permission needed" },
  /** (T1825) and further out than the map draws it (`PRIVATE_LAND_Z`) */
  privateLandFar: "Private land: zoom in to see it",
  /** (T2122, the owner's yes to ui-g-tidy 2026-12-28) the obstacles, further out than the map draws any (`OBSTACLE_Z`) */
  obstacleFar: "Fish obstacles: zoom in to see them",
  /** (T1796, the owner's pick A 2026-12-29) a named river place's diamond */
  riverPlace: "River place name",
  /** the fish obstacles' marks, by icon kind */
  obstacle: { falls: "Falls", cascade: "Cascade", canyon: "Canyon", velocity: "Fast water", culvert: "Culvert", dam: "Dam", other: "Other" } satisfies Record<ObstacleIconKind, string>,
  /** (T2125, the owner's yes to look-runs-key 2026-12-29) under the Runs key: what its colours cannot say, far out and close */
  runsMore: { areas: "One river can colour the whole area. Zoom in to see the rivers.",
              stop: "Falls and dams can stop the fish.", stopTap: "Falls and dams can stop the fish. Tap a water to see." },
  /** (T2197, jasij 2027-01-02 "A: pieces of the map") the open key's small headings */
  groups: { waters: "Rivers and lakes", areas: "Areas", gear: "Gear and borders", size: "Fish size", charts: "Lakes with a chart", deep: "How deep" },
  /** (T2197) the Runs map's three colours in the card's bar, in a word or two; the open key says them whole */
  runsBar: { spawn: "Coming in", pass: "Passing", off: "Not now" },
  /** the Runs map's vertical key: the colour a stream wears, top (most to say) to bottom, and what it says */
  runs: {
    title: "Fish runs",
    rows: [
      { state: "spawn", label: "Coming in from the sea now, or counted here" },
      { state: "pass", label: "Passing through" },
      { state: "off", label: "A run here, not coming in now" },
      { state: "none", label: "None recorded" },
    ] as const satisfies readonly { state: RunState | "none"; label: string }[],
    /** (T1861, owner 2026-12-24) under the rows: a run's dates are the days it leaves the sea */
    note: "Far from the sea, fish get here later.",
    describe: "What the colours mean: coming in from the sea now or counted here, passing through, a run here but not coming in now, none recorded",
  },
} as const;

/**
 * (T1289, owner 2026-11-28: "a color spectrum for depth then the fills for each band are on the spectrum showing depth";
 * "finer steps in the shallow non linear scale") THE DEPTH BANDS' 13 FIXED STEPS, finer in the shallows, the shallow edge of
 * each in metres: the style's `depth_band` stops are these (a test holds the
 * two equal), so a colour means the same depth on every chart, metres or feet.
 */
export const DEPTH_BAND_STEPS_M = [0, 2, 5, 10, 15, 20, 30, 45, 60, 90, 120, 150, 200] as const;
/** A step's shallow edge in the one unit, as a number (metres as they are, feet whole). */
const stepIn = (m: number, unit: DepthUnit): number => (unit === "feet" ? feetOf(m) : m);

/** (T1289, T1397) The depth bands' key, one entry per step, shallow to deep, in the reader's ONE unit: what it says (`range`) and what it
 *  says aloud. (T1296) `steps`: the shallow lakes' own steps (`DEPTH_FINE_STEPS_M`) for their key; the 13 fixed steps otherwise. */
export function depthBandKey(steps: readonly number[] = DEPTH_BAND_STEPS_M, unit: DepthUnit = DEFAULT_DEPTH_UNIT):
    readonly { readonly range: string; readonly said: string }[] {
  const mark = depthUnitMark(unit), word = unit === "feet" ? "feet" : "metres";
  return steps.map((m, i) => {
    const lo = stepIn(m, unit);
    const next = steps[i + 1];
    if (next === undefined) return { range: `${lo}+ ${mark}`, said: `deeper than ${lo} ${word}` };
    const hi = stepIn(next, unit);
    return { range: `${lo}–${hi} ${mark}`, said: `${lo} to ${hi} ${word}` };
  });
}

/** (T1289, T1397) The strip's row of numbers: each step's shallow edge in the one unit ("150+" / "492+" last), and the unit's mark. */
export function depthBandTicks(steps: readonly number[] = DEPTH_BAND_STEPS_M, unit: DepthUnit = DEFAULT_DEPTH_UNIT):
    { readonly ticks: readonly string[]; readonly mark: string } {
  const last = steps.length - 1;
  return { ticks: steps.map((v, i) => `${stepIn(v, unit)}${i === last ? "+" : ""}`), mark: depthUnitMark(unit) };
}

/** (T2197) The words under the depth colours' bar in the map's card: its start, its middle and its end, "0 m", "30 m", "200+ m". */
export function depthBarEnds(unit: DepthUnit = DEFAULT_DEPTH_UNIT): readonly string[] {
  const { ticks, mark } = depthBandTicks(undefined, unit);
  return [ticks[0], ticks[(ticks.length - 1) / 2], ticks.at(-1)].map((t) => `${t} ${mark}`);
}

/**
 * (T1296, owner 2026-11-30, from the pictures: "B: whole ramp") THE SHALLOW LAKES' OWN STEPS. A lake whose deepest depth line
 * is under `DEPTH_FINE_BELOW_M` colours its bands every 0.5 m (`DEPTH_FINE_STEPS_M`) on the first seven colours of the ramp: the
 * tiles mark its bands `fine` (decided once, in Python: `pipeline/deliver/tiles/depth_fine.py`, emitted to
 * `depthFine.generated.ts`), and the style's `depth_band_fine` steps on these (a test holds the two equal). On such a lake a colour
 * does not mean the depth it means elsewhere, so while the map DRAWS one (`MapProps.onDepthFine`: the key asks the map, never the
 * lake file) the Info map's key says so and shows those steps.
 */
export { DEPTH_FINE_STEPS_M };

/** (T1296) The line over a shallow lake's own steps in the Info map's key: plain words (an English-second-language reader), whole. */
export function depthFineNote(unit: DepthUnit = DEFAULT_DEPTH_UNIT): string {
  const deepest = DEPTH_FINE_STEPS_M[DEPTH_FINE_STEPS_M.length - 1]!;
  return `A very shallow lake is on this map. Its deepest depth line is ${stepIn(deepest, unit)} ${depthUnitMark(unit)} or less. ` +
    "On that lake, the colours mean these depths:";
}

/** (T1296) What the shallow lakes' strip says aloud: the line, then each step. */
export function depthFineKeyAloud(unit: DepthUnit = DEFAULT_DEPTH_UNIT): string {
  return `${depthFineNote(unit)} ${depthBandKey(DEPTH_FINE_STEPS_M, unit).map((e) => e.said).join("; ")}.`;
}

/** (T1289, owner 2026-11-29: "a hatched fill in the uncharted part") the key's entry for a charted lake's water the chart
 *  does not cover: the hatch with its dotted shore */
export const DEPTH_UNCHARTED = "Not charted";

/**
 * (T2104, owner 2026-12-28 "A: This lake") ONE LAKE'S OWN DEPTH KEY: only the steps the map draws on it, up to the one its deepest depth
 * line (`deepestM`) stands in, on the shallow lakes' own steps where the tiles use them. The last band of a chart wears its deepest
 * line's colour (`depth_bands.colour_m`), so a step that starts at that line is on the map.
 */
export function lakeDepthKey(deepestM: number, unit: DepthUnit = DEFAULT_DEPTH_UNIT):
    { readonly title: string; readonly ticks: readonly string[]; readonly said: string } {
  const all = deepestM < DEPTH_FINE_BELOW_M ? DEPTH_FINE_STEPS_M : DEPTH_BAND_STEPS_M;
  const n = all.filter((m) => m <= deepestM).length;
  return { title: unit === "feet" ? "Depth in feet" : "Depth in metres", ticks: depthBandTicks(all, unit).ticks.slice(0, n),
           said: `Depth colours, pale to dark: ${depthBandKey(all, unit).slice(0, n).map((e) => e.said).join("; ")}` };
}

/** (T1294, owner 2026-11-30: "A only") the key's entry for a chart larger than its Atlas lake (Og Lake): its bands run past the dotted
 *  Atlas shore. One line; the chart itself is drawn as it is. */
export const DEPTH_PAST_SHORE = "Depth chart goes past the dotted shore line";

/** (T1289) What the whole depth-colour strip says aloud. */
export function depthBandKeyAloud(unit: DepthUnit = DEFAULT_DEPTH_UNIT): string {
  return `Depth colours, pale to dark: ${depthBandKey(DEPTH_BAND_STEPS_M, unit).map((e) => e.said).join("; ")}. Hatched: ${DEPTH_UNCHARTED.toLowerCase()}`;
}

/** (T1674) The Runs key on the day its slider is on: `MAP_KEY.runs` today; on any other day "now" is that day, never today. */
export function runsKey(today: boolean): { readonly rows: readonly { readonly state: RunState | "none"; readonly label: string }[]; readonly note: string; readonly describe: string } {
  if (today) return MAP_KEY.runs;
  const said: Partial<Record<RunState | "none", string>> = { spawn: "Coming in from the sea on this day, or counted here", off: "A run here, not coming in on this day" };
  return { rows: MAP_KEY.runs.rows.map((r) => ({ state: r.state, label: said[r.state] ?? r.label })),
           note: MAP_KEY.runs.note,
           describe: "What the colours mean: coming in from the sea on this day or counted here, passing through, a run here but not coming in on this day, none recorded" };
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
    alone ? `${label}, shown alone on the map. Tap to show all the colours.` : `${label}. Tap to show only this on the map.`,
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
