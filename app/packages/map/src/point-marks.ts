/**
 * (T317) THE MAP'S OWN POINT MARKS, DRAWN BY THE MAP ENGINE — the boundary marks (`MapProps.marks`), the "where I tapped"
 * marker (`marker`) and a panel's named points (`pins`). They were view annotations / DOM markers: React views (or DOM
 * nodes) the SDK moved over the map every frame, a step behind the camera on a phone's pan. Now each is a feature in a
 * GeoJSON source with circle / symbol layers over every map layer, so they move WITH the map and cost no JS while it does.
 *
 * Platform-free (both maps read it): the sources' data, the layers' specs, the label box image and what a tap hit.
 * The phone map (`native/useMapMarks.ts`, `native/mapbox/View.tsx`) mounts them as `GeoJSONSource` + `Layer`; the web's `web/markers.ts` adds them at runtime.
 */
import type { MapMark } from "./map-props";
import { SCALE, rgb } from "./raster";
import { hangBelow, labelAnchor, type MarkLabelAnchor } from "./marks";

export const MARK_SOURCE = "t317-marks";
export const MARK_RING = "t317-marks-ring";
export const MARK_LABEL = "t317-marks-label";
export const PIN_SOURCE = "t317-pins";
/** The phone's pins: a dot in the tone with a ring in the card colour (the view annotations' `dot`). */
export const PIN_DOT = "t317-pins-dot";
/** The web's pins: MapLibre's default teardrop look, a generated pin image per tone (`here-mark.ts`). */
export const PIN_ICON = "t317-pins-icon";
/** The label's box: card fill, ink edge, square corners; stretched round the text (`icon-text-fit`). */
export const MARK_BOX_IMAGE = "t317-mark-box";
/** Half the 44 px target a mark answered a finger in. */
export const MARK_HIT = 22;
/** The label's bottom edge above the point: the old button's `bottom: 38` inside a 44 px box centred on it. */
const LABEL_LIFT = 16;
const LABEL_PAD_Y = 3, LABEL_PAD_X = 7, LABEL_EDGE = 1.5, LABEL_SIZE = 12, LABEL_LINE = 15;
/** The text's distance from the ring, in ems: the box's near edge `LABEL_LIFT` px from the point, above or below. */
const LABEL_DROP = (LABEL_LIFT + LABEL_PAD_Y + LABEL_EDGE) / LABEL_SIZE;
/** The label's band (`MARK_LABEL_HALF` × 2): its text wraps inside it, padding and edge off. */
const LABEL_MAX_PX = 180 - 2 * (LABEL_PAD_X + LABEL_EDGE);
/** The map glyph stack nearest the app's Archivo regular (a map can only draw the fonts its glyph server has). */
export const MARK_LABEL_FONT_STACK = ["Noto Sans Regular"];

type Fc = { type: "FeatureCollection"; features: unknown[] };
const point = (lon: number, lat: number, properties: Record<string, unknown>) =>
  ({ type: "Feature", properties, geometry: { type: "Point", coordinates: [lon, lat] } });

/**
 * The marks' source: one ring per mark, and one label per labelled mark AT THE MARK (T929: the label names that cut
 * point, so it is anchored there and moves with the map, never pinned to the screen), hanging from it by `anchors[i]`
 * (`labelAnchor`, chosen where the camera settles; centred until measured).
 */
export function marksData(marks: readonly MapMark[] | undefined,
                          anchors?: readonly (MarkLabelAnchor | null | undefined)[]): Fc {
  const features: unknown[] = [];
  // (T997) not measured yet: hung by latitude (north is up), the southernmost of several below its ring (`hangBelow`)
  const below = hangBelow((marks ?? []).map((k) => (k.label ? -k.lat : null)));
  (marks ?? []).forEach((k, i) => {
    features.push(point(k.lon, k.lat, { i, kind: "ring", on: k.on }));
    if (!k.label) return;
    const anchor = anchors?.[i] ?? (below[i] ? "top" : "bottom");
    features.push(point(k.lon, k.lat, { i, kind: "label", label: k.label, anchor, below: anchor.startsWith("top") }));
  });
  return { type: "FeatureCollection", features };
}

