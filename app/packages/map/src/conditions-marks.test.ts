/** (T2198) What stands over the rivers on the Conditions map: far out one arrow a river and no words, close up its day; the drops by how clear the water is. */
import { describe, expect, it } from "vitest";
import { dropData, dropImages, SIGN_FAR, SIGN_NEAR, SIGN_NAME_UNTIL, signData, signImages, signLayers, signTap, warmthData, warmthImages, warmthLayers } from "./conditions-marks";
import { gaugeLayers } from "./gaugeDots";
import type { MapSigns } from "./map-props";
import { STYLE_META } from "./style";

type F = { geometry: { coordinates: number[] }; properties: Record<string, unknown> };
const THEMES = Object.keys(STYLE_META.themes);
const sign = (over: Partial<MapSigns["at"][number]> = {}): MapSigns["at"][number] =>
  ({ lon: -121.9, lat: 49.1, station: "08MH001", dir: "up", band: 3, river: "Chilliwack", day: "Fri", first: true, ...over });
const signs = (at: MapSigns["at"], only = false, theme = "light") => signData({ at, only }, theme).features as F[];
const drops = (steps: number[], z: number[] | null = steps.map(() => 7)) =>
  dropData({ lon: steps.map((_, i) => -120 - i), lat: steps.map(() => 50), stretch: steps.map((_, i) => i), z, steps: Uint8Array.from(steps) }, "light").features as F[];
const made = (theme: string) => new Set([...signImages(theme), ...warmthImages(theme), ...dropImages(theme)].map((i) => i.id));

describe("(T2198) the round arrows", () => {
  it("close up each gauge says its day, and the river's first one its name in the same label until the map names the rivers; far out nothing is said", () => {
    const [one, two] = signs([sign(), sign({ station: "B", first: false, day: "Sat" })]);
    expect([one!.properties.text, one!.properties.farText, one!.properties.named, one!.properties.order]).toEqual(["Fri", "", "Chilliwack Fri", 0]);
    expect([two!.properties.text, two!.properties.farText, two!.properties.named, two!.properties.order]).toEqual(["Sat", "", "Sat", 1]);
    // (T2211) a name is part of its own arrow's label: no layer writes one alone, which stood under another river's arrow
    expect(signLayers("light").map((l) => [l.id, l.layout["text-field"]])).toEqual([
      [SIGN_NEAR, ["step", ["zoom"], ["get", "named"], SIGN_NAME_UNTIL, ["get", "text"]]], [SIGN_FAR, ["get", "farText"]]]);
  });
  it("alone, one arrow a river with its name and day, near and far", () => {
    const got = signs([sign(), sign({ station: "B", first: false })], true);
    expect(got.map((f) => [f.properties.station, f.properties.farText, f.properties.text])).toEqual([["08MH001", "Chilliwack Fri", "Chilliwack Fri"]]);
  });
  it("none to show: no feature", () => {
    expect([signData(null, "light").features, signs([])]).toEqual([[], []]);
  });
  it("a far arrow's tap zooms in on its river; a tap that hit nothing goes nowhere", () => {
    expect([signTap([{ geometry: { type: "Point", coordinates: [-121, 49] } }]), signTap([])]).toEqual([{ lon: -121, lat: 49, zoom: 10.5 }, null]);
  });
  it("far and near never stand together, and far out it is the first of a river alone", () => {
    const by = Object.fromEntries(signLayers("light").map((l) => [l.id, l])) as Record<string, { minzoom?: number; maxzoom?: number; filter?: unknown }>;
    expect([by[SIGN_FAR]!.maxzoom, by[SIGN_FAR]!.filter]).toEqual([by[SIGN_NEAR]!.minzoom, ["==", ["get", "first"], true]]);
  });
});

describe("(T2198) the water's temperature", () => {
  it("a label is drawn from the zoom its gauge's own dot is drawn from, never alone", () => {
    const got = warmthData([{ lon: 0, lat: 0, c: 2, minz: 9, text: "2°", warm: 0 }], "light").features as F[];
    expect([got[0]!.properties.minz, (warmthLayers("light")[0] as { filter?: unknown }).filter, (gaugeLayers("light", {}, "paper") as { id: string; filter?: unknown }[]).find((l) => l.id === "gauge-dot")!.filter])
      .toEqual([9, ["<=", ["get", "minz"], ["zoom"]], ["<=", ["get", "minz"], ["zoom"]]]);
  });
  it("the warmest takes the room first, and its ground says how warm", () => {
    const got = warmthData([{ lon: 0, lat: 0, c: 7.2, minz: 7, text: "7°", warm: 0 }, { lon: 1, lat: 1, c: 21, minz: 9, text: "21°", warm: 2 }], "light").features as F[];
    expect(got.map((f) => [f.properties.text, f.properties.warm, f.properties.icon])).toEqual([["7°", 0, "t2195-light-warmth-0-2"], ["21°", 2, "t2195-light-warmth-2-3"]]);
    expect(got[1]!.properties.order as number).toBeLessThan(got[0]!.properties.order as number);
    expect(warmthData(null, "light").features).toEqual([]);
  });
});

describe("(T2198) the drops", () => {
  it("empty for clear and very clear water, half for stained, full for dirty; none where the clarity is not known", () => {
    expect(drops([0, 1, 2, 3, 255]).map((f) => [f.geometry.coordinates[0], f.properties.icon])).toEqual([
      [-120, "t2195-light-drop-1"], [-121, "t2195-light-drop-1"], [-122, "t2195-light-drop-2"], [-123, "t2195-light-drop-3"]]);
  });
  it("a large river's drop takes the room first, and a clear one only what the others leave", () => {
    const order = drops([1, 2, 3], [5, 10, 6]).map((f) => f.properties.order as number);
    expect(order[2]! < order[1]! && order[1]! < order[0]!).toBe(true);
  });
  it("a place whose river's first zoom nobody gave waits until the map draws every stream", () => {
    expect(drops([2], null)[0]!.properties.z).toBe(13);
  });
});

describe("(T2198) the images", () => {
  it("every image a mark can name is made, and no two in a theme look the same", () => {
    for (const theme of THEMES) {
      const have = made(theme);
      const named = [
        ...signs([-1, 0, 1, 2, 3, 4].flatMap((band) => (["up", "down"] as const).map((dir) => sign({ band, dir }))), false, theme).flatMap((f) => [f.properties.near, f.properties.far]),
        ...(warmthData(["7°", "18°", "-1°", "104°"].flatMap((text) => ([0, 1, 2] as const).map((warm) => ({ lon: 0, lat: 0, c: 1, minz: 4, text, warm }))), theme).features as F[]).map((f) => f.properties.icon),
        ...(dropData({ lon: [0, 0, 0], lat: [0, 0, 0], stretch: [0, 0, 0], z: null, steps: Uint8Array.of(1, 2, 3) }, theme).features as F[]).map((f) => f.properties.icon)];
      expect(named.filter((id) => !have.has(id as string))).toEqual([]);
      const looks = [...signImages(theme), ...dropImages(theme)].map((i) => `${i.width}:${Array.from(i.data).join()}`);
      expect(new Set(looks).size).toBe(looks.length);
    }
  });
});
