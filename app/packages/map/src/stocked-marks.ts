/**
 * (T200) THE STOCKED LAKES' BADGES ON THE FACTS MAP (`MapProps.stocked`): the square a lake wears on its Facts tab, on the lake. Zoomed out
 * the map says how many lakes (owner 2026-12-25, "C: Numbers far out"): a badge with a number is a group, and a tap on it zooms in to where it
 * parts. (T2125, owner 2026-12-29, "Small and big") From `STOCKED_NEAR_Z` the lakes in those numbers have the big mark and their name, or are a number still where
 * two marks would lie on each other; every other lake is a small quiet square. From `STOCKED_ALL_Z` those have their badges too, where there is room, over squares.
 * A lake that is only most likely the right one says "?" in its corner: that badge always shows, for a small square cannot say it.
 *
 * Platform-free (both maps read it): the source's data, the layer specs, the images as RGBA, what a tap hit.
 */
import { FISH_AT, FISH_PATH, FISH_SIZES, STOCK_RECENCY, STOCKED_ALL_Z, STOCKED_NEAR_Z, type FishSize, type StockRecency } from "@app/core";
import { colour } from "./chrome";
import type { MarkImage } from "./here-mark";
import { clusterTap } from "./info-marks";
import type { StockedMapMark } from "./map-props";
import { rgb } from "./raster";

export const STOCKED_SOURCE = "t200-stocked";
export const STOCKED_DOT = "t200-stocked-dot";
export const STOCKED_BADGE = "t200-stocked-badge";
export const STOCKED_GROUP_SOURCE = "t200-stocked-groups";
export const STOCKED_GROUP = "t200-stocked-group";
export const STOCKED_LIKELY = "t200-stocked-likely";
export const STOCKED_GROUP_NEAR = "t2125-stocked-group-near";
export const STOCKED_BIG = "t2125-stocked-big";
export const STOCKED_NAME = "t2125-stocked-name";
export const STOCKED_QUIET = "t2125-stocked-quiet";
export const STOCKED_QUIET_LIKELY = "t2125-stocked-quiet-likely";
/** the layers whose marks a tap finds */
export const STOCKED_LAYER_IDS: readonly string[] = [STOCKED_GROUP, STOCKED_GROUP_NEAR, STOCKED_BIG, STOCKED_NAME, STOCKED_QUIET, STOCKED_QUIET_LIKELY, STOCKED_LIKELY, STOCKED_BADGE, STOCKED_DOT];
/** The counted lakes' source: two whose marks would lie on each other stay one number to this zoom, so the marks always add up to the number tapped. */
export const STOCKED_CLUSTER = { cluster: true, clusterRadius: 46, clusterMaxZoom: 13 };
/**
 * (T1910, owner 2026-12-31: "I would rather keep them small", "The numbers matchinh will make them very small tho...") THE BOX ROUND A NUMBER, both maps' groups: the
 * number at its full size, and the box as big as its digits need and no bigger. A picture per count of digits (four and more: the last, in the smaller type).
 */
export const GROUP_ROW = 18, GROUP_WIDTHS: readonly number[] = [28, 35, 43, 47];
export const GROUP_TEXT = 13;
/** the number's middle, in ems right of the box's: the sign has the first 15 px of every box, the edge the last 3 */
export const GROUP_TEXT_X = 6 / GROUP_TEXT;
/** the longest of these numbers, in digits, as the pictures' names end */
export const groupDigits = (...ns: unknown[]) => ["to-string", ["min", GROUP_WIDTHS.length, ["max", ...ns.map((n) => ["length", ["to-string", n]])]]];
export const groupSize = (n: unknown) => ["step", ["length", ["to-string", n]], GROUP_TEXT, GROUP_WIDTHS.length, 11.5];
const RATIO = 3, DOT = 10, EDGE = 1.5;
/** a mark's frame, its hard shadow (`SHADOW`) in it */
export const BADGE = 26, SHADOW = 2;

const badgeName = (theme: string, b: StockRecency, z: FishSize, likely: boolean) => `t200-stk-${theme}-${b}-${z}${likely ? "-likely" : ""}`;
const groupName = (theme: string) => `t200-stk-${theme}-group-`;
const dotName = (theme: string, b: StockRecency) => `t200-stk-${theme}-dot-${b}`;
const quietName = (theme: string, b: StockRecency | "likely") => `t2125-stk-${theme}-quiet-${b}`;

