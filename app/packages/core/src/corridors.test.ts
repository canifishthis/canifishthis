import { describe, expect, it } from "vitest";
import { CORRIDOR_CLUSTER_MAX_ZOOM, CORRIDOR_DOT_ZOOM, CORRIDOR_MIN_ZOOM, corridorDot, corridorOnScreen, corridorScene, corridorShape,
         corridorStore, corridorView, frontCamera, plainGround, type Corridor, type CorridorSceneInput } from "./corridors";
import { BRAIDED_LINES } from "./corridors.fixture";
import { MAPBOX } from "./imagery-providers";
import { basemapInUse } from "./imagery";

// two made-up corridors far apart, widened as a save widens them: A bends (its box holds land far from it), B is straight
const a: Corridor = { id: "a", item: "item-a", name: "River A", detail: "standard", state: "kept", bytes: null, noun: "river", part: "whole", km: 1, of: null, progress: null,
                      ...corridorShape([[[-124.1, 48.75], [-123.7, 48.75], [-123.7, 48.85]]])! };   // east, then north
const b: Corridor = { id: "b", item: "item-b", name: "River B", detail: "closeup", state: "downloading", bytes: null, noun: "river", part: "whole", km: 1, of: null, progress: null,
                      ...corridorShape([[[-123.15, 49.7], [-123.05, 49.7]]])! };
const onA: [number, number, number, number] = [-124.0, 48.7, -123.9, 48.8];
const besideA: [number, number, number, number] = [-124.0, 48.79, -123.9, 48.84];   // in A's box, 4 km off its outline
const base: CorridorSceneInput = { corridors: [a, b], layer: true, zoom: 12, bounds: onA };

describe("(T1411, option B) what a saved corridor draws", () => {
  it("the outline of every kept and downloading corridor, never a failed one", () => {
    const failed = { ...b, id: "c", state: "failed" as const };
    expect(corridorScene({ ...base, corridors: [a, b, failed] }).drawn.map((c) => c.id)).toEqual(["a", "b"]);
  });

  // (T1501, owner 2026-12-09: "Should only be able to view where in corridor layer")
  it("only in the Corridors layer: the Map and Satellite layers draw no corridor, no plain ground and no key row", () => {
    expect(corridorScene({ ...base, layer: false })).toEqual({ drawn: [], plain: false, key: [] });
  });

  it("(T1501) a corridor's dot is a point of its outline", () => {
    const [lon, lat] = corridorDot(a);
    expect([lon >= a.box[0] && lon <= a.box[2], lat >= a.box[1] && lat <= a.box[3], a.shape[0]![0]!.some(([x, y]) => x === lon && y === lat)])
      .toEqual([true, true, true]);
    expect([CORRIDOR_CLUSTER_MAX_ZOOM < CORRIDOR_DOT_ZOOM, CORRIDOR_DOT_ZOOM < CORRIDOR_MIN_ZOOM]).toEqual([true, true]);
  });

  it("plain outside only while saved satellite is drawn: the Corridors layer, a kept corridor on screen in its zoom", () => {
    expect(corridorScene(base).plain).toBe(true);
    expect(corridorScene({ ...base, zoom: 10.9 }).plain).toBe(false);            // under the saved detail
    expect(corridorScene({ ...base, bounds: [-120, 50, -119, 51] }).plain).toBe(false);   // none on screen
    expect(corridorScene({ ...base, corridors: [b], bounds: null }).plain).toBe(false);   // only one still coming
    expect(corridorScene({ ...base, bounds: besideA }).plain).toBe(false);       // in its box, not on its outline
  });

  it("the key says what the outline means at each zoom, whole", () => {
    const rows = (zoom: number) => corridorScene({ ...base, zoom }).key.map((r) => r.label);
    expect([rows(7), rows(11), rows(13.9), rows(14), rows(18)]).toEqual([
      ["Satellite saved: zoom in to see it"], ["Satellite saved"], ["Satellite saved"],
      ["Satellite saved: less sharp at this zoom"], ["Satellite saved: less sharp at this zoom"]]);
  });

  it("the grey outline's row while one on screen is still downloading; none for a corridor off screen", () => {
    expect(corridorScene({ ...base, bounds: null, zoom: 7 }).key).toEqual([
      { kind: "kept", label: "Satellite saved: zoom in to see it" }, { kind: "pending", label: "Satellite still downloading" }]);
    expect(corridorScene({ ...base, bounds: [-120, 50, -119, 51] }).key).toEqual([]);
    expect(corridorScene({ ...base, bounds: besideA }).key).toEqual([]);
  });

  it("a Close-up corridor is sharp to z15 (the last zoom Mapbox Satellite keeps offline)", () => {
    const close = { ...a, detail: "closeup" as const };
    expect(corridorScene({ ...base, corridors: [close], zoom: 15.5 }).key[0]!.label).toBe("Satellite saved");
    expect(corridorScene({ ...base, corridors: [close], zoom: 16 }).key[0]!.label).toBe("Satellite saved: less sharp at this zoom");
  });

  it("(T1541, owner A) the Corridors layer's ground is always the map, saved satellite drawn or not", () => {
    const ground = (i: CorridorSceneInput, up = false) => basemapInUse("map", up, MAPBOX, corridorScene(i).plain);
    expect([ground(base), ground(base, true), ground({ ...base, zoom: 9 }), ground({ ...base, corridors: [] })])
      .toEqual(["map", "map", "map", "map"]);
    // (T1501) Satellite chosen with no connection draws the map: saved satellite is the Corridors layer's alone
    expect([basemapInUse("satellite", false, MAPBOX, corridorScene({ ...base, layer: false }).plain),
            basemapInUse("satellite", true, MAPBOX, false)]).toEqual(["map", "satellite"]);
  });
});

