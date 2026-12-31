/**
 * (T2125, ui-water-5v2, owner 2026-12-29, "Two numbers") THE LAKES WITH A SCANNED DEPTH CHART on the Facts map's Depth segment (`MapProps.charts`): close up
 * a white mark is a chart alone, a blue one depth lines and a chart, with the lake's name; before `CHARTS_NEAR_Z` several lakes are one mark with two
 * numbers, blue over white. A tap on a mark opens its lake, on the numbers it zooms in to where they part.
 *
 * Platform-free (both maps read it), as `stocked-marks.ts`, whose drawing it uses.
 */
import { CHARTS_NEAR_Z, LAKE_RINGS } from "@app/core";
import { colour } from "./chrome";
import type { ChartMapMark } from "./map-props";
import { rgb } from "./raster";
import { BADGE, CLEAR, GROUP_ROW, GROUP_TEXT, GROUP_TEXT_X, GROUP_WIDTHS, SHADOW, dotShape, groupDigits, groupSize, inkOver, markNameLayer, paint, shape, toEdge, type GroupedImage, type Rgb } from "./stocked-marks";

export const CHART_SOURCE = "t2125-charts";
export const CHART_NAME = "t2125-chart-name";
export const CHART_DOT = "t2125-chart-dot";
export const CHART_BADGE = "t2125-chart-badge";
export const CHART_GROUP = "t2125-chart-group";
/** the layers whose marks a tap finds */
export const CHART_LAYER_IDS: readonly string[] = [CHART_GROUP, CHART_BADGE, CHART_DOT, CHART_NAME];
/** `lines`: how many of a group's lakes have depth lines */
export const CHART_CLUSTER = { cluster: true, clusterRadius: 46, clusterMaxZoom: CHARTS_NEAR_Z - 1, clusterProperties: { lines: ["+", ["get", "l"]] } };

const EDGE = 1.5;
const name = (theme: string, what: string) => `t2125-chart-${theme}-${what}`;

export function chartData(marks: readonly ChartMapMark[] | null | undefined, theme: string): { type: "FeatureCollection"; features: unknown[] } {
  return { type: "FeatureCollection", features: (marks ?? []).map((m) => {
    const kind = m.lines ? "lines" : "only";
    return { type: "Feature", geometry: { type: "Point", coordinates: [m.lon, m.lat] },
             properties: { sid: m.sid, lon: m.lon, lat: m.lat, l: m.lines ? 1 : 0, badge: name(theme, kind), dot: name(theme, `dot-${kind}`), ...(m.name ? { name: m.name } : {}) } };
  }) };
}

export const chartLayers = (theme: string) => {
  const ink = colour(theme, "color.ui.ink"), onBlue = `rgb(${paints(theme).onBlue.join(",")})`;
  const n = ["get", "point_count"], l = ["get", "lines"], white = ["-", n, l], one = ["!", ["has", "point_count"]];
  const both = ["all", [">=", l, 1], [">=", white, 1]], blue = [">=", l, 1], text = (e: unknown) => ["to-string", e];
  return [
    markNameLayer(theme, CHART_NAME, CHART_SOURCE, CHARTS_NEAR_Z, ["-", 0, ["get", "l"]]),
    { id: CHART_DOT, type: "symbol" as const, source: CHART_SOURCE, filter: one,
      layout: { "icon-image": ["get", "dot"], "icon-allow-overlap": true, "icon-ignore-placement": true, "symbol-sort-key": ["get", "l"] } },
    { id: CHART_BADGE, type: "symbol" as const, source: CHART_SOURCE, filter: one,
      layout: { "icon-image": ["get", "badge"], "icon-padding": 3, "symbol-sort-key": ["-", 0, ["get", "l"]] } },
    { id: CHART_GROUP, type: "symbol" as const, source: CHART_SOURCE, filter: ["has", "point_count"],
      layout: { "icon-image": ["concat", ["case", both, name(theme, "both-"), blue, name(theme, "all-lines-"), name(theme, "all-only-")], groupDigits(l, white)],
                "text-field": ["case", both, ["format", ["concat", text(l), "\n"], { "text-color": onBlue }, text(white), { "text-color": ink }],
                               blue, ["format", text(l), { "text-color": onBlue }], ["format", text(white), { "text-color": ink }]],
                "text-line-height": GROUP_ROW / GROUP_TEXT, "text-offset": [GROUP_TEXT_X, 0], "text-font": ["Noto Sans Medium"], "text-size": groupSize(n),
                "icon-allow-overlap": true, "text-allow-overlap": true },
      paint: { "text-color": ink } },
  ];
};

