/**
 * (T2195, jasij 2027-01-02 "1. Arrow at the gauge", "A. Labels at the gauges") WHAT STANDS OVER THE RIVERS ON THE CONDITIONS MAP
 * (`MapProps.conditions`): a round arrow at a gauge whose river changes a lot in the days ahead, in the colour of the flow it will reach, with
 * its day close up; a small label with the water's temperature, when Layers asks for it; and a drop on a river whose water is not clear.
 *
 * NEVER BUSY FAR OUT: below `SIGN_NEAR_Z` one arrow a river and no words; a drop keeps more room round it the closer the map is, and a small
 * creek's drop waits until the map draws the creek (`MapDrops.z`). Shape says everything that colour says: the way an arrow points, how full a
 * drop is, the "!" of a warm label.
 *
 * Platform-free (both maps read it): each source's data, the layer specs, the images as RGBA, what a tap hit. Words are text layers, never
 * part of an image, so they are as large and as sharp as the map's own names on every screen.
 */
import { colour } from "./chrome";
import type { MapDrops, MapSigns, MapTemperature } from "./map-props";
import { rgb } from "./raster";
import { CLEAR, inkOver, paint, shape, type GroupedImage, type Rgb } from "./stocked-marks";

export const SIGN_SOURCE = "t2195-signs", SIGN_FAR = "t2195-sign-far", SIGN_NEAR = "t2195-sign-near", SIGN_NAME = "t2195-sign-name";
export const WARMTH_SOURCE = "t2195-warmth", WARMTH = "t2195-warmth-label";
export const DROP_SOURCE = "t2195-drops", DROP = "t2195-drop";
/** the drops go under the rivers' names, which they then make room for, and so under every dot and sign */
export const DROP_BEFORE = "stream__label";

/** from here each gauge has its own arrow and its day; before it one arrow a river */
const SIGN_NEAR_Z = 8;
/** from here the map names the rivers itself */
const SIGN_NAME_UNTIL = 9.5;
/** how close a tap on a far arrow brings the map */
const SIGN_TAP_Z = 10.5;
/** a drop whose river's first zoom nobody gave waits until the map draws every stream (the tiles' `LADDER_BOTTOM`): never a drop with no river under it */
const DROP_Z = 13;

type Fc = { type: "FeatureCollection"; features: unknown[] };
const NONE: Fc = { type: "FeatureCollection", features: [] };
const point = (at: { readonly lon: number; readonly lat: number }, properties: object) =>
  ({ type: "Feature", geometry: { type: "Point", coordinates: [at.lon, at.lat] }, properties });

const signName = (theme: string, band: number, dir: string, far: boolean) => `t2195-${theme}-sign-${band}-${dir}-${far ? "far" : "near"}`;
const warmthName = (theme: string, warm: number, letters: number) => `t2195-${theme}-warmth-${warm}-${letters}`;
const dropName = (theme: string, step: number) => `t2195-${theme}-drop-${step}`;

/** `signs`: the largest change first, which takes the room first. Alone (`only`) a river's one arrow says its name and its day, near or far. */
export function signData(signs: MapSigns | null | undefined, theme: string): Fc {
  const shown = signs?.only ? signs.at.filter((s) => s.first) : signs?.at ?? [];
  if (!shown.length) return NONE;
  return { type: "FeatureCollection", features: shown.map((s, order) => {
    const alone = `${s.river} ${s.day}`;
    return point(s, { station: s.station, order, first: s.first, far: signName(theme, s.band, s.dir, true), near: signName(theme, s.band, s.dir, false),
                      ...(signs!.only ? { farText: alone, text: alone } : { farText: "", text: s.day, ...(s.first ? { name: s.river } : {}) }) });
  }) };
}
export function warmthData(temps: readonly MapTemperature[] | null | undefined, theme: string): Fc {
  // the warmest takes the room first
  return temps?.length ? { type: "FeatureCollection", features: temps.map((t) =>
    point(t, { text: t.text, warm: t.warm, minz: t.minz, order: -t.c, icon: warmthName(theme, t.warm, t.text.length) })) } : NONE;
}
/** the drops: empty is clear or very clear water (jasij 2027-01-02: with no drop it looked like a river whose clarity is not known), half full stained, full dirty */
const CLEAR_WATER = 1, STAINED = 2, DIRTY = 3;
export function dropData(drops: MapDrops | null | undefined, theme: string): Fc {
  if (!drops) return NONE;
  const out: unknown[] = [];
  drops.steps.forEach((step, i) => {
    if (step > DIRTY) return;
    const z = drops.z?.[drops.stretch[i]!] ?? DROP_Z, clear = step < STAINED;
    // the largest river's drop takes the room first, and a clear one only the room that the others leave
    out.push(point({ lon: drops.lon[i]!, lat: drops.lat[i]! }, { z, order: clear ? z + 100 : z, icon: dropName(theme, clear ? CLEAR_WATER : step) }));
  });
  return { type: "FeatureCollection", features: out };
}