/** A rectangle on the map, px from its top-left corner: where the scale bar stands (`labelAnchors`' `room.avoid`). */
export interface MapRect { left: number; top: number; right: number; bottom: number }
/**
 * (T1484) WHAT A LABEL MUST STAY INSIDE AND CLEAR OF. `height`: the map's height; a label whose box would be cut by the map's top or
 * bottom hangs on the other side of its ring when that side holds it. `avoid`: boxes no label may stand on (the scale bar).
 */
export interface LabelRoom { height: number; avoid?: readonly MapRect[] }

/** a label's box as the layer draws it (`marksLayers`): `LABEL_MAX_PX` wide at most, a line `LABEL_LINE` tall, padded and edged */
function labelBox(x: number, y: number, anchor: MarkLabelAnchor, text: string, worst: boolean): MapRect {
  const inner = worst ? LABEL_MAX_PX : Math.min(LABEL_MAX_PX, [...text].length * 6.6);
  const lines = worst ? 2 : Math.max(1, Math.ceil([...text].length * 6.6 / LABEL_MAX_PX));
  const w = inner + 2 * (LABEL_PAD_X + LABEL_EDGE), h = lines * LABEL_LINE + 2 * (LABEL_PAD_Y + LABEL_EDGE);
  const left = anchor.endsWith("-left") ? x : anchor.endsWith("-right") ? x - w : x - w / 2;
  const top = anchor.startsWith("top") ? y + LABEL_LIFT : y - LABEL_LIFT - h;
  return { left, right: left + w, top, bottom: top + h };
}
const meets = (p: MapRect, q: MapRect) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom;

/**
 * How each labelled mark's label hangs, from its ring's screen x and the map's width (`labelAnchor`); null for a mark
 * with no label or one the map did not place. Only `project` is asked: a label's point never moves (T929).
 * (T1484) With `room`, a label that the map's top or bottom would cut, or that would stand on the scale bar, hangs on its ring's other
 * side when that is better; the two ends' labels still never meet (a meeting costs most), so the rule of `hangBelow` holds.
 */
export async function labelAnchors(marks: readonly MapMark[], width: number,
                                   project: (lon: number, lat: number) => Promise<[number, number] | null> | [number, number] | null,
                                   room?: LabelRoom) {
  const at = await Promise.all(marks.map(async (k) => (k.label ? project(k.lon, k.lat) : null)));
  // (T997) the lowest labelled ring on the screen hangs its label below it, the others above (`hangBelow`). (#65 review)
  // A labelled ring the map did not place keeps the latitude default (`marksData`), so the side is chosen by latitude for
  // EVERY label then: one measured by the screen and one by latitude could both hang above and cover each other
  const placed = marks.every((k, i) => !k.label || at[i] !== null);
  const below = hangBelow(placed ? at.map((p) => (p ? p[1] : null)) : marks.map((k) => (k.label ? -k.lat : null)));
  const sides = room && placed ? bestSides(marks, at, below, width, room) : below;
  return at.map((p, i): MarkLabelAnchor | null => (p ? labelAnchor(p[0], width, undefined, sides[i]) : null));
}

