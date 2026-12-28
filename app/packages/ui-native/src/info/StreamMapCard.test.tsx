/**
 * (T1332 M2 + R3) THE STREAM MAP CARD: Englishman River with its reach and its falls (the map handed the reach line and the
 * placed numbers, the key, the sentences, the list with the same numbers, the caption, the link), and a stream with
 * nothing to place (no map, the words and the list alone). The map renderer is replaced by a line saying what it was
 * handed (no WebGL in jsdom). Whole strings (AGENTS 33).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Text, View } from "react-native";
import { infoMapLock, mainStem, streamMapView, type WaterFactsOf } from "@app/core";
import { WindowWidthContext, type StreamMapModel } from "@app/ui";
import { LIGHT } from "../theme";
import { MapGroundProvider } from "../shell/MapGround";

vi.mock("../MiniMap", () => ({
  MiniMap: (p: { info?: unknown; waterLine?: { sections: readonly number[]; box?: unknown }; height?: number; bare?: boolean; creditsChip?: boolean; onError?: (e: Error, asksAgain?: boolean) => void; onWhole?: () => void; lockTo?: unknown; zoomControls?: boolean }) => (
    <View><Text testID="mini-map">{JSON.stringify({ info: p.info, water: p.waterLine?.sections, box: p.waterLine?.box, height: p.height, bare: p.bare, chip: p.creditsChip })}</Text>
      <Text testID="mini-map-lock">{JSON.stringify(p.lockTo ?? null)}</Text>
      <Text testID="mini-map-zoom">{String(p.zoomControls)}</Text>
      <Text testID="mini-map-fail" onPress={() => p.onError?.(new Error("info marks: lines refused"))}>fail</Text>
      <Text testID="mini-map-lost" onPress={() => p.onError?.(new Error("a tile did not come"), true)}>lost</Text>
      <Text testID="mini-map-whole" onPress={() => p.onWhole?.()}>whole</Text></View>
  ),
}));
// (W46) the card's map failures are REPORTED (`mapError`, recorded here) and said
const reported = vi.hoisted(() => [] as string[]);
vi.mock("@app/ui", async (orig) => ({ ...(await orig<typeof import("@app/ui")>()), mapError: (e: Error) => { reported.push(e.message); } }));
const { StreamMapCard, StreamPinnedMap } = await import("./StreamMapCard");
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

describe("(T1687) the pinned map's small Layers button", () => {
  it("stands under + and − wherever the map has them (a computer), at the top where it has none (a phone)", () => {
    const at = (width: number) => {
      render(<WindowWidthContext.Provider value={width}><MapGroundProvider value={{ open: () => {} } as never}>
        <StreamPinnedMap model={model(ENGLISHMAN)} tiles={{} as never} theme="light" palette={LIGHT} width={360} /></MapGroundProvider></WindowWidthContext.Provider>);
      const got = [screen.getByTestId("mini-map-zoom").textContent, getComputedStyle(screen.getByTestId("stream-pinned-map-layers")).top];
      cleanup();
      return got;
    };
    expect([at(1366), at(390)]).toEqual([["true", "107px"], ["false", "16px"]]);
  });
});

describe("(T1332) the stream map card", () => {
  it("Englishman River: the map handed the reach and the numbers; the key, the sentences, the list, the caption, the link", () => {
    render(<StreamMapCard model={model(ENGLISHMAN)} tiles={{} as never} theme="light" palette={LIGHT} />);
    const map = JSON.parse(screen.getByTestId("mini-map").textContent!);
    expect(map.height).toBe(220);
    expect(map.bare).toBe(true);
    expect(map.chip).toBe(true);
    expect(map.water).toEqual([56957, 56958, 56959, 56960, 56961, 349]);
    expect(map.box).toEqual([-124.6, 49.2, -124.26, 49.33]);   // (T1742) where the map reads those sections' line
    expect(map.info.key).toBe("2855:1");
    expect(map.info.access).toBeNull();
    expect(map.info.reach.dark).toEqual([56957, 56958, 56959, 56960]);
    expect(map.info.reach.pieces.map((p: { sid: number; shade: string }) => `${p.sid}:${p.shade}`)).toEqual(["56961:dark", "56961:light"]);
    expect(map.info.marks.map((m: { n: number; at: { sid: number } }) => `${m.n}@${m.at.sid}`)).toEqual(["1@56961", "2@56961", "3@56961"]);
    expect(screen.getByTestId("stream-map-card-map").getAttribute("aria-label"))
      .toBe("Map of this river: how far sea-run fish swim up, and what is along it");
    expect(screen.getByTestId("stream-map-card-key").textContent).toBe("salmon and steelheadsteelhead only");
    // (owner 2026-11-30 "B: a small table", plain English) a row per fish, MODELLED on the heading; the dam in short sentences
    expect(screen.getByTestId("stream-map-card-words").textContent).toBe(
      "How far fish can swim upEstimateSalmonUp to 16.1 kmSteelheadUp to 33.6 km"
      + "There is a dam on this river. Fish may not get past the dam. The app's fish map does not include dams.");
    expect(screen.getByTestId("stream-along-1").getAttribute("aria-label")).toBe("1. 15.7 km from the mouth: Englishman River Falls.");
    expect(screen.getByTestId("stream-map-card-along").textContent).toBe(
      "Along the riverkm from the mouth1Englishman River Falls15.72Little Qualicum Falls †9 m high16.13Fishway16.2"
      + "Some fishways may be missing from this list. † © OpenStreetMap contributors.");
    // (T1372 19) the mid-page "Open on the Info map" row is gone: the Map view and the split already show it
    expect(screen.queryByTestId("stream-map-card-open")).toBeNull();
  });

  it("nothing placed (no stem measured): no map and no key; the words and the list alone, no link without a way there", () => {
    render(<StreamMapCard model={model(ENGLISHMAN, null)} tiles={{} as never} theme="light" palette={LIGHT} />);
    expect(screen.queryByTestId("mini-map")).toBeNull();
    expect(screen.queryByTestId("stream-map-card-key")).toBeNull();
    expect(screen.getByTestId("stream-map-card-reach-Salmon").textContent).toBe("SalmonUp to 16.1 km");
    expect(screen.getByTestId("stream-along-1").textContent).toBe("1Englishman River Falls15.7");
    expect(screen.queryByTestId("stream-map-card-open")).toBeNull();
  });

  it("no tiles (no map to draw on): the words and the list still", () => {
    render(<StreamMapCard model={model(ENGLISHMAN)} theme="dark" palette={LIGHT} />);
    expect(screen.queryByTestId("mini-map")).toBeNull();
    expect(screen.getByTestId("stream-along-3")).toBeTruthy();
  });

  it("a creek with only a dam listed and no reach answer: the list and its caption, no sentences, no map", () => {
    render(<StreamMapCard model={model(facts({ stream: { ...RIVER, size_word: "small creek" }, dams: [{ km: 0.4, name: "Weir", height_m: 2 }] }), null)}
                          tiles={{} as never} theme="light" palette={LIGHT} />);
    expect(screen.queryByTestId("mini-map")).toBeNull();
    expect(screen.queryByTestId("stream-map-card-words")).toBeNull();
    expect(screen.getByTestId("stream-along-1").textContent).toBe("1Weirdam, 2 m high0.4");
  });
});

describe("(T1332 review, W46) a failure of the card's map", () => {
  it("is reported and said under the map; the words and the list stay", () => {
    reported.length = 0;
    render(<StreamMapCard model={model(ENGLISHMAN)} tiles={{} as never} theme="light" palette={LIGHT} />);
    expect(screen.queryByTestId("stream-map-card-map-failed")).toBeNull();
    fireEvent.click(screen.getByTestId("mini-map-fail"));
    expect(screen.getByTestId("stream-map-card-map-failed").textContent).toBe("Part of this map could not be drawn. That is a fault, not missing data.");
    expect(reported).toEqual(["info marks: lines refused"]);
    expect(screen.getByTestId("stream-map-card-along")).toBeTruthy();
  });

  it("(T1825) goes when what was lost has come; a failure that does not mend stays", () => {
    render(<StreamMapCard model={model(ENGLISHMAN)} tiles={{} as never} theme="light" palette={LIGHT} />);
    fireEvent.click(screen.getByTestId("mini-map-lost"));
    expect(screen.queryByTestId("stream-map-card-map-failed")).not.toBeNull();
    fireEvent.click(screen.getByTestId("mini-map-whole"));
    expect(screen.queryByTestId("stream-map-card-map-failed")).toBeNull();
    fireEvent.click(screen.getByTestId("mini-map-fail"));
    fireEvent.click(screen.getByTestId("mini-map-whole"));
    expect(screen.queryByTestId("stream-map-card-map-failed")).not.toBeNull();
  });
});

describe("(T1332, owner) the card's map is held to its water", () => {
  it("handed core's lock for its water's box, framed as the card frames it (340 x 220, 28 px in, at most z15)", () => {
    render(<StreamMapCard model={model(ENGLISHMAN)} tiles={{} as never} theme="light" palette={LIGHT} />);
    expect(JSON.parse(screen.getByTestId("mini-map-lock").textContent!)).toEqual(infoMapLock([-124.6, 49.2, -124.26, 49.33], { maxZoom: 15, width: 340, height: 220, pad: 28 }));
  });
});