const TEXT = 13;
/** the map's words: the ink in a halo of the paper */
const words = (theme: string) => ({ "text-color": colour(theme, "color.ui.ink"), "text-halo-color": colour(theme, "color.outside"), "text-halo-width": 2 });
const BESIDE = { "text-font": ["Noto Sans Medium"], "text-size": TEXT, "text-variable-anchor": ["left", "right"], "text-justify": "auto", "text-max-width": 14, "text-padding": 1,
                 "text-optional": true };
export const signLayers = (theme: string) => [
  { id: SIGN_NAME, type: "symbol" as const, source: SIGN_SOURCE, minzoom: SIGN_NEAR_Z, maxzoom: SIGN_NAME_UNTIL, filter: ["has", "name"],
    layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Medium"], "text-size": TEXT, "text-anchor": "top" as const, "text-offset": [0, 1.1], "text-padding": 0, "symbol-sort-key": ["get", "order"] },
    paint: words(theme) },
  { id: SIGN_NEAR, type: "symbol" as const, source: SIGN_SOURCE, minzoom: SIGN_NEAR_Z,
    layout: { ...BESIDE, "icon-image": ["get", "near"], "icon-padding": 0, "symbol-sort-key": ["get", "order"], "text-field": ["get", "text"], "text-radial-offset": 1.15 },
    paint: words(theme) },
  { id: SIGN_FAR, type: "symbol" as const, source: SIGN_SOURCE, maxzoom: SIGN_NEAR_Z, filter: ["==", ["get", "first"], true],
    layout: { ...BESIDE, "icon-image": ["get", "far"], "icon-padding": 5, "symbol-sort-key": ["get", "order"], "text-field": ["get", "farText"], "text-radial-offset": 1 },
    paint: words(theme) },
];

/** a label's row, and how far its foot stands over the gauge: clear of the dot, and of an arrow */
const ROW = 20, OVER = 14, MARK_ROOM = 15;
const LETTERS = [1, 2, 3, 4], WARM = [0, 1, 2] as const;
const labelWidth = (warm: number, letters: number) => Math.round(13 + 7.4 * letters + (warm ? MARK_ROOM : 0));
export const warmthLayers = (theme: string) => {
  const ink = (warm: number) => hex(warmthColours(theme, warm)[1]);
  const up = -(OVER + ROW / 2) / TEXT;
  return [{ id: WARMTH, type: "symbol" as const, source: WARMTH_SOURCE, minzoom: 6, filter: ["<=", ["get", "minz"], ["zoom"]],
    layout: { "icon-image": ["get", "icon"], "icon-anchor": "bottom" as const, "icon-offset": [0, -OVER], "icon-padding": ["interpolate", ["linear"], ["zoom"], 7, 16, 9, 1],
              "text-field": ["get", "text"], "text-font": ["Noto Sans Medium"], "text-size": TEXT, "text-padding": 0, "text-max-width": 20,
              "text-offset": ["case", ["==", ["get", "warm"], 0], ["literal", [0, up]], ["literal", [MARK_ROOM / 2 / TEXT, up]]], "symbol-sort-key": ["get", "order"] },
    paint: { "text-color": ["match", ["get", "warm"], 1, ink(1), 2, ink(2), ink(0)] } }];
};

export const dropLayers = () => [
  { id: DROP, type: "symbol" as const, source: DROP_SOURCE, filter: ["<=", ["get", "z"], ["zoom"]],
    layout: { "icon-image": ["get", "icon"], "icon-size": ["interpolate", ["linear"], ["zoom"], 5, 0.66, 8, 0.84, 11, 1.05], "icon-padding": ["interpolate", ["linear"], ["zoom"], 5, 12, 8, 20, 11, 34],
              "symbol-sort-key": ["get", "order"] } },
];

const hex = (c: Rgb) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
const at = (theme: string, token: string) => rgb(colour(theme, token), [0, 0, 0]);
/** the label's ground and its words: the card; from 18 °C the map's own warm step; from 20 °C its hot one */
function warmthColours(theme: string, warm: number): readonly [ground: Rgb, words: Rgb] {
  const ink = at(theme, "color.ui.ink"), card = at(theme, "color.ui.card");
  if (!warm) return [card, ink];
  const ground = at(theme, warm === 1 ? "color.temp.t5" : "color.temp.t6");
  return [ground, inkOver(ground, ink, card)];
}

type Pt = readonly [x: number, y: number];
/** how far a point is from a line through these */
function toLine(x: number, y: number, line: readonly Pt[]): number {
  let least = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1]!, [bx, by] = line[i]!, dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    least = Math.min(least, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return least;
}