type Fc = { type: "FeatureCollection"; features: unknown[] };
const NONE: Fc = { type: "FeatureCollection", features: [] };

/** The other lakes' source: those in no number. `order`: the newest stocking takes the room first. */
export function stockedData(marks: readonly StockedMapMark[] | null | undefined, theme: string): Fc {
  const others = marks?.filter((m) => !m.counted) ?? [];
  if (!others.length) return NONE;
  return { type: "FeatureCollection", features: others.map((m, order) => ({
    type: "Feature", geometry: { type: "Point", coordinates: [m.lon, m.lat] },
    properties: { sid: m.sid, lon: m.lon, lat: m.lat, order, likely: m.likely, quiet: quietName(theme, m.likely ? "likely" : m.band), dot: dotName(theme, m.band), badge: badgeName(theme, m.band, m.size, m.likely) } })) };
}

/** The groups' source: a point per lake in the numbers (`StockedLake.counted`). */
export function stockedGroupData(marks: readonly StockedMapMark[] | null | undefined, theme: string): Fc {
  const counted = marks?.filter((m) => m.counted) ?? [];
  return counted.length ? { type: "FeatureCollection", features: counted.map((m) => ({
    type: "Feature", geometry: { type: "Point", coordinates: [m.lon, m.lat] }, properties: { sid: m.sid, lon: m.lon, lat: m.lat, badge: badgeName(theme, m.bigBand ?? m.band, "big", false), ...(m.name ? { name: m.name } : {}) } })) } : NONE;
}

const GROUPED = ["has", "point_count"], ALONE = ["!", GROUPED];
/** (T2125) a mark's lake name, as the map's own lake names, where it has room */
export const markNameLayer = (theme: string, id: string, source: string, minzoom: number, order?: unknown) => ({
  id, type: "symbol" as const, source, minzoom, filter: ["all", ALONE, ["has", "name"]],
  layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Italic"], "text-size": ["interpolate", ["linear"], ["zoom"], 8, 13, 12, 15], "text-variable-anchor": ["top", "bottom", "left", "right"],
            "text-radial-offset": 1.5, "text-justify": "auto", "text-max-width": 9, "text-line-height": 1.1, "text-padding": 1, ...(order ? { "symbol-sort-key": order } : {}) },
  paint: { "text-color": colour(theme, "color.label.water"), "text-halo-color": colour(theme, "color.outside"), "text-halo-width": 2 },
});
/** The counted lakes' layers: the fish and the number (far out a lake alone says 1); from `STOCKED_NEAR_Z` a lake alone has its big mark and its name. */
export const stockedGroupLayers = (theme: string) => [
  markNameLayer(theme, STOCKED_NAME, STOCKED_GROUP_SOURCE, STOCKED_NEAR_Z),
  { id: STOCKED_BIG, type: "symbol" as const, source: STOCKED_GROUP_SOURCE, minzoom: STOCKED_NEAR_Z, filter: ALONE,
    layout: { "icon-image": ["get", "badge"], "icon-allow-overlap": true } },
  { id: STOCKED_GROUP_NEAR, minzoom: STOCKED_NEAR_Z, filter: GROUPED, ...groupLook(theme) },
  { id: STOCKED_GROUP, maxzoom: STOCKED_NEAR_Z, ...groupLook(theme) },
];
const COUNT = ["coalesce", ["get", "point_count"], 1];
const groupLook = (theme: string) => ({
    type: "symbol" as const, source: STOCKED_GROUP_SOURCE,
    layout: { "icon-image": ["concat", groupName(theme), groupDigits(COUNT)], "icon-allow-overlap": true, "text-allow-overlap": true, "text-field": ["to-string", COUNT],
              "text-font": ["Noto Sans Medium"], "text-size": groupSize(COUNT), "text-offset": [GROUP_TEXT_X, 0] },
    paint: { "text-color": colour(theme, "color.ui.ink") }
});

