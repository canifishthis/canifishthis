/**
 * (T2149) A TAB SWITCH IS A FEW LAYER WRITES, AND THE LABELS LEFT ON THE MAP ARE NEVER DRAWN. Every look the browse map has,
 * as the app makes it (`mapModes` -> `nativeStyle` -> `labStyle`):
 *   - from any one to any other the phone writes layer values (`stylePatch`), never loads the style again, and the writes
 *     applied to the first style ARE the second;
 *   - no layer a tab shows reads the label of a colouring that tab parks (`PARKED`): a parked label would be a wrong colour.
 */
import { describe, expect, it } from "vitest";
import { mapModes, type BrowseTab } from "@app/ui";
import { labStyle, LAB_DEFAULT } from "../packages/map/src/lab";
import { nativeStyle } from "../packages/map/src/native/style";
import { stylePatch } from "../packages/map/src/native/stylePatch";
import { NO_VALUES, type ChannelValues } from "../packages/map/src/style";
import { opensTemp, paintAgain } from "../packages/map/src/native/mapbox/useStyleJson";
import { PARKED } from "../packages/ui-native/src/shell/parked";

type Layer = { id: string; paint?: Record<string, unknown>; layout?: Record<string, unknown> } & Record<string, unknown>;
type Style = { layers: Layer[]; sources: Record<string, Record<string, unknown>> };
/** each channel's feature-state key (`colouring.ts`, the `*Input` functions) */
const KEY = { status: "p", standing: "standing", temp: "temp", stocked: "stocked", survey: "survey", salmon: "sp", known: "kn", method: "gm", runs: "rt", issue: "gi", bank: "bk", half: "bb" } as const;

const AT = { atlas: "file:///d/atlas.pmtiles", basemap: "file:///d/basemap.pmtiles", outside: "file:///d/o.geojson", assets: "file:///d/map-assets-1/" };
const STATUS = { closed: ["p1"], own: ["p0"], base: ["b"], no_access: ["p2"], finfish: ["s1"] } as unknown as ChannelValues["status"];
const VALUES: Record<"map" | "conditions" | "runs", Partial<ChannelValues>> = {
  map: { status: STATUS, salmon: { open: ["s0"], release: ["s2"], closed: ["s1"], check: ["s4"], none: ["x"] }, method: { none: ["m0"], fly: ["m1"], bait: ["m2"] } },
  conditions: { status: STATUS, standing: { section: () => 40, basins: { "08MF": 12, "08NE": -1 } } },
  runs: { status: STATUS, runs: { key: "0:3", basins: { "08MF": "spawn" } } },
};
const look = (tab: BrowseTab, more: object = {}, values: Partial<ChannelValues> = {}, focus = false): Style => {
  const m = mapModes({ tab, flowParam: "discharge", horizon: 0, zoomedOut: false, paired: true, statusOk: true, waiting: false, water: "regulations",
                       groups: {}, basemap: "map", imageryUp: true, runs: tab === "runs", runsField: true, ...more } as never);
  const v = { ...NO_VALUES, ...VALUES[tab as "map"], ...(tab === "spots" || tab === "more" ? { status: STATUS } : {}), ...values };
  const s = nativeStyle({ at: AT, theme: "light", view: "plain", modes: m.modes, groups: m.activeGroups, basemap: (more as { basemap?: string }).basemap ?? "map", focus,
                          gauges: '{"type":"FeatureCollection","features":[]}', values: v } as never);
  expect(s.errors).toEqual([]);
  return labStyle(s.style, LAB_DEFAULT, v) as unknown as Style;
};
const LOOKS: [string, BrowseTab, Style][] = [
  ["rules", "map", look("map")],
  ["rules, another day", "map", look("map", {}, { status: { closed: ["p0", "p1"], own: [], base: ["b"], no_access: ["p2"] } as never })],
  ["salmon", "map", look("map", { salmon: true })],
  ["conditions", "conditions", look("conditions")],
  // (T2198) the Conditions map is flow alone, now or on a coming day: the app asks for no other look there (`useMapColouring`)
  ["conditions, a coming day", "conditions", look("conditions", { horizon: 3 })],
  ["runs", "runs", look("runs")],
  ["runs on their way", "runs", look("runs", { runs: false, runsWaiting: true }, { runs: null })],
  ["depth", "runs", look("runs", { infoDepth: true })],
  ["stocked", "runs", look("runs", { infoStocked: true })],
  ["spots", "spots", look("spots")],
  ["more", "more", look("more")],
];

/** `was` with the writes made, as the SDK makes them */
function written(was: Style, w: NonNullable<ReturnType<typeof stylePatch>>, next: Style): Layer[] {
  const layers = JSON.parse(JSON.stringify(was.layers)) as Layer[];
  const at = new Map(layers.map((l) => [l.id, l])), to = new Map(next.layers.map((l) => [l.id, l]));
  for (const { layer, property, value } of w) {
    const l = at.get(layer)!, n = to.get(layer)!;
    if (n.paint && property in n.paint) l.paint = { ...l.paint, [property]: value };
    else if (n.layout && property in n.layout) l.layout = { ...l.layout, [property]: value };
    else l[property] = value;
  }
  return layers;
}
const reads = (s: Style): Set<string> => {
  const out = new Set<string>();
  const walk = (x: unknown): void => {
    if (!Array.isArray(x)) return;
    if (x[0] === "feature-state" && typeof x[1] === "string") out.add(x[1]);
    x.forEach(walk);
  };
  for (const l of s.layers) if (l.layout?.visibility !== "none") for (const v of [...Object.values(l.paint ?? {}), ...Object.values(l.layout ?? {})]) walk(v);
  return out;
};

