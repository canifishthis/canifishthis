/**
 * LAKE FACTS: the release file `lake-facts` (format `lakes/2`, `pipeline/deliver/lake_facts.py`; T1269: never the old name
 * `lakes`, which apps up to 0.9.0 read and light their Depth colouring from with no depth credit) — per lake SECTION, whether
 * it was surveyed (a sheet, or a digitised chart) and the day it was last stocked. They are the values the map's Depth
 * and Stocked lake modes colour by, through the one colouring engine (owner 2026-10-21): nothing about a lake's survey
 * or stocking is in the tiles, so a new release alone recolours them.
 *
 * Layout (little-endian, varints LEB128): b"BCLK", u8 2, 8 bytes of the section_handles digest, asof + 1, count, then
 * per section (sid ascending) the sid delta, u8 survey (0 none, 1 sheet, 2 digitised), last stocked day + 1 (0 never), then
 * (T1297) the chart's own words: the deepest charted LINE in cm (0 none), the survey year (0 unknown), u8 units the chart's
 * lines are numbered in (0 none, 1 metres, 2 feet).
 * Days count from 1900-01-01 (stocking records reach back past 1901). A section the file does not list has neither.
 *
 * (T1269) FED FOR SURVEYS: a release marks `digitised` every lake whose depth lines its tiles draw; no stocking yet (T200).
 * The layers menu greys Stocked and Depth until a release carries values for each (`surveyed` / `stocked` below).
 */
import { hex2 } from "./format";
import { grouped } from "./grouped";
import { DEFAULT_DEPTH_UNIT, depthText, type DepthUnit } from "./depthUnits";

/** The style's `survey_state` enum, as the file codes it (1, 2). */
export type SurveyState = "sheet" | "digitised";
const SURVEY: readonly (SurveyState | null)[] = [null, "sheet", "digitised"];

/**
 * How long ago a lake was last stocked, as the style's `stock_recency` enum bands it (the Layers sheet's `STOCK_BANDS`
 * say the same in words): at most `days` days ago.
 */
export const STOCK_RECENCY = [
  { band: "season", days: 120 },
  { band: "year", days: 365 },
  { band: "recent", days: 1095 },
  { band: "decade", days: 3650 },
  { band: "old", days: Infinity },
] as const;
export type StockRecency = typeof STOCK_RECENCY[number]["band"];

/**
 * (T1297) What a lake's depth chart says of itself, as the release file carries it. `deepestM` is the deepest charted LINE (a
 * contour the chart draws), never a sounded maximum; `year` and `units` are null when the chart does not say. A lake whose chart
 * says none of these has no entry at all (absence is the claim).
 */
export interface LakeChart {
  readonly deepestM: number | null;
  readonly year: number | null;
  readonly units: "metres" | "feet" | null;
}
const CHART_UNITS: readonly ("metres" | "feet" | null)[] = [null, "metres", "feet"];

export interface LakeFacts {
  /** The section_handles digest the file was built against. */
  readonly handles: string;
  /** The feed's as-of day (days since 1900-01-01), or null when the file names none. */
  readonly asof: number | null;
  /** How many sections the file lists. */
  readonly sections: number;
  /** How many sections carry a survey (sheet or digitised): 0 means the Depth mode has nothing to colour. */
  readonly surveyed: number;
  /** (T1269) How many of those are `sheet` (an accepted chart, no lines drawn): the Depth key shows its "Chart only" row only when > 0. */
  readonly sheets: number;
  /** How many sections carry a last stocked day: 0 means the Stocked mode has nothing to colour. */
  readonly stocked: number;
  survey(sid: number): SurveyState | null;
  /** (T1297) The lake's chart facts, or null when the file carries none for the section. */
  chart(sid: number): LakeChart | null;
  /** The last day the section's lake was stocked (days since 1900-01-01), or null: never, or not known. */
  stockedDay(sid: number): number | null;
}

export class LakeFactsError extends Error {}

const EPOCH_UTC = Date.UTC(1900, 0, 1);

/** A CALENDAR date's day number (days since 1900-01-01), read in the date's own local calendar. */
export function dayNumber(d: Date): number {
  return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH_UTC) / 86_400_000);
}