const LIKELY = ["==", ["get", "likely"], true];
export const stockedLayers = () => [
  { id: STOCKED_QUIET, type: "symbol" as const, source: STOCKED_SOURCE, minzoom: STOCKED_NEAR_Z, maxzoom: STOCKED_ALL_Z, filter: ["!", LIKELY],
    layout: { "icon-image": ["get", "quiet"], "icon-allow-overlap": true, "icon-ignore-placement": true, "symbol-sort-key": ["-", 0, ["get", "order"]] } },
  { id: STOCKED_QUIET_LIKELY, type: "symbol" as const, source: STOCKED_SOURCE, minzoom: STOCKED_NEAR_Z, maxzoom: STOCKED_ALL_Z, filter: LIKELY,
    layout: { "icon-image": ["get", "quiet"], "icon-allow-overlap": true, "symbol-sort-key": ["-", 0, ["get", "order"]] } },
  { id: STOCKED_DOT, type: "symbol" as const, source: STOCKED_SOURCE, minzoom: STOCKED_ALL_Z, filter: ["!", LIKELY],
    layout: { "icon-image": ["get", "dot"], "icon-allow-overlap": true, "icon-ignore-placement": true, "symbol-sort-key": ["-", 0, ["get", "order"]] } },
  { id: STOCKED_BADGE, type: "symbol" as const, source: STOCKED_SOURCE, minzoom: STOCKED_ALL_Z, filter: ["!", LIKELY],
    layout: { "icon-image": ["get", "badge"], "icon-padding": 3, "symbol-sort-key": ["get", "order"] } },
  { id: STOCKED_LIKELY, type: "symbol" as const, source: STOCKED_SOURCE, minzoom: STOCKED_ALL_Z, filter: LIKELY,
    layout: { "icon-image": ["get", "badge"], "icon-allow-overlap": true, "symbol-sort-key": ["-", 0, ["get", "order"]] } },
];

/** What a tap on the marks found: a lake and the point on it, or a group and where it stands. */
export type StockedHit = { readonly sid: number; readonly lat: number; readonly lon: number } | { readonly clusterId: number; readonly lat: number; readonly lon: number };

/** The layers a tap asks, in turn: the marks, then their names. A name stands off its mark, so among the marks it would count from there
 *  and lose to another lake's. */
const isName = (id: string) => id.endsWith("-name");
export const markTaps = (ids: readonly string[]): readonly string[][] => [ids.filter((id) => !isName(id)), ids.filter(isName)];

/** The lake or the group whose mark stands nearest to the tap, of those the map drew in its box; null: none. The map answers the top one
 *  first, and a badge is always over the small squares beside it: a tap on a square would open the badge's lake. */
export function stockedHit(features: readonly { properties?: Record<string, unknown> | null; geometry?: unknown }[], tap: { readonly lat: number; readonly lon: number }): StockedHit | null {
  const east = Math.cos(tap.lat * Math.PI / 180), far = (h: StockedHit) => Math.hypot((h.lon - tap.lon) * east, h.lat - tap.lat);
  let best: StockedHit | null = null;
  for (const f of features) {
    const h = markOf(f);
    if (h && (!best || far(h) < far(best))) best = h;
  }
  return best;
}
function markOf(f: { properties?: Record<string, unknown> | null; geometry?: unknown }): StockedHit | null {
  const group = clusterTap([f], STOCKED_GROUP_SOURCE);
  if (group) return { clusterId: group.clusterId, lat: group.lat, lon: group.lon };
  const { sid, lat, lon } = f.properties ?? {};
  return typeof sid === "number" && typeof lat === "number" && typeof lon === "number" ? { sid, lat, lon } : null;
}

/** Where a tap on a group takes the map: the zoom it parts at, and a step more, so the map never stops just short of it. */
export const stockedGroupZoom = (parts: number): number => parts + 0.1;

type Pt = readonly [number, number];
/** `FISH_PATH` as a polygon: absolute M, L, C and Z are all it uses */
const FISH: readonly Pt[] = (() => {
  const tokens = FISH_PATH.match(/[A-Za-z]|-?\d*\.?\d+/g)!, out: Pt[] = [];
  let i = 0, cmd = "", at: Pt = [0, 0];
  const pt = (): Pt => [Number(tokens[i++]), Number(tokens[i++])];
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i]!)) cmd = tokens[i++]!;
    if (cmd === "Z") continue;
    if (cmd === "M" || cmd === "L") { at = pt(); out.push(at); cmd = "L"; continue; }
    if (cmd !== "C") throw new Error(`the fish's path has a "${cmd}": only M, L, C and Z are read`);
    const [a, b, c, d] = [at, pt(), pt(), pt()];
    for (let k = 1; k <= 8; k++) {
      const t = k / 8, u = 1 - t, mix = (j: 0 | 1) => u * u * u * a[j] + 3 * u * u * t * b[j] + 3 * u * t * t * c[j] + t * t * t * d[j];
      out.push([mix(0), mix(1)]);
    }
    at = d;
  }
  return out;
})();