describe("(T1411) the outline and the plain ground", () => {
  // a straight 10 km line east-west at 49 N, and one that doubles back on itself 300 m away (the bands overlap)
  const straight = [[-123.0, 49.0], [-122.863, 49.0]] as const;
  const back = [[-122.95, 49.0027], [-123.0, 49.0027]] as const;

  it("a 400 m band each side, round at the ends: one ring, about 0.8 km tall and 10.8 km long", () => {
    const got = corridorShape([straight])!;
    expect(got.shape.length).toBe(1);
    const [w, s, e, n] = got.box;
    const km = (dLon: number) => dLon * 111.32 * Math.cos((49 * Math.PI) / 180);
    expect(Math.round((n - s) * 110.54 * 10) / 10).toBe(0.8);
    expect(Math.round(km(e - w) * 10) / 10).toBe(10.8);
  });

  it("lines whose bands overlap join into one shape, no seam", () => {
    expect(corridorShape([straight, back])!.shape.length).toBe(1);
  });

  it("nothing to widen: no shape", () => {
    expect(corridorShape([])).toBeNull();
  });

  it("the plain ground is the box with each drawn corridor a hole; a failed one is no hole", () => {
    const got = corridorShape([straight])!;
    const kept: Corridor = { ...a, ...got };
    expect(plainGround([kept]).map((p) => p.length)).toEqual([2]);            // the box and one hole
    expect(plainGround([{ ...kept, state: "failed" }]).map((p) => p.length)).toEqual([1]);
    expect(plainGround([]).map((p) => p.length)).toEqual([1]);
  });

  it("the one store: readers see each change, the plain ground with it", () => {
    const st = corridorStore();
    let told = 0;
    const off = st.subscribe(() => { told++; });
    const got = corridorShape([straight])!;
    st.put({ ...a, ...got });
    expect([told, st.get().corridors.map((c) => c.id), st.get().plain![0]!.length]).toEqual([1, ["a"], 2]);
    st.put({ ...a, ...got, state: "failed" });
    expect([told, st.get().corridors.length, st.get().plain![0]!.length]).toEqual([2, 1, 1]);
    st.remove("a");
    off();
    st.put({ ...a, ...got });
    expect([told, st.get().corridors.length]).toEqual([3, 1]);
  });
});