type Pt = readonly [number, number];
const arc = (cx: number, cy: number, r: number, from: number, to: number): Pt[] =>
  Array.from({ length: 7 }, (_, i) => { const a = (from + ((to - from) * i) / 6) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
/** the chart's sign: the lake page's Depth charts icon (lucide `scroll-text`), its lines on a 24 grid */
const SCROLL: readonly (readonly Pt[])[] = [[[15, 12], [10, 12]], [[15, 8], [10, 8]], [[19, 17], [19, 5], ...arc(17, 5, 2, 0, -90), [4, 3]],
  [[8, 21], [20, 21], ...arc(20, 19, 2, 90, 0), [22, 18], ...arc(21, 18, 1, 0, -90), [11, 17], ...arc(11, 18, 1, -90, -180), [10, 19], ...arc(8, 19, 2, 0, 180), [6, 5], ...arc(4, 5, 2, 0, -180), [2, 7],
   ...arc(3, 7, 1, 180, 90), [6, 8]]];
/** the signs' grid with room for a line's width around it, in cells of one step */
const PAD = 3, CELLS = 24 + 2 * PAD;
/** Is a point on one of the lines, `half` wide to each side? Asked for some 100,000 points: only the pieces near its cell are measured. */
function on(lines: readonly (readonly Pt[])[], half: number): (x: number, y: number) => boolean {
  const near: (readonly [ax: number, ay: number, dx: number, dy: number, sq: number])[][] = Array.from({ length: CELLS * CELLS }, () => []);
  const cell = (v: number) => Math.max(0, Math.min(CELLS - 1, Math.floor(v) + PAD));
  for (const l of lines) for (let i = 1; i < l.length; i++) {
    const [ax, ay] = l[i - 1]!, [bx, by] = l[i]!, dx = bx - ax, dy = by - ay, piece = [ax, ay, dx, dy, dx ** 2 + dy ** 2] as const;
    for (let r = cell(Math.min(ay, by) - half); r <= cell(Math.max(ay, by) + half); r++)
      for (let c = cell(Math.min(ax, bx) - half); c <= cell(Math.max(ax, bx) + half); c++) near[r * CELLS + c]!.push(piece);
  }
  return (x, y) => {
    for (const [ax, ay, dx, dy, sq] of near[cell(y) * CELLS + cell(x)]!) {
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / sq));
      if (Math.hypot(x - ax - t * dx, y - ay - t * dy) < half) return true;
    }
    return false;
  };
}
type Kind = "lines" | "only";
const signOf = (k: Kind) => (k === "lines" ? on(LAKE_RINGS, 1.1) : on(SCROLL, 1.25));

const paints = (theme: string): { readonly ink: Rgb; readonly card: Rgb; readonly blue: Rgb; readonly onBlue: Rgb } => {
  const at = (t: string) => rgb(colour(theme, t), [0, 0, 0]), ink = at("color.ui.ink"), card = at("color.ui.card"), blue = at("color.survey.digitised");
  return { ink, card, blue, onBlue: inkOver(blue, ink, card) };
};

/** the paints, and which a sign and the ground under it wear */
const INK = 0, CARD = 1, BLUE = 2, ON_BLUE = 3;
const GROUND = { lines: BLUE, only: CARD } as const, SIGNED = { lines: ON_BLUE, only: INK } as const;
/** a lake's mark */
const markShape = (k: Kind) => shape(`chart-${k}`, BADGE, () => {
  const face = BADGE - SHADOW, sign = signOf(k);
  return (x, y) => {
    if (x > face || y > face) return x > SHADOW && y > SHADOW ? INK : CLEAR;
    if (toEdge(x, y, face) < EDGE) return INK;
    return sign((x - 3.6) / 0.7, (y - 3.6) / 0.7) ? SIGNED[k] : GROUND[k];
  };
});
/** the groups' badge of one or two rows, in the stocked groups' frame: a thin line of card, then ink */
function rowsShape(ks: readonly Kind[], w: number) {
  const tall = GROUP_ROW * ks.length + 1;
  return shape(`chart-rows-${ks.join("-")}-${w}`, w, () => {
    const signs = ks.map(signOf);
    return (x, y) => {
      const edge = toEdge(x, y, w, tall);
      if (edge < 1) return CARD;
      if (edge < 2.2) return INK;
      const i = Math.min(ks.length - 1, Math.floor((y - 0.5) / GROUP_ROW)), k = ks[i]!, down = y - 0.5 - i * GROUP_ROW;
      if (i > 0 && down < 1.2) return INK;
      return signs[i]!((x - 4) / 0.48, (down - 3.24) / 0.48) ? SIGNED[k] : GROUND[k];
    };
  }, tall);
}
/** Every image the marks wear in one theme: a lake's mark and its small square, and the groups' badges of one or two rows. */
export function chartImages(theme: string): readonly GroupedImage[] {
  const { ink, card, blue, onBlue } = paints(theme), all = [ink, card, blue, onBlue];
  const one = (k: Kind) => [{ id: name(theme, k), ...paint(markShape(k), all) }, { id: name(theme, `dot-${k}`), ...paint(dotShape(), [ink, all[GROUND[k]]!]) }];
  const rows = (id: string, ks: readonly Kind[]) => GROUP_WIDTHS.map((w, i) => ({ id: name(theme, `${id}-${i + 1}`), boxed: true, ...paint(rowsShape(ks, w), all) }));
  return [...one("lines"), ...one("only"), ...rows("both", ["lines", "only"]), ...rows("all-lines", ["lines"]), ...rows("all-only", ["only"])];
}