/** where a row at `y` crosses the fish's outline: a point of the row is in the fish when an odd number of these lie past it */
function fishRow(y: number): readonly number[] {
  const out: number[] = [];
  for (let i = 0, j = FISH.length - 1; i < FISH.length; j = i++) {
    const [xi, yi] = FISH[i]!, [xj, yj] = FISH[j]!;
    if ((yi > y) !== (yj > y)) out.push(((xj - xi) * (y - yi)) / (yj - yi) + xi);
  }
  return out;
}
function odd(row: readonly number[], x: number): boolean {
  let on = false;
  for (const at of row) if (x < at) on = !on;
  return on;
}
/** Is a point in one of these fish ([x, y, scale] each)? A picture asks row by row, so a row's crossings are kept. */
function fishOf(at: readonly (readonly [x: number, y: number, scale: number])[]): (x: number, y: number) => boolean {
  const rows = new Map<number, (readonly number[])[]>();
  return (x, y) => {
    let row = rows.get(y);
    if (!row) rows.set(y, row = at.map(([, fy, s]) => fishRow((y - fy) / s)));
    for (let i = 0; i < at.length; i++) if (odd(row[i]!, (x - at[i]![0]) / at[i]![2])) return true;
    return false;
  };
}

/** samples along one side of a device pixel */
const S = 3;

