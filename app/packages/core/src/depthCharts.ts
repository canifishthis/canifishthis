/**
 * (T1910) THE PROVINCE'S DEPTH CHARTS on a lake's Facts map: scanned survey sheets, each at its place on the map. Read from one
 * index (`charts/index.json`, `depth-charts/1`, made by `pipeline.bathymetry.chart_files`); the pictures are files beside it.
 *
 * WHAT IT NEVER SAYS: a year or a unit the sheet does not print. A chart whose place is not sure is never laid on the map: it is
 * only opened as a file.
 */
import { FEED_FORMATS } from "./feedFormats.generated";

export const DEPTH_CHARTS_FORMAT = FEED_FORMATS.depthCharts;

/** (T2125, ui-water-5v2) before this zoom the Depth map draws how many lakes have a chart, from it every lake's own mark */
export const CHARTS_NEAR_Z = 10;
/** the mark of a lake with depth lines, on the icons' 24 grid: two shores of a kidney of a lake (two round rings would be an eye). The map draws them, the key too */
export const LAKE_RINGS: readonly (readonly (readonly [x: number, y: number])[])[] = [9.4, 4.6].map((r) => Array.from({ length: 41 }, (_, i) => {
  const a = (i / 40) * 2 * Math.PI, at = r * (1 + 0.2 * Math.cos(2 * a - 0.9) + 0.13 * Math.cos(3 * a + 0.5));
  return [12 + at * Math.cos(a), 12.2 + 0.82 * at * Math.sin(a)] as const;
}));

type LonLat = readonly [lon: number, lat: number];
/** the sheet's four corners as it is read: top left, top right, bottom right, bottom left */
export type SheetCorners = readonly [LonLat, LonLat, LonLat, LonLat];
export type ChartUnit = "metres" | "feet";
/** one chart of one lake */
export interface DepthChart {
  readonly sheet: string;
  readonly year: number | null;
  readonly unit: ChartUnit | null;
  /** the book's regions its sheet is saved with; two when its lakes lie in two */
  readonly regions: readonly string[];
  /** null: no sure place, so it is opened as a file and never drawn on the map */
  readonly corners: SheetCorners | null;
}
/** (T1911) every chart file of one region in one file, to save on a phone: how much it holds, and what it must be */
export interface ChartPack {
  readonly lakes: number;
  readonly bytes: number;
  readonly sha256: string;
  /** the sha256 of the table that says where each file stands in it */
  readonly table: string;
}
export interface DepthChartIndex {
  readonly format: typeof DEPTH_CHARTS_FORMAT;
  /** (T1911) by the book's region ("1", "7A") */
  readonly packs: ReadonlyMap<string, ChartPack>;
  /** by the lake's item id ("wbk:329519736"), newest survey first, an unknown year last */
  readonly lakes: ReadonlyMap<string, readonly DepthChart[]>;
}

const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const isCorners = (q: unknown): q is SheetCorners => Array.isArray(q) && q.length === 4
  && q.every((p) => Array.isArray(p) && p.length === 2 && num(p[0]) && num(p[1]) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) < 85);

/** WHY an index is refused, in words (the report); null: it reads. One bad row refuses it: a program wrote it whole. */
export function depthChartsRefusal(x: unknown): string | null {
  const f = x as { format?: unknown; charts?: unknown; regions?: unknown } | null, not = `not a readable ${DEPTH_CHARTS_FORMAT} index`;
  if (!f || typeof f !== "object" || Array.isArray(f)) return `${not} (not an object)`;
  if (f.format !== DEPTH_CHARTS_FORMAT) return `${not} (${typeof f.format === "string" ? `format ${f.format}` : "no format"})`;
  if (!f.charts || typeof f.charts !== "object" || Array.isArray(f.charts)) return `${not} (no charts)`;
  for (const [sheet, raw] of Object.entries(f.charts)) {
    const r = raw as Record<string, unknown> | null;
    if (!/^\d{8}$/.test(sheet) || !r || typeof r !== "object" || !(r.year === null || Number.isInteger(r.year))
        || !(r.unit === null || r.unit === "metres" || r.unit === "feet") 
        || !Array.isArray(r.regions) || !r.regions.length || !r.regions.every((g) => typeof g === "string")
        || !r.lakes || typeof r.lakes !== "object" || !Object.entries(r.lakes).every(([w, q]) => /^\d+$/.test(w) && (q === null || isCorners(q))))
      return `${not} (chart ${sheet})`;
  }
  if (!f.regions || typeof f.regions !== "object" || Array.isArray(f.regions)) return `${not} (no regions)`;
  const sha = (v: unknown) => typeof v === "string" && /^[0-9a-f]{64}$/.test(v);
  for (const [region, raw] of Object.entries(f.regions)) {
    const p = raw as Record<string, unknown> | null;
    // the region is part of a file's name on the phone
    if (!/^[0-9]{1,2}[A-Z]?$/.test(region) || !p || !num(p.lakes) || !num(p.bytes) || p.bytes <= 0 || !sha(p.sha256) || !sha(p.table)) return `${not} (region ${region})`;
  }
  return null;
}