/** The band a last-stocked day falls in on `today`; null when it was never stocked. A day after today is this season. */
export function stockRecency(stocked: number | null, today: number): StockRecency | null {
  if (stocked === null) return null;
  const ago = Math.max(0, today - stocked);
  return STOCK_RECENCY.find((b) => ago <= b.days)!.band;
}

export function decodeLakeFacts(b: Uint8Array, handles: string): LakeFacts {
  if (b.length < 13 || b[0] !== 0x42 || b[1] !== 0x43 || b[2] !== 0x4c || b[3] !== 0x4b || b[4] !== 2)
    throw new LakeFactsError("lake facts: not a lakes/2 file");
  let digest = "";
  for (let i = 5; i < 13; i++) digest += hex2(b[i]!);
  if (digest !== handles) throw new LakeFactsError(`lake facts: built for handles ${digest}, not ${handles}`);
  let i = 13;
  const varint = (): number => {
    let n = 0, mul = 1;
    for (;;) {
      if (i >= b.length) throw new LakeFactsError("lake facts: truncated");
      const x = b[i++]!;
      n += (x & 0x7f) * mul;
      if (!(x & 0x80)) return n;
      mul *= 128;
    }
  };
  const asof = varint();
  const n = varint();
  const survey = new Map<number, SurveyState>();
  const stocked = new Map<number, number>();
  const charts = new Map<number, LakeChart>();
  let sid = 0;
  for (let k = 0; k < n; k++) {
    sid += varint();
    if (i >= b.length) throw new LakeFactsError("lake facts: truncated");
    const s = SURVEY[b[i++]!];
    if (s === undefined) throw new LakeFactsError(`lake facts: survey code ${b[i - 1]} at section ${sid}`);
    if (s) survey.set(sid, s);
    const d = varint();
    if (d) stocked.set(sid, d - 1);
    const cm = varint();
    const year = varint();
    if (i >= b.length) throw new LakeFactsError("lake facts: truncated");
    const units = CHART_UNITS[b[i++]!];
    if (units === undefined) throw new LakeFactsError(`lake facts: chart units code ${b[i - 1]} at section ${sid}`);
    if (cm || year || units) charts.set(sid, { deepestM: cm ? cm / 100 : null, year: year || null, units });
  }
  if (i !== b.length) throw new LakeFactsError(`lake facts: ${b.length - i} trailing bytes`);
  return {
    handles: digest, asof: asof ? asof - 1 : null, sections: n, surveyed: survey.size,
    sheets: [...survey.values()].filter((v) => v === "sheet").length, stocked: stocked.size,
    survey: (s) => survey.get(s) ?? null,
    chart: (s) => charts.get(s) ?? null,
    stockedDay: (s) => stocked.get(s) ?? null,
  };
}

/**
 * (T1189 lane ii, PROPOSAL for the owner's look) THE LAKE'S INFO VIEW, DEPTH BLOCK: what the release's `lake-facts` says of ONE lake and
 * nothing it does not. The file carries a survey state per lake section and no more (no deepest contour, no units, no survey year), so the
 * block says only that the lake's depth lines are drawn ("digitised"), or that a chart exists and no lines are (`sheet`; none today).
 * A lake the file does not list, a release with no file, and any water that is not a lake show NO block: absence is the claim, never
 * "unknown". The two states a block can have besides a fact are said: the file being read, and the file there and unreadable.
 */
export const LAKE_DEPTH_WORDS = {
  title: "Depth",
  digitised: "Depth lines drawn",
  sheet: "This lake has a depth chart. The map does not show the chart's lines.",
  loading: "Checking this lake's depth data…",
  failed: "The app cannot show lake depths. The app could not read the depth file. This is an error in the app. The depths are not missing.",
} as const;

export type LakeDepthBlock =
  | { readonly state: "fact"; readonly title: string; readonly line: string }
  | { readonly state: "loading" | "failed"; readonly title: string; readonly line: string };

/**
 * The block a lake's Info view draws, or null for none. `file` is the lake file's state (`LakeFile`, @app/ui): only a LAKE can have a
 * block, and `waterKind` null (the water is not known yet) draws none; "unpaired" and a release with no file draw none.
 */
