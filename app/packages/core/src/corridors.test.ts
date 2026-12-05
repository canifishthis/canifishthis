import { describe, expect, it } from "vitest";
import { corridorScene, corridorShape, corridorStore, plainGround, type Corridor, type CorridorSceneInput } from "./corridors";
import { MAPBOX } from "./imagery-providers";
import { basemapInUse } from "./imagery";

// two made-up corridors far apart, widened as a save widens them: A bends (its box holds land far from it), B is straight
const a: Corridor = { id: "a", item: "item-a", name: "River A", detail: "standard", state: "kept", bytes: null,
                      ...corridorShape([[[-124.1, 48.75], [-123.7, 48.75], [-123.7, 48.85]]])! };   // east, then north
const b: Corridor = { id: "b", item: "item-b", name: "River B", detail: "closeup", state: "downloading", bytes: null,
                      ...corridorShape([[[-123.15, 49.7], [-123.05, 49.7]]])! };
const onA: [number, number, number, number] = [-124.0, 48.7, -123.9, 48.8];
const besideA: [number, number, number, number] = [-124.0, 48.79, -123.9, 48.84];   // in A's box, 4 km off its outline
const base: CorridorSceneInput = { corridors: [a, b], chosen: "satellite", up: false, zoom: 12, bounds: onA };

describe("(T1411, option B) what a saved corridor draws", () => {
  it("the outline of every kept and downloading corridor, never a failed one", () => {
    const failed = { ...b, id: "c", state: "failed" as const };
    expect(corridorScene({ ...base, corridors: [a, b, failed] }).drawn.map((c) => c.id)).toEqual(["a", "b"]);
  });

  it("plain outside only while saved satellite is drawn: satellite chosen, no imagery, a kept corridor on screen in its zoom", () => {
    expect(corridorScene(base).plain).toBe(true);
    expect(corridorScene({ ...base, up: true }).plain).toBe(false);               // online: the whole satellite
    expect(corridorScene({ ...base, chosen: "map" }).plain).toBe(false);          // the drawn map chosen
    expect(corridorScene({ ...base, zoom: 10.9 }).plain).toBe(false);            // under the saved detail
    expect(corridorScene({ ...base, bounds: [-120, 50, -119, 51] }).plain).toBe(false);   // none on screen
    expect(corridorScene({ ...base, corridors: [b], bounds: null }).plain).toBe(false);   // only one still coming
    expect(corridorScene({ ...base, bounds: besideA }).plain).toBe(false);       // in its box, not on its outline
  });

  it("the key says what the outline means at each zoom, whole", () => {
    const rows = (zoom: number) => corridorScene({ ...base, zoom }).key.map((r) => r.label);
    expect([rows(7), rows(11), rows(14.9), rows(15), rows(18)]).toEqual([
      ["Satellite saved: zoom in to see it"], ["Satellite saved"], ["Satellite saved"],
      ["Satellite saved: less sharp this close"], ["Satellite saved: less sharp this close"]]);
  });

  it("the grey outline's row while one on screen is still downloading; none for a corridor off screen", () => {
    expect(corridorScene({ ...base, bounds: null, zoom: 7 }).key).toEqual([
      { kind: "kept", label: "Satellite saved: zoom in to see it" }, { kind: "pending", label: "Satellite still downloading" }]);
    expect(corridorScene({ ...base, bounds: [-120, 50, -119, 51] }).key).toEqual([]);
    expect(corridorScene({ ...base, bounds: besideA }).key).toEqual([]);
  });

  it("a Close-up corridor is sharp to z16", () => {
    const close = { ...a, detail: "closeup" as const };
    expect(corridorScene({ ...base, corridors: [close], zoom: 16.5 }).key[0]!.label).toBe("Satellite saved");
    expect(corridorScene({ ...base, corridors: [close], zoom: 17 }).key[0]!.label).toBe("Satellite saved: less sharp this close");
  });

  it("the ground in use follows the plain ground: satellite with no connection only while saved satellite is drawn", () => {
    const ground = (i: CorridorSceneInput) => basemapInUse(i.chosen, i.up, MAPBOX, corridorScene(i).plain);
    expect([ground(base), ground({ ...base, zoom: 9 }), ground({ ...base, corridors: [] })])
      .toEqual(["satellite", "map", "map"]);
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
    expect([told, st.get().corridors.map((c) => c.id), st.get().plain[0]!.length]).toEqual([1, ["a"], 2]);
    st.put({ ...a, ...got, state: "failed" });
    expect([told, st.get().corridors.length, st.get().plain[0]!.length]).toEqual([2, 1, 1]);
    st.remove("a");
    off();
    st.put({ ...a, ...got });
    expect([told, st.get().corridors.length]).toEqual([3, 1]);
  });
});