/** The index as the app reads it, or null when it is not one. */
export function parseDepthCharts(x: unknown): DepthChartIndex | null {
  if (depthChartsRefusal(x)) return null;
  const charts = (x as { charts: Record<string, { year: number | null; unit: ChartUnit | null; regions: readonly string[]; lakes: Record<string, SheetCorners | null> }> }).charts;
  const lakes = new Map<string, DepthChart[]>();
  for (const [sheet, r] of Object.entries(charts)) for (const [wbk, corners] of Object.entries(r.lakes)) {
    const item = `wbk:${wbk}`, list = lakes.get(item) ?? [];
    list.push({ sheet, year: r.year, unit: r.unit, regions: r.regions, corners });
    lakes.set(item, list);
  }
  for (const l of lakes.values()) l.sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || (a.sheet < b.sheet ? -1 : 1));
  const packs = new Map(Object.entries((x as { regions: Record<string, ChartPack> }).regions));
  return { format: DEPTH_CHARTS_FORMAT, packs, lakes };
}

/** (T1910, owner 2026-12-25, shown the built screens: "Yes they look good.") */
export const DEPTH_CHART_WORDS = {
  title: "Depth charts",
  none: "Map only",
  noneSub: "no scan",
  /** a chart with no year printed */
  chart: "Chart",
  unit: { metres: "metres", feet: "feet" } as Readonly<Record<ChartUnit, string>>,
  /** two or more charts of one year */
  letter: (i: number) => `(${String.fromCharCode(65 + i)})`,
  open: "Open the chart",
  /** under a chart that is not laid on the map */
  fileOnly: "file only",
  paper: "White paper",
  done: "Done",
  remove: "Remove the chart",
  /** the map of a lake that has a chart but no depth lines of the app's */
  map: "Map of this lake, with its depth charts",
  /** a chart's file or picture did not come */
  failed: "The chart did not load. Check your connection and try again.",
  loading: "Opening the chart",
  /** the same, small, under a chart's picture */
  opening: "opening",
  /** after what a lake map's marks are, for a screen reader */
  mapToo: (map: string) => `${map}. It has depth charts.`,
} as const;

export interface ChartName {
  /** "1974" or "Chart", with a letter when another chart has the same year */
  readonly title: string;
  readonly unit: string | null;
  /** both in one line: "1974, feet" */
  readonly line: string;
}
export function depthChartName(list: readonly DepthChart[], c: DepthChart): ChartName {
  const W = DEPTH_CHART_WORDS, same = list.filter((x) => x.year === c.year);
  const title = [c.year ?? W.chart, same.length > 1 ? W.letter(same.findIndex((x) => x.sheet === c.sheet)) : ""].filter(Boolean).join(" ");
  const unit = c.unit ? W.unit[c.unit] : null;
  return { title, unit, line: unit ? `${title}, ${unit}` : title };
}

/**
 * (T1910) WHICH MAKING of the files an index stands for: charts made again keep their names, so a file is asked for with this (`?v=`), and neither a phone nor a server
 * on the way answers with the older one. From every region's sha256.
 */
export function depthChartsMade(index: DepthChartIndex): string {
  let h = 0x811c9dc5;
  for (const [region, p] of [...index.packs].sort(([a], [b]) => (a < b ? -1 : 1))) for (const c of region + p.sha256) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}

/** The files beside the index, by what they are for. */
export const depthChartFile = {
  /** the whole chart, to read */
  pdf: (sheet: string) => `pdf/${sheet}.pdf`,
  /** the page the map lays down */
  map: (sheet: string) => `map/${sheet}.webp`,
  /** the same small and bold, for a map that shows the whole sheet */
  far: (sheet: string) => `far/${sheet}.webp`,
  /** the menu's picture of a chart: the lake's own part of it */
  thumb: (sheet: string, item: string) => `thumb/${sheet}-${item.replace(/^wbk:/, "")}.webp`,
  /** the lake's own shape */
  lake: (item: string) => `lake/${item.replace(/^wbk:/, "")}.webp`,
  /** (T1911) a region's files one after the other, and the table that says where each stands */
  pack: (region: string) => `region/${region}.pack`,
  table: (region: string) => `region/${region}.json`,
} as const;

/** The box of a sheet on the map, west, south, east, north. */
export function sheetBox(q: SheetCorners): [number, number, number, number] {
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
/** While a chart is on, or picked, the map is held to the province and no more to the lake: a sheet is wider than its lake. */
export const CHART_MAP_LOCK = { box: [-141, 47, -113, 61], minZoom: 5 } as const;

/** How the menu lays its pictures: one row while they all fit, else more rows on a wide map (nothing to scroll), a row to push on a narrow one. */
export function chartTiles(o: { readonly count: number; readonly width: number; readonly tile: number; readonly gap: number; readonly wide: boolean }): "row" | "grid" {
  return o.wide && o.count * (o.tile + o.gap) - o.gap > o.width ? "grid" : "row";
}

/** The Facts map's height: the page's (`page`: null, not measured yet) while the menu is open, so a whole sheet can be read; (T2104) shut, its
 *  own (`rest`) again, a chart on it or not, so the lake's facts are back under it. */
export function chartMapHeight(o: { readonly rest: number; readonly page: number | null; readonly open: boolean }): number {
  return o.open && o.page !== null ? Math.max(o.rest, Math.round(o.page)) : o.rest;
}
/** What stands over the map while a sheet is framed: the name box at its top, and `foot` px of the menu, or of the credits when it is shut (the chart's bar is under the Layers button). */
const NAME_ROOM = 44;
/** Less clear room than this (a phone held sideways) frames nothing a reader can see: the whole map is used, and the menu shut shows it. */
const LEAST_ROOM = 150;
export function chartCover(height: number, foot: number): { top: number; sheet: number } {
  return height - NAME_ROOM - foot < LEAST_ROOM ? { top: 0, sheet: 0 } : { top: NAME_ROOM, sheet: foot / (height - NAME_ROOM) };
}