export type Rgb = readonly [number, number, number];
/** a fill's sign: the theme's ink or its card, whichever stands out more (as the badge of the Facts tab, `inkOn`) */
export function inkOver(fill: Rgb, ink: Rgb, card: Rgb): Rgb {
  const lum = (c: Rgb) => { const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number]; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a: Rgb, b: Rgb) => { const [x, y] = [lum(a), lum(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  return ratio(ink, fill) >= ratio(card, fill) ? ink : card;
}

/** the "?" of a likely lake, on a 7 x 9 grid */
const QUESTION = [".#####.", "##...##", ".....##", "....##.", "...##..", "...##..", ".......", "...##..", "...##.."];
/** its tab: the badge's top right corner */
const TAB_W = 11, TAB_H = 13;

/**
 * (T2154) A picture before its colours: for each device pixel how many of its 3 x 3 samples each paint covers. The app stands still while
 * these are made (the Depth marks once took 4.5 s on a phone), so each is made once, and every colour and theme is painted from it.
 */
interface Shape { readonly width: number; readonly height: number; readonly hits: Uint8Array }
/** a sample no paint covers */
export const CLEAR = -1;
/** the most paints one picture has */
const PAINTS = 4;
const SHAPES = new Map<string, Shape>();
/** The shape kept as `id`: `size` by `high` (a square without it). `make`: run only for a new one, it answers the number of the paint at a point, or `CLEAR` */
export function shape(id: string, size: number, make: () => (x: number, y: number) => number, high = size): Shape {
  const kept = SHAPES.get(id);
  if (kept) return kept;
  const at = make(), width = size * RATIO, height = high * RATIO, hits = new Uint8Array(width * height * PAINTS), wide = width * S;
  const xs = Array.from({ length: wide }, (_, i) => (Math.floor(i / S) + (i % S + 0.5) / S) / RATIO);
  for (let j = 0; j < height; j++) for (let v = 0; v < S; v++) {
    const y = (j + (v + 0.5) / S) / RATIO, row = j * width;
    for (let i = 0; i < wide; i++) { const p = at(xs[i]!, y); if (p !== CLEAR) hits[(row + Math.floor(i / S)) * PAINTS + p]!++; }
  }
  const made = { width, height, hits };
  SHAPES.set(id, made);
  return made;
}
/** A shape in its colours, by paint number: each device pixel the mean of its samples, as clear as those no paint covers. */
export function paint({ width, height, hits }: Shape, colours: readonly Rgb[]): MarkImage {
  const data = new Uint8Array(width * height * 4);
  for (let o = 0; o < data.length; o += 4) {
    let r = 0, g = 0, b = 0, hit = 0;
    for (let p = 0; p < colours.length; p++) {
      const n = hits[o + p]!;
      if (n) { const c = colours[p]!; r += n * c[0]; g += n * c[1]; b += n * c[2]; hit += n; }
    }
    if (hit) { data[o] = r / hit; data[o + 1] = g / hit; data[o + 2] = b / hit; data[o + 3] = (255 * hit) / (S * S); }
  }
  return { width, height, data, pixelRatio: RATIO };
}
/** the least distance to the edge of a box this wide and high */
export const toEdge = (x: number, y: number, w: number, h = w): number => Math.min(x, y, w - x, h - y);
/** The small square, ink (0) round its fill (1): the stocked lakes' and the charts' */
export const dotShape = () => shape("dot", DOT, () => (x, y) => (toEdge(x, y, DOT) < 1.2 ? 0 : 1));

/** the badges' paints */
const INK = 0, FILL = 1, FISH_INK = 2, CARD = 3;
const badgeShape = (size: FishSize, likely: boolean) => shape(`badge-${size}-${likely}`, BADGE, () => {
  const face = BADGE - SHADOW, k = 24 / face, fish = fishOf(FISH_AT[size]);
  return (x, y) => {
    // the hard shadow: the square again, a step down and right
    if (x > face || y > face) return x > SHADOW && y > SHADOW ? INK : CLEAR;
    if (toEdge(x, y, face) < EDGE) return INK;
    const tx = x - (face - TAB_W);
    if (likely && tx > 0 && y < TAB_H) {
      if (tx < 1 || y > TAB_H - 1) return INK;
      return QUESTION[Math.floor(y - EDGE - 1)]?.[Math.floor(tx - 1.75)] === "#" ? INK : CARD;
    }
    return fish(x * k, y * k) ? FISH_INK : FILL;
  };
});
/** the groups' badge: a thin line of card outside its ink edge (it stands out on a photo and on dark woods), the fish at the left */
const groupShape = (w: number) => shape(`group-${w}`, w, () => {
  const fish = fishOf([[3.5, 6.4, 0.5]]);
  return (x, y) => {
    const edge = toEdge(x, y, w, GROUP_ROW + 1);
    return edge < 1 ? 1 : edge < 2.2 || fish(x, y) ? 0 : 1;
  };
}, GROUP_ROW + 1);
/** (T2125) the quiet squares: the lake's colour in a thin line of card, no ink, no shadow; a lake not confirmed says "?" */
const Q = 9, L = 13;
const quietShape = () => shape("quiet", Q, () => (x, y) => (toEdge(x, y, Q) < 1 ? 0 : 1));
const quietLikelyShape = () => shape("quiet-likely", L, () => (x, y) => (toEdge(x, y, L) < 1 || QUESTION[Math.floor(y - 2)]?.[Math.floor(x - 3)] === "#" ? 0 : 1));

/** `boxed`: a box round a number, which must be drawn at its own size on a phone (`native/images.ts` `trueScale`) */
export type GroupedImage = MarkImage & { readonly id: string; readonly boxed?: boolean };
/** Every image the marks wear in one theme: the groups' badges, five small squares, and a badge per colour, fish size and "?". */
export function stockedImages(theme: string): readonly GroupedImage[] {
  const at = (t: string) => rgb(colour(theme, t), [0, 0, 0]);
  const ink = at("color.ui.ink"), card = at("color.ui.card");
  return [...GROUP_WIDTHS.map((w, i) => ({ id: `${groupName(theme)}${i + 1}`, boxed: true, ...paint(groupShape(w), [ink, card]) })),
    ...STOCK_RECENCY.map(({ band }) => ({ id: quietName(theme, band), ...paint(quietShape(), [card, at(`color.stock.${band}`)]) })),
    { id: quietName(theme, "likely"), ...paint(quietLikelyShape(), [ink, card]) },
    ...STOCK_RECENCY.flatMap(({ band }) => {
      const fill = at(`color.stock.${band}`), fish = inkOver(fill, ink, card);
      return [{ id: dotName(theme, band), ...paint(dotShape(), [ink, fill]) },
              ...FISH_SIZES.flatMap((size) => [false, true].map((likely) => ({ id: badgeName(theme, band, size, likely), ...paint(badgeShape(size, likely), [ink, fill, fish, card]) })))];
    })];
}