/** each label's side (true: below its ring): the default's, unless flipping some costs less (cut by an edge, on the scale, on another label) */
function bestSides(marks: readonly MapMark[], at: readonly ([number, number] | null)[], below: readonly boolean[], width: number,
                   room: LabelRoom): boolean[] {
  const ix = marks.map((k, i) => (k.label && at[i] ? i : -1)).filter((i) => i >= 0);
  if (ix.length === 0 || ix.length > 4) return [...below];
  const cost = (side: boolean[], i: number, worst: boolean) => {
    const [x, y] = at[i]!;
    const a = labelAnchor(x, width, undefined, side[i]);
    return labelBox(x, y, a, marks[i]!.label!, worst);
  };
  let best = [...below], bestCost = Infinity;
  for (let m = 0; m < 1 << ix.length; m++) {
    const side = [...below];
    ix.forEach((i, j) => { if (m & (1 << j)) side[i] = !below[i]; });
    let c = (m.toString(2).match(/1/g) ?? []).length;      // a flip costs a little: the default stands on a tie
    for (const i of ix) {
      const b = cost(side, i, false);
      c += (Math.max(0, -b.top) + (room.height > 0 ? Math.max(0, b.bottom - room.height) : 0)) * 10;
      for (const r of room.avoid ?? []) if (meets(b, r)) c += 100;
    }
    for (let j = 0; j < ix.length; j++) for (let k = j + 1; k < ix.length; k++)
      if (meets(cost(side, ix[j]!, true), cost(side, ix[k]!, true))) c += 1e6;
    if (c < bestCost) { bestCost = c; best = side; }
  }
  return best;
}

/** The two marks layers: the 16 px ring (filled when open) and the label in its box above it. `box`: the image's name. */
export function marksLayers(c: { ink: string; card: string }, box: string) {
  return [
    {
      id: MARK_RING, type: "circle" as const, source: MARK_SOURCE, filter: ["==", ["get", "kind"], "ring"],
      paint: {
        // 16 px across with its 3 px edge: the stroke is drawn OUTSIDE the radius
        "circle-radius": 5, "circle-stroke-width": 3, "circle-stroke-color": c.ink,
        "circle-color": ["case", ["==", ["get", "on"], true], c.ink, c.card],
        "circle-pitch-alignment": "map",
      },
    },
    {
      id: MARK_LABEL, type: "symbol" as const, source: MARK_SOURCE, filter: ["==", ["get", "kind"], "label"],
      layout: {
        "text-field": ["get", "label"], "text-font": MARK_LABEL_FONT_STACK, "text-size": LABEL_SIZE,
        "text-line-height": LABEL_LINE / LABEL_SIZE, "text-max-width": LABEL_MAX_PX / LABEL_SIZE,
        // (T929) hung from the mark's own point: centred, or from its corner near an edge (`labelAnchor`)
        "text-anchor": ["get", "anchor"], "text-justify": "auto",
        // (T997) above its ring, or — the lowest of the two ends (`hangBelow`) — as far below it
        "text-offset": ["case", ["==", ["get", "below"], true], ["literal", [0, LABEL_DROP]], ["literal", [0, -LABEL_DROP]]],
        "icon-image": box, "icon-text-fit": "both",
        "icon-text-fit-padding": [LABEL_PAD_Y, LABEL_PAD_X, LABEL_PAD_Y, LABEL_PAD_X],
        // every label drawn, always (T997: at most the lit part's two ends, hung apart so they never meet; a label
        // collided away would leave its end named by nothing). Still PLACED (#37): the layer is on top, so it is placed
        // first and a road or place name under a boundary's words gives way to them
        "text-allow-overlap": true, "icon-allow-overlap": true, "text-ignore-placement": false,
        "icon-ignore-placement": false,
      },
      paint: { "text-color": c.ink },
    },
  ];
}

/** The label's box, as RGBA pixels (2×): a square card with a 1.5 px ink edge; only the middle stretches. */
export function markBoxImage(fill: string, edge: string) {
  const s = 12 * SCALE, b = LABEL_EDGE * SCALE;
  const [fr, fg, fb] = rgb(fill, [255, 255, 255]);
  const [er, eg, eb] = rgb(edge, [0, 0, 0]);
  const data = new Uint8Array(s * s * 4);
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const onEdge = Math.min(x, y, s - 1 - x, s - 1 - y) < b;
      const i = (y * s + x) * 4;
      data[i] = onEdge ? er : fr; data[i + 1] = onEdge ? eg : fg; data[i + 2] = onEdge ? eb : fb; data[i + 3] = 255;
    }
  const inner = Math.ceil(b);
  return { width: s, height: s, data, pixelRatio: SCALE,
           stretchX: [[inner, s - inner]] as [number, number][], stretchY: [[inner, s - inner]] as [number, number][],
           content: [inner, inner, s - inner, s - inner] as [number, number, number, number] };
}