/** the round arrow: a ring of the paper (0), the flow's colour (1), the arrow in the paper (0) */
const signShape = (dir: "up" | "down", far: boolean) => shape(`sign-${dir}-${far}`, far ? 20 : 24, () => {
  const c = far ? 10 : 12, r = c - 2, q = r * 0.52, half = far ? 1 : 1.1, up = dir === "up" ? 1 : -1;
  const shaft: readonly Pt[] = [[0, q], [0, -q]], head: readonly Pt[] = [[-q * 0.75, -q * 0.25], [0, -q], [q * 0.75, -q * 0.25]];
  return (x, y) => {
    const dx = x - c, dy = (y - c) * up, d = Math.hypot(dx, dy);
    return d > c ? CLEAR : d > r || Math.min(toLine(dx, dy, shaft), toLine(dx, dy, head)) <= half ? 0 : 1;
  };
});

/** the temperature's label: its ground (0), a thin edge (1), and the sign of warm water in the words' colour (1) */
const ROUND = 5;
const TRIANGLE: readonly Pt[] = [[11.5, 4.6], [17, 14.4], [6, 14.4], [11.5, 4.6]];
const warmthShape = (warm: boolean, w: number) => shape(`warmth-${warm}-${w}`, w, () => (x, y) => {
  const cx = Math.max(ROUND - x, x - (w - ROUND), 0), cy = Math.max(ROUND - y, y - (ROW - ROUND), 0), edge = ROUND - Math.hypot(cx, cy);
  if (edge < 0) return CLEAR;
  if (!warm) return edge < 1 ? 1 : 0;
  const bang = Math.abs(x - 11.5) < 0.75 && ((y > 7.6 && y < 10.9) || (y > 11.7 && y < 13.1));
  return bang || toLine(x, y, TRIANGLE) < 0.75 ? 1 : 0;
}, ROW);

/** a drop, tip up, as a line round it: two curves down from the tip, then the round foot */
const DROP_LINE: readonly Pt[] = (() => {
  const side = (s: 1 | -1): Pt[] => Array.from({ length: 13 }, (_, i) => {
    const t = i / 12, u = 1 - t;
    return [9 + s * (3 * u * t * t * 2.8 + t * t * t * 6), u * u * u * 2 + 3 * u * u * t * 4 + 3 * u * t * t * 9.8 + t * t * t * 14];
  });
  const foot = Array.from({ length: 17 }, (_, i): Pt => [9 + 6 * Math.cos(Math.PI * i / 16), 14 + 6 * Math.sin(Math.PI * i / 16)]);
  return [...side(1), ...foot.slice(1), ...side(-1).reverse().slice(1)];
})();
const inDrop = (x: number, y: number): boolean => {
  let on = false;
  for (let i = 0, j = DROP_LINE.length - 1; i < DROP_LINE.length; j = i++) {
    const [xi, yi] = DROP_LINE[i]!, [xj, yj] = DROP_LINE[j]!;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) on = !on;
  }
  return on;
};
/** the paper (0) round it and in its empty half, its edge (1), the water (2) up to `full` */
const dropShape = (full: number) => shape(`drop-${full}`, 18, () => (x, y) => {
  const edge = toLine(x, y, DROP_LINE), inside = inDrop(x, y);
  return edge <= 0.95 ? 1 : inside ? (y >= full ? 2 : 0) : edge <= 2 ? 0 : CLEAR;
}, 22);

/** the flow it will reach, as the rivers' own colours; -1: not known, the grey of words */
const BANDS = [[-1, "color.ui.sub"], ...["f1", "f2", "f4", "f5", "f7"].map((f, i) => [i, `color.flow.${f}`] as const)] as const;
export function signImages(theme: string): readonly GroupedImage[] {
  const paper = at(theme, "color.outside");
  return BANDS.flatMap(([band, token]) => (["up", "down"] as const).flatMap((dir) => [true, false].map((far) =>
    ({ id: signName(theme, band, dir, far), boxed: true, ...paint(signShape(dir, far), [paper, at(theme, token)]) }))));
}
export function warmthImages(theme: string): readonly GroupedImage[] {
  return WARM.flatMap((warm) => LETTERS.map((n) => {
    const [ground, ink] = warmthColours(theme, warm);
    return { id: warmthName(theme, warm, n), boxed: true, ...paint(warmthShape(warm > 0, labelWidth(warm, n)), [ground, warm ? ink : at(theme, "color.ui.faint")]) };
  }));
}
export function dropImages(theme: string): readonly GroupedImage[] {
  const colours = [at(theme, "color.outside"), at(theme, "color.clarity.drop.edge"), at(theme, "color.clarity.drop")];
  return [[CLEAR_WATER, 22], [STAINED, 12], [DIRTY, 0]].map(([step, full]) => ({ id: dropName(theme, step!), boxed: true, ...paint(dropShape(full!), colours) }));
}

/** Where a tap on an arrow takes the map: far out, in to its river; close up nowhere, for the tap is the gauge's own. */
export function signTap(features: readonly { geometry?: unknown }[]): { readonly lon: number; readonly lat: number; readonly zoom: number } | null {
  const p = (features[0]?.geometry as { coordinates?: unknown } | undefined)?.coordinates as readonly number[] | undefined;
  return p && typeof p[0] === "number" && typeof p[1] === "number" ? { lon: p[0], lat: p[1], zoom: SIGN_TAP_Z } : null;
}