describe("(T1411 review) a lake's shore, a closed ring", () => {
  // a 7 km wide ring (a lake's shore: the first point is the last), a point every ~50 m
  const ring = Array.from({ length: 441 }, (_, i) => {
    const t = (2 * Math.PI * (i % 440)) / 440;
    return [-123 + (3.5 * Math.cos(t)) / (111.32 * Math.cos((49 * Math.PI) / 180)), 49 + (3.5 * Math.sin(t)) / 110.54] as const;
  });
  it("is widened all round, never shrunk to its first point: about 7.8 km across", () => {
    const [w, s, e, n] = corridorShape([ring])!.box;
    expect([Math.round((n - s) * 110.54 * 10) / 10, Math.round((e - w) * 111.32 * Math.cos((49 * Math.PI) / 180) * 10) / 10])
      .toEqual([7.8, 7.8]);
  });

  /** the outline's area, km² (its holes taken out) */
  const km2 = (g: ReturnType<typeof corridorShape>) => g!.shape.flatMap((poly) => poly.map((r, i) => (i ? -1 : 1) * Math.abs(r.slice(1).reduce(
    (n, [x, y], k) => n + (r[k]![0] - r[0]![0]) * (y - r[0]![1]) - (x - r[0]![0]) * (r[k]![1] - r[0]![1]), 0) / 2)))
    .reduce((n, v) => n + v, 0) * 110.54 * 111.32 * Math.cos((49 * Math.PI) / 180);

  it("(T1749) a lake's outline holds its middle: one ring, no hole; its shore alone leaves one", () => {
    const lake = corridorShape([ring], { filled: true })!, shore = corridorShape([ring])!;
    expect([lake.shape.length, lake.shape[0]!.length, shore.shape[0]!.length, lake.box]).toEqual([1, 1, 2, shore.box]);
    // a circle of 3.9 km: 47.8 km², a little under for its flat sides
    expect(km2(lake)).toBeGreaterThan(47);
    expect(km2(lake)).toBeLessThan(47.8);
    expect([corridorOnScreen({ ...a, ...lake }, [-123.001, 48.999, -122.999, 49.001]),
            corridorOnScreen({ ...a, ...shore }, [-123.001, 48.999, -122.999, 49.001])]).toEqual([true, false]);
  });

  it("(T1749) a lake read in two map tiles (a ring in each, sharing the tiles' edge) is one outline with no hole", () => {
    const cut = (keep: (lon: number) => boolean) => {
      const half = ring.slice(0, -1).filter(([lon]) => keep(lon));
      const from = half.findIndex((p, i) => Math.abs(p[1] - half[(i + half.length - 1) % half.length]![1]) > 0.03);
      const turned = [...half.slice(from), ...half.slice(0, from)];
      return [[-123, turned[0]![1]] as const, ...turned, [-123, turned[turned.length - 1]![1]] as const, [-123, turned[0]![1]] as const];
    };
    const got = corridorShape([cut((lon) => lon <= -123), cut((lon) => lon >= -123)], { filled: true })!;
    expect([got.shape.length, got.shape[0]!.length]).toEqual([1, 1]);
    expect(km2(got)).toBeGreaterThan(47);
  });

  it("(T1749) a small lake, its band already whole: filled or not, the same outline", () => {
    const pond = ring.map(([lon, lat]) => [-123 + (lon + 123) / 20, 49 + (lat - 49) / 20] as const);
    expect(km2(corridorShape([pond], { filled: true }))).toBeCloseTo(km2(corridorShape([pond])), 6);
  });
});

describe("(T1411 review) on screen is the outline, cheaply", () => {
  it("a screen wholly inside the outline counts (no edge of it on screen)", () => {
    expect(corridorOnScreen(a, [-123.951, 48.749, -123.949, 48.751])).toBe(true);
    expect(corridorOnScreen(a, [-123.951, 48.79, -123.949, 48.80])).toBe(false);   // in the box, off the outline
  });
});