/** The mark a tap landed on — the first rendered marks feature's `i` — or null. */
export function markHit(features: readonly { properties?: unknown }[]): number | null {
  for (const f of features) {
    const i = (f.properties as { i?: unknown } | null | undefined)?.i;
    if (typeof i === "number" && Number.isInteger(i)) return i;
    if (typeof i === "string" && /^\d+$/.test(i)) return Number(i);
  }
  return null;
}

/** The 44 px box round a press that a mark answers in, `[[left, top], [right, bottom]]` (as `tapBox`). */
export const markBox = (x: number, y: number): [[number, number], [number, number]] =>
  [[x - MARK_HIT, y - MARK_HIT], [x + MARK_HIT, y + MARK_HIT]];

export interface PinPoint { lat: number; lon: number; tone?: string; title?: string }

/**
 * The pins' source: the marker (`kind: "marker"`, drawn bigger) and each named point (`kind: "pin"`, its `i` in `pins`),
 * each with its colour (`tone`, the accent when it has none) and its words (`title`).
 */
export function pinsData(marker: { lat: number; lon: number } | null | undefined, pins: readonly PinPoint[] | undefined,
                         accent: string): Fc {
  const features: unknown[] = (pins ?? []).map((p, i) =>
    point(p.lon, p.lat, { kind: "pin", i, tone: p.tone ?? accent, img: pinImageName(p.tone ?? accent), title: p.title ?? "" }));
  if (marker) features.push(point(marker.lon, marker.lat, { kind: "marker", tone: accent, img: pinImageName(accent), title: "" }));
  return { type: "FeatureCollection", features };
}

/**
 * (T621, G19) THE NAMED POINT A PRESS LANDED ON: the first feature of a query over the pins' layer that carries words,
 * as the point in `pins` (its `i`; a phone sends it as a string). Both maps read a titled pin's words through this.
 */
export function titledPin(features: readonly { properties?: Record<string, unknown> | null }[],
                          pins: readonly PinPoint[] | undefined): (PinPoint & { title: string }) | null {
  for (const f of features) {
    if (typeof f.properties?.title !== "string" || !f.properties.title) continue;
    const p = pins?.[Number(f.properties.i)];
    if (p?.title) return p as PinPoint & { title: string };
  }
  return null;
}

/** The phone's pins: the dots the view annotations drew — 16 px for the marker, 12 px for a pin, a 2 px card ring. */
export function pinDotLayer(card: string) {
  return {
    id: PIN_DOT, type: "circle" as const, source: PIN_SOURCE,
    paint: {
      "circle-radius": ["case", ["==", ["get", "kind"], "marker"], 6, 4],
      "circle-color": ["get", "tone"], "circle-stroke-color": card, "circle-stroke-width": 2,
      "circle-pitch-alignment": "map",
    },
  };
}

/** A web pin's image name for a tone. */
export const pinImageName = (tone: string): string => `t317-pin-${tone.replace(/[^0-9a-zA-Z]/g, "")}`;

/** The web's pins: MapLibre's default marker's teardrop (27 × 41 px) from the generated pin (22 × 30), a pin at 0.72. */
export function pinIconLayer() {
  return {
    id: PIN_ICON, type: "symbol" as const, source: PIN_SOURCE,
    layout: {
      "icon-image": ["get", "img"], "icon-anchor": "bottom",
      "icon-size": ["case", ["==", ["get", "kind"], "marker"], 1.35, 0.97],
      "icon-allow-overlap": true, "icon-ignore-placement": true,
      // the marker over the pins
      "symbol-sort-key": ["case", ["==", ["get", "kind"], "marker"], 1, 0],
    },
  };
}