export function lakeDepthBlock(i: { waterKind: string | null; sections: readonly number[]; file: string; facts: LakeFacts | null }):
    LakeDepthBlock | null {
  if (i.waterKind !== "lake") return null;
  const title = LAKE_DEPTH_WORDS.title;
  if (i.file === "loading" || i.file === "idle") return { state: "loading", title, line: LAKE_DEPTH_WORDS.loading };
  if (i.file === "failed") return { state: "failed", title, line: LAKE_DEPTH_WORDS.failed };
  if (i.file !== "ready" || !i.facts) return null;
  const states = i.sections.map((s) => i.facts!.survey(s));
  const line = states.includes("digitised") ? LAKE_DEPTH_WORDS.digitised : states.includes("sheet") ? LAKE_DEPTH_WORDS.sheet : null;
  return line === null ? null : { state: "fact", title, line };
}

/**
 * (T1297, owner 2026-11-29) THE LAKE'S INFO TAB, DEPTH FACTS: what the release's `lake-facts` says of ONE lake's chart, as labelled
 * rows. Depth is the deepest charted LINE (a contour the chart draws), never a sounded maximum, and shows in the reader's one unit, metres or feet (T1397; it was both). A value the file does not carry makes no row: absence is the claim.
 */
export const LAKE_INFO_WORDS = {
  deepest: "Deepest chart line",
  /** the key strip's cell label (the cell is narrow) */
  deepestShort: "Deepest line",
  year: "Chart dated",
  units: "Chart depths are in",
  metres: "Metres",
  feet: "Feet",
  /** under the depth rows: what "charted" means, so the number is not read as a sounded maximum */
  /** the Info tab's sections and its actions (T1297) */
  depthTitle: "Depth chart",
  showOnMap: "Show on map",
  showOnMapHint: "Opens the Facts map on this lake, with the depth chart shown",
  map: "Depth chart map of this lake",
  note: "The depth lines on the map come from a survey chart of the lake. The deepest line drawn is not always the deepest spot.",
} as const;

/** A lake's size in hectares and acres: "1,234 ha · 3,049 acres". (T1686) A size with a decimal keeps it: "1.4 ha · 3.5 acres"; the
 *  smallest say "under 0.1 ha". (A whole number, from data built before that, was rounded, so its acres are whole too.) */
export function areaWords(ha: number): string {
  if (ha < 0.1) return "under 0.1 ha · under 0.25 acres";
  if (!Number.isInteger(ha) && ha < 10) return `${ha.toFixed(1)} ha · ${(ha * 2.47105).toFixed(1)} acres`;
  return `${grouped(Math.round(ha))} ha · ${grouped(Math.round(ha * 2.47105))} acres`;
}

export interface LakeChartFacts {
  /** the lake's depth lines are drawn (a `digitised` survey on one of its sections): the Info tab's map and Depth section exist */
  readonly charted: boolean;
  readonly deepest: string | null;
  readonly year: string | null;
  readonly units: string | null;
}

/** (T2104) Whether the map draws depth colours on a lake (`digitised`), and its deepest depth line in metres (null: the file has none). */
export function lakeDepths(facts: LakeFacts | null, sections: readonly number[]): { readonly drawn: boolean; readonly deepestM: number | null } {
  if (!facts?.surveyed || !sections.some((s) => facts.survey(s) === "digitised")) return { drawn: false, deepestM: null };
  return { drawn: true, deepestM: Math.max(...sections.map((s) => facts.chart(s)?.deepestM ?? 0)) || null };
}

/** The chart facts of a lake, from the file's rows for its sections (the deepest section's chart speaks); null: no file / not a lake. */
export function lakeChartFacts(i: { waterKind: string | null; sections: readonly number[]; facts: LakeFacts | null;
                                    /** (T1397) the reader's depth unit; metres when absent */ unit?: DepthUnit }): LakeChartFacts | null {
  if (i.waterKind !== "lake" || !i.facts) return null;
  const f = i.facts;
  const charted = i.sections.some((s) => f.survey(s) === "digitised");
  if (!charted) return null;
  const charts = i.sections.map((s) => f.chart(s)).filter((c): c is LakeChart => c !== null);
  const top = charts.reduce<LakeChart | null>((a, c) => (a === null || (c.deepestM ?? 0) > (a.deepestM ?? 0) ? c : a), null);
  return {
    charted,
    deepest: top?.deepestM ? depthText(top.deepestM, i.unit ?? DEFAULT_DEPTH_UNIT) : null,
    year: top?.year ? String(top.year) : null,
    units: top?.units ? LAKE_INFO_WORDS[top.units] : null,
  };
}
