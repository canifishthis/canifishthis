/**
 * (T1332 M2 + R3, T2197) A STREAM'S MAP AND ITS "ALONG THE RIVER" CARD: Englishman River with its reach and its falls (the map handed the reach line and the placed numbers,
 * the list with the same numbers, the caption), and a stream with nothing to place. The map renderer is replaced by a line saying what it was handed (no WebGL in
 * jsdom). Whole strings (AGENTS 33).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Text, View } from "react-native";
import { infoMapLock, mainStem, riverLine, streamMapView, type WaterFactsOf } from "@app/core";
import type { StreamMapModel } from "@app/ui";
import { LIGHT } from "../theme";
import { MapGroundProvider } from "../shell/MapGround";

vi.mock("../MiniMap", () => ({
  MiniMap: (p: { info?: unknown; waterLine?: { sections: readonly number[]; box?: unknown }; height?: number; bare?: boolean; creditsChip?: boolean; onError?: (e: Error, asksAgain?: boolean) => void; onWhole?: () => void; onClosedLand?: (d: boolean) => void; lockTo?: unknown; zoomControls?: boolean }) => (
    <View><Text testID="mini-map">{JSON.stringify({ info: p.info, water: p.waterLine?.sections, box: p.waterLine?.box, height: p.height, bare: p.bare, chip: p.creditsChip })}</Text>
      <Text testID="mini-map-lock">{JSON.stringify(p.lockTo ?? null)}</Text>
      <Text testID="mini-map-zoom">{String(p.zoomControls)}</Text>
      <Text testID="mini-map-fail" onPress={() => p.onError?.(new Error("info marks: lines refused"))}>fail</Text>
      <Text testID="mini-map-lost" onPress={() => p.onError?.(new Error("a tile did not come"), true)}>lost</Text>
      <Text testID="mini-map-whole" onPress={() => p.onWhole?.()}>whole</Text>
      <Text testID="mini-map-closed" onPress={() => p.onClosedLand?.(true)}>closed</Text><Text testID="mini-map-clear" onPress={() => p.onClosedLand?.(false)}>clear</Text></View>
  ),
}));
// (W46) the card's map failures are REPORTED (`mapError`, recorded here) and said
const reported = vi.hoisted(() => [] as string[]);
vi.mock("@app/ui", async (orig) => ({ ...(await orig<typeof import("@app/ui")>()), mapError: (e: Error) => { reported.push(e.message); } }));
const { StreamPinnedMap } = await import("./StreamPinnedMap");
const { RiverCard } = await import("./RiverCard");
afterEach(cleanup);

const facts = (over: Partial<WaterFactsOf>): WaterFactsOf => ({
  species: [], reach: null, falls: [], dams: [], rapids: [], stream: null, stream_lakes: [], lake: null, access: null,
  access_osm: null, falls_osm: [], fishways: [], access_points: [], park_near: null, ...over });
const STEM = mainStem([
  { sid: 56957, blk: 1, from: 0, to: 1334, length: 1334 }, { sid: 56958, blk: 1, from: 1334, to: 4306, length: 2972 },
  { sid: 56959, blk: 1, from: 4306, to: 15599, length: 11293 }, { sid: 56960, blk: 1, from: 15599, to: 15699, length: 100 },
  { sid: 56961, blk: 1, from: 15699, to: 39231, length: 23532 }, { sid: 349, blk: 2, from: 0, to: 900, length: 900 },
]);
const RIVER: NonNullable<WaterFactsOf["stream"]> = { size_word: "river", order: 5, length: 39.9, drainage: null, mouth_elev: 1, source_rise: 600, aug_temp_mouth: null,
                aug_temp_warmest: null };
const ENGLISHMAN = facts({
  stream: RIVER,
  reach: { salmon: "lower", salmon_km: 16.1, salmon_dam_below: false, steelhead: "lower", steelhead_km: 33.6, steelhead_dam_below: true },
  falls: [{ km: 15.7, name: "Englishman River Falls", height_m: null }],
  falls_osm: [{ km: 16.1, name: "Little Qualicum Falls", height_m: 9 }],
  fishways: [{ km: 16.2, name: null }],
});
const model = (f: WaterFactsOf, stem = STEM): StreamMapModel =>
  ({ view: streamMapView(f, { stem, lakeName: () => null, units: "metric" })!, stem, box: [-124.6, 49.2, -124.26, 49.33], key: "2855:1" });

describe("the pinned map's own bar (jasij 2027-01-02)", () => {
  it("Map and Satellite choose the ground of the app's maps; the reach's colours are named on the big map (under the small one the river's card says it)", () => {
    const choose = vi.fn();
    render(<MapGroundProvider value={{ satellite: false, choose } as never}><StreamPinnedMap model={model(ENGLISHMAN)} tiles={{} as never} theme="light" palette={LIGHT} width={360} page={700} /></MapGroundProvider>);
    expect(screen.getAllByRole("radio").map((r) => [r.textContent, r.getAttribute("aria-checked")])).toEqual([["Map", "true"], ["Satellite", "false"]]);
    expect(screen.queryByTestId("facts-map-keys")).toBeNull();
    fireEvent.click(screen.getByTestId("facts-map-big"));
    expect(screen.getByTestId("facts-map-keys").textContent).toBe("Salmon and steelheadSteelhead only");
    fireEvent.click(screen.getByTestId("facts-map-satellite"));
    fireEvent.click(screen.getByTestId("facts-map-map"));
    expect(choose.mock.calls).toEqual([[true], [false]]);
  });
});

const pinned = (f = ENGLISHMAN, stem = STEM, most: number | null = null) => render(<StreamPinnedMap model={model(f, stem)} tiles={{} as never} theme="light" palette={LIGHT} width={360} page={700} most={most} />);

describe("(T1332) the stream's map", () => {
  it("(T2211) red hatched land is named under the map while some is in view, and only then", () => {
    pinned();
    expect(screen.queryByTestId("closed-land-key")).toBeNull();
    fireEvent.click(screen.getByTestId("mini-map-closed"));
    expect(screen.getByTestId("facts-map-keys").textContent).toBe("No entry or no fishing");
    fireEvent.click(screen.getByTestId("mini-map-clear"));
    expect(screen.queryByTestId("facts-map-keys")).toBeNull();
  });
  it("(T2214) on a small phone the room of that row is kept from the start: the map's height never moves for it, and the two stay within the most", () => {
    pinned(ENGLISHMAN, STEM, 227);
    const height = () => JSON.parse(screen.getByTestId("mini-map").textContent!).height;
    const before = height();
    expect(before).toBe(179);   // 227 less a row of 48. MUTATION: leave the closed land's row out of the key's height -> 227, and 275 with the row
    fireEvent.click(screen.getByTestId("mini-map-closed"));
    expect(height()).toBe(before);
  });
  it("Englishman River: the map handed the reach and the numbers, and held to its water", () => {
    pinned();
    const map = JSON.parse(screen.getByTestId("mini-map").textContent!);
    expect([map.bare, map.chip, map.water, map.box]).toEqual([true, true, [56957, 56958, 56959, 56960, 56961, 349], [-124.6, 49.2, -124.26, 49.33]]);
    expect([map.info.key, map.info.access, map.info.reach.dark]).toEqual(["2855:1", null, [56957, 56958, 56959, 56960]]);
    expect(map.info.reach.pieces.map((p: { sid: number; shade: string }) => `${p.sid}:${p.shade}`)).toEqual(["56961:dark", "56961:light"]);
    expect(map.info.marks.map((m: { n: number; at: { sid: number } }) => `${m.n}@${m.at.sid}`)).toEqual(["1@56961", "2@56961", "3@56961"]);
    expect(screen.getByLabelText("Map of this river: how far sea-run fish swim up, and what is along it")).toBeTruthy();
    expect(JSON.parse(screen.getByTestId("mini-map-lock").textContent!)).toEqual(infoMapLock([-124.6, 49.2, -124.26, 49.33], { maxZoom: 15, width: 360, height: 320, pad: 90 }));
  });
  it("nothing placed (no stem measured): no map", () => {
    pinned(ENGLISHMAN, null);
    expect(screen.queryByTestId("stream-pinned-map")).toBeNull();
  });
  it("the corner button grows it to the page's height with a card a place, and the same button makes it small again", () => {
    pinned();
    const height = () => JSON.parse(screen.getByTestId("mini-map").textContent!).height, small = height(), button = () => screen.getByTestId("facts-map-big");
    expect([small, button().getAttribute("aria-label"), screen.queryByTestId("facts-map-places")]).toEqual([320, "Bigger map", null]);
    fireEvent.click(button());
    expect([height(), button().getAttribute("aria-label")]).toEqual([700, "Close the map"]);
    fireEvent.click(button());
    expect([height(), button().getAttribute("aria-label")]).toEqual([small, "Bigger map"]);
  });
});

describe("(T2197) a place asked for by the page", () => {
  const at = (go: { n: number; tick: number } | null, over: { low?: boolean; key?: string } = {}) =>
    <StreamPinnedMap key={over.key} low={over.low} go={go} model={model(ENGLISHMAN)} tiles={{} as never} theme="light" palette={LIGHT} width={360} page={700} />;
  const height = () => JSON.parse(screen.getByTestId("mini-map").textContent!).height;
  it("grows the map once a press: a map drawn anew (the phone turned) does not open by itself", () => {
    const { rerender } = render(at(null));
    rerender(at({ n: 2, tick: 1 }));
    expect(height()).toBe(700);
    fireEvent.click(screen.getByTestId("facts-map-big"));
    rerender(at({ n: 2, tick: 1 }, { key: "turned" }));
    expect(height()).toBe(320);
    rerender(at({ n: 2, tick: 2 }, { key: "turned" }));
    expect(height()).toBe(700);
  });
  it("in a low window the map has no corner button, so it never grows", () => {
    const { rerender } = render(at(null, { low: true }));
    const small = height();
    rerender(at({ n: 2, tick: 1 }, { low: true }));
    expect([height(), screen.queryByTestId("facts-map-big")]).toEqual([small, null]);
  });
});

describe("(T1332 review, W46) a failure of the map", () => {
  it("is reported and said under the map; (T1825) it goes when what was lost has come, a failure that does not mend stays", () => {
    reported.length = 0;
    pinned();
    const said = () => screen.queryByTestId("stream-pinned-map-failed")?.textContent ?? null, press = (id: string) => fireEvent.click(screen.getByTestId(`mini-map-${id}`));
    expect(said()).toBeNull();
    press("lost"); expect(said()).not.toBeNull();
    press("whole"); expect(said()).toBeNull();
    press("fail"); press("whole");
    expect(said()).toBe("Part of this map could not be drawn. That is a fault, not missing data.");
    expect(reported).toContain("info marks: lines refused");
  });
});

describe("(T2197) along the river", () => {
  const card = (f: WaterFactsOf, onGo: ((n: number) => void) | null = null) => { const { view } = model(f); return render(<RiverCard view={view} line={riverLine(f, view)} theme="light" palette={LIGHT} onGo={onGo} />); };
  it("from the mouth to the source, the fish's line over the first thing past it, the caption and the dam's sentences", () => {
    card(ENGLISHMAN);
    expect(screen.getByTestId("facts-river").textContent).toBe(
      "Along the riverkm from the mouthMouth1Englishman River Falls15.72Little Qualicum Falls †9 m high16.13Fishway16.2"
      + "Salmon: up to 16.1 kmSteelhead: up to 33.6 kmEstimateSource"
      + "Some fishways may be missing from this list. † © OpenStreetMap contributors."
      + "There is a dam on this river. Fish may not get past the dam. The app's fish map does not include dams.");
    expect(screen.getByTestId("stream-along-1").getAttribute("aria-label")).toBe("1. 15.7 km from the mouth: Englishman River Falls.");
  });
  it("a place is a press only where there is a map to show it on", () => {
    const go = vi.fn();
    card(ENGLISHMAN, go);
    fireEvent.click(screen.getByTestId("stream-along-2"));
    expect([go.mock.calls, screen.getByTestId("stream-along-2").getAttribute("role")]).toEqual([[[2]], "button"]);
    cleanup(); card(ENGLISHMAN);
    expect(screen.getByTestId("stream-along-2").getAttribute("role")).not.toBe("button");
  });
  it("a long list shows its first places, and All shows the rest with the source and the caption", () => {
    card(facts({ stream: RIVER, falls: [1, 2, 3, 4, 5, 6, 7].map((km) => ({ km, name: `Falls ${km}`, height_m: null })) }));
    const n = () => screen.getAllByTestId(/^stream-along-/).length;
    expect([n(), screen.getByTestId("facts-river-all").textContent, screen.queryByTestId("facts-river-caption")]).toEqual([4, "All 7", null]);
    fireEvent.click(screen.getByTestId("facts-river-all"));
    expect([n(), screen.queryByTestId("facts-river-all"), screen.queryByTestId("facts-river-caption") !== null]).toEqual([7, null, true]);
  });
  it("a creek with only a dam listed and no reach answer: no line for the fish", () => {
    card(facts({ stream: { ...RIVER, size_word: "small creek" }, dams: [{ km: 0.4, name: "Weir", height_m: 2 }] }));
    expect([screen.queryByTestId("facts-river-reach"), screen.getByTestId("stream-along-1").textContent]).toEqual([null, "1Weirdam, 2 m high0.4"]);
  });
});