describe("(T2149) a map tab switch on a phone", () => {
  it("is written to the layers from any look to any other, and ends on that look exactly", () => {
    for (const [a, , x] of LOOKS) for (const [b, , y] of LOOKS) {
      const w = stylePatch(x, y, new Set());
      expect(w, `${a} -> ${b}`).not.toBeNull();
      expect(w!.length, `${a} -> ${b}`).toBeLessThan(120);
      expect(written(x, w!, y), `${a} -> ${b}`).toEqual(JSON.parse(JSON.stringify(y.layers)));
    }
  });
  it("(T2151) labels are held back on the way into Temp, and into no other look", () => {
    for (const [a, , x] of LOOKS) for (const [b, , y] of LOOKS)
      expect(opensTemp(stylePatch(x, y, new Set())!), `${a} -> ${b}`).toBe(false);
    expect(opensTemp(stylePatch(LOOKS[0]![2], look("conditions", { flowParam: "temperature" }), new Set())!)).toBe(true);
  });
  it("(T2151) Temp's colours written again are every line and fill that reads a temperature, one step of grey off or two, never the look's own", () => {
    for (const basemap of ["map", "satellite"]) {
      const s = look("conditions", { flowParam: "temperature", basemap }), own = new Map(s.layers.map((l) => [l.id, l.paint]));
      expect(paintAgain(s, 1).map((w) => w.layer)).toEqual(expect.arrayContaining(["stream", "stream-heavy", "lake"]));
      for (const by of [1, 2] as const) for (const w of paintAgain(s, by)) {
        const a = JSON.stringify(own.get(w.layer)![w.property]), b = JSON.stringify(w.value), at = [...a].flatMap((c, k) => (c === b[k] ? [] : [k]));
        expect([a.length === b.length, at.length, parseInt(a[at[0]!]!, 16) ^ parseInt(b[at[0]!]!, 16)], w.layer).toEqual([true, 1, by]);
      }
    }
  });
  it("(T2214) a map that greys all but a few rivers: every shown paint that reads `near` is written again, the greyed rivers' own colour or opacity alone a step off", () => {
    for (const basemap of ["map", "satellite"]) {
      const s = look("conditions", { horizon: 3, basemap }, {}, true), near = (v: unknown) => JSON.stringify(v).includes('["feature-state","near"]');
      const due = s.layers.filter((l) => l.layout?.["visibility"] !== "none").flatMap((l) => Object.entries(l.paint ?? {}).filter(([, v]) => near(v)).map(([k]) => `${l.id} ${k}`));
      expect(due).toEqual(expect.arrayContaining(["stream line-color", "stream line-opacity", "lake fill-color"]));
      for (const by of [1, 2] as const) {
        const again = paintAgain(s, by), own = new Map(s.layers.map((l) => [l.id, l.paint]));
        expect(again.map((w) => `${w.layer} ${w.property}`).sort()).toEqual(due.sort());
        const leaves = (x: unknown): unknown[] => (Array.isArray(x) ? x.flatMap(leaves) : [x]);
        for (const w of again) {
          const a = leaves(own.get(w.layer)![w.property]), b = leaves(w.value), off = a.flatMap((x, k) => (x === b[k] ? [] : [k]));
          expect([b.length, off], `${w.layer} ${w.property}`).toEqual([a.length, [a.length - 1]]);
          if (w.property.endsWith("-opacity")) expect(Number(b.at(-1)) - Number(a.at(-1)), w.layer).toBeCloseTo(by / 1000);
        }
      }
    }
    expect(paintAgain(look("conditions", { horizon: 3 }), 1)).toEqual([]);
  });
  it("draws no label of a colouring its tab parks", () => {
    for (const [name, tab, s] of LOOKS) {
      const seen = reads(s);
      expect(PARKED[tab].filter((c) => seen.has(KEY[c])), name).toEqual([]);
    }
    // the reading works: each tab does draw its own
    expect(["p", "sp", "gm", "bb"].filter((k) => reads(LOOKS[0]![2]).has(k))).toEqual(["p", "sp", "gm", "bb"]);
    expect(reads(LOOKS[3]![2]).has("standing")).toBe(true);
    expect(["temp", "standing", "kn"].map((k) => reads(LOOKS[4]![2]).has(k))).toEqual([false, true, true]);
    expect(reads(LOOKS[5]![2]).has("rt")).toBe(true);
  });
  it("loads the style whole for a theme, for satellite, and for another archive", () => {
    const from = nativeStyle({ at: AT, theme: "light", view: "plain", basemap: "map", gauges: "{}" } as never).style;
    const to = (o: object) => stylePatch(from, nativeStyle({ at: AT, theme: "light", view: "plain", basemap: "map", gauges: "{}", ...o } as never).style, new Set());
    expect(to({})).toEqual([]);
    expect(to({ theme: "dark" })).toBeNull();
    expect(to({ basemap: "satellite" })).toBeNull();
    expect(to({ at: { ...AT, atlas: "file:///d/atlas2.pmtiles" } })).toBeNull();
  });
});