describe("(T1411 review) the store cuts the plain ground only when the outlines change", () => {
  it("a download's progress (state, size) keeps the very same plain ground; a new outline cuts it again", () => {
    const st = corridorStore([{ ...a, state: "downloading" }]);
    const first = st.get().plain;
    st.put({ ...a, state: "downloading", bytes: 1000 });
    st.put({ ...a, state: "kept", bytes: 2000 });
    expect(st.get().plain).toBe(first);
    st.put({ ...a, ...corridorShape([[[-124.1, 48.75], [-123.7, 48.75]]])! });
    expect(st.get().plain).not.toBe(first);
  });

  it("(PR 2) a corridor put again stays in its place: the Offline maps rows keep their order while one downloads", () => {
    const st = corridorStore([{ ...a, id: "first", state: "downloading" }, { ...a, id: "second" }]);
    st.put({ ...a, id: "first", state: "downloading", bytes: 1000 });
    expect(st.get().corridors.map((c) => [c.id, c.bytes])).toEqual([["first", 1000], ["second", a.bytes]]);
  });

  it("a plain ground the clipping cannot cut is reported, and none is drawn: never thrown at a reader", () => {
    const told: unknown[] = [];
    const broken = { ...a, shape: [[[[Number.NaN, 1], [2, Number.NaN]]]] } as unknown as Corridor;
    const st = corridorStore([], (e) => told.push(e));
    expect(() => st.put(broken)).not.toThrow();
    expect([told.map((e) => String(e).slice(0, 66)), st.get().plain])
      .toEqual([["Error: corridor: the plain ground round 1 corridor(s) could not be"], null]);
  });
});

describe("(T1411 review) one map's view: a key-only change keeps the very same draw (no new style)", () => {
  const input = (zoom: number, bounds = onA): CorridorSceneInput => ({ ...base, zoom, bounds });
  const plain = plainGround([a, b]);
  it("nothing changed: the same view; the key alone changed: a new view, the same draw", () => {
    const v1 = corridorView(null, input(12), plain);
    expect(corridorView(v1, input(12.5), plain)).toBe(v1);
    const v2 = corridorView(v1, input(15.5), plain);                       // "less sharp at this zoom"
    expect([v2 === v1, v2.draw === v1.draw, v2.scene.key[0]!.label]).toEqual([false, true, "Satellite saved: less sharp at this zoom"]);
  });
  it("a grey corridor panning on screen changes the key, not the draw", () => {
    const v1 = corridorView(null, input(12), plain);
    const v2 = corridorView(v1, input(12, [-124.0, 48.7, -122.9, 49.8]), plain);   // B, grey, now on screen too
    expect([v2.draw === v1.draw, v2.scene.key.map((r) => r.kind)]).toEqual([true, ["kept", "pending"]]);
  });
  it("what is drawn changed (plain on or off, kept or grey): a new draw", () => {
    const v1 = corridorView(null, input(12), plain);
    expect(corridorView(v1, input(10), plain).draw).not.toBe(v1.draw);                         // under the saved zoom: no plain
    expect(corridorView(v1, { ...input(12), corridors: [{ ...a, state: "downloading" }, b] }, plain).draw).not.toBe(v1.draw);
  });
  it("the camera that decides is the front map's own (the browse map stays mounted under a water's page)", () => {
    const cams = { browse: { zoom: 8, bounds: null }, water: { zoom: 13, bounds: onA } };
    expect([frontCamera(cams, "water")!.zoom, frontCamera(cams, "browse")!.zoom, frontCamera({ water: cams.water }, "browse")])
      .toEqual([13, 8, null]);
    const at = (front: "browse" | "water") => corridorScene({ ...base, ...frontCamera(cams, front)! }).plain;
    expect([at("water"), at("browse")]).toEqual([true, false]);
  });
});

describe("(T1592) a braided river's outline joins", () => {
  it("15 channels that share vertices join into a shape that holds every channel", () => {
    const got = corridorShape(BRAIDED_LINES)!;
    expect(got.shape.length).toBeGreaterThan(0);
    const [w, s, e, n] = got.box;
    const pts = BRAIDED_LINES.flat();
    // the band is 400 m (about 0.0036 degrees of latitude) round every point: the box holds all of them with room
    expect([pts.every(([x, y]) => x > w && x < e && y > s && y < n),
            Math.min(...pts.map((p) => p[1])) - s > 0.003, n - Math.max(...pts.map((p) => p[1])) > 0.003]).toEqual([true, true, true]);
  });

  it("a line with the same point twice, and two lines that share every point, join", () => {
    const line = [[-122.0, 49.1], [-121.99, 49.1], [-121.99, 49.1], [-121.98, 49.105]] as const;
    expect(corridorShape([line, [...line]])!.shape.length).toBe(1);
  });
});
