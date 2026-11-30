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
import type { StreamMapModel } from "@app/ui";
import { LIGHT } from "../theme";

vi.mock("../MiniMap", () => ({
  MiniMap: (p: { info?: unknown; waterLine?: { sections: readonly number[] }; height?: number; bare?: boolean; creditsChip?: boolean; onError?: (e: Error) => void; lockTo?: unknown }) => (
    <View><Text testID="mini-map">{JSON.stringify({ info: p.info, water: p.waterLine?.sections, height: p.height, bare: p.bare, chip: p.creditsChip })}</Text>
      <Text testID="mini-map-lock">{JSON.stringify(p.lockTo ?? null)}</Text>
      <Text testID="mini-map-fail" onPress={() => p.onError?.(new Error("info marks: lines refused"))}>fail</Text></View>
  ),
}));
// (W46) the card's map failures are REPORTED (`mapError`, recorded here) and said
const reported = vi.hoisted(() => [] as string[]);
vi.mock("@app/ui", async (orig) => ({ ...(await orig<typeof import("@app/ui")>()), mapError: (e: Error) => { reported.push(e.message); } }));
const { StreamMapCard } = await import("./StreamMapCard");
afterEach(cleanup);

const facts = (over: Partial<WaterFactsOf>): WaterFactsOf => ({
  species: [], reach: null, falls: [], dams: [], rapids: [], stream: null, stream_lakes: [], lake: null, access: null,
  access_osm: null, falls_osm: [], fishways: [], access_points: [], ...over });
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
  ({ view: streamMapView(f, { stem, lakeName: () => null })!, stem, box: [-124.6, 49.2, -124.26, 49.33], key: "2855:1" });

describe("(T1332) the stream map card", () => {
  it("Englishman River: the map handed the reach and the numbers; the key, the sentences, the list, the caption, the link", () => {
    const opened: string[] = [];
    render(<StreamMapCard model={model(ENGLISHMAN)} tiles={{} as never} theme="light" palette={LIGHT} onOpen={() => opened.push("info")} />);
    const map = JSON.parse(screen.getByTestId("mini-map").textContent!);
    expect(map.height).toBe(220);
    expect(map.bare).toBe(true);
    expect(map.chip).toBe(true);
    expect(map.water).toEqual([56957, 56958, 56959, 56960, 56961, 349]);
    expect(map.info.key).toBe("2855:1");
    expect(map.info.access).toBeNull();
    expect(map.info.reach.dark).toEqual([56957, 56958, 56959, 56960]);
    expect(map.info.reach.pieces.map((p: { sid: number; shade: string }) => `${p.sid}:${p.shade}`)).toEqual(["56961:dark", "56961:light"]);
    expect(map.info.marks.map((m: { n: number; at: { sid: number } }) => `${m.n}@${m.at.sid}`)).toEqual(["1@56961", "2@56961", "3@56961"]);
    expect(screen.getByTestId("stream-map-card-map").getAttribute("aria-label"))
      .toBe("Map of this river: how far sea-run fish get up, and what is along it");
    expect(screen.getByTestId("stream-map-card-key").textContent).toBe("salmon and steelheadsteelhead onlyModelled");
    expect(screen.getByTestId("stream-map-card-words").textContent).toBe(
      "Salmon can reach the lower 16.1 km.Steelhead can reach the lower 33.6 km."
      + "A dam stands on the way up; the model counts only natural barriers."
      + "Reach is modelled from known barriers, not fish counted.");
    expect(screen.getByTestId("stream-along-1").getAttribute("aria-label")).toBe("1. 15.7 km from the mouth: Englishman River Falls, falls.");
    expect(screen.getByTestId("stream-along-1").textContent).toBe("1Englishman River Falls15.7 km · falls");
    expect(screen.getByTestId("stream-along-2").textContent).toBe("2Little Qualicum Falls †16.1 km · 9 m high");
    expect(screen.getByTestId("stream-along-3").textContent).toBe("3Fishway16.2 km");
    expect(screen.getByTestId("stream-map-card-caption").textContent)
      .toBe("Distance from the mouth along the main stem. Fishways: not a complete list. † © OpenStreetMap contributors.");
    expect(screen.getByTestId("stream-map-card-open").textContent).toBe("Open on the Info mapThe whole river on the big map, with its fish runs");
    fireEvent.click(screen.getByTestId("stream-map-card-open"));
    expect(opened).toEqual(["info"]);
  });

  it("nothing placed (no stem measured): no map and no key; the words and the list alone, no link without a way there", () => {
    render(<StreamMapCard model={model(ENGLISHMAN, null)} tiles={{} as never} theme="light" palette={LIGHT} />);
    expect(screen.queryByTestId("mini-map")).toBeNull();
    expect(screen.queryByTestId("stream-map-card-key")).toBeNull();
    expect(screen.getByTestId("stream-map-card-words").textContent).toContain("Salmon can reach the lower 16.1 km.");
    expect(screen.getByTestId("stream-along-1").textContent).toBe("1Englishman River Falls15.7 km · falls");
    expect(screen.queryByTestId("stream-map-card-open")).toBeNull();
  });

  it("no tiles (no map to draw on): the words and the list still", () => {
    render(<StreamMapCard model={model(ENGLISHMAN)} theme="dark" palette={LIGHT} />);
    expect(screen.queryByTestId("mini-map")).toBeNull();
    expect(screen.getByTestId("stream-along-3")).toBeTruthy();
  });

  it("a creek with only a dam listed and no reach answer: the list and its caption, no sentences, no map", () => {
    render(<StreamMapCard model={model(facts({ stream: { ...RIVER, size_word: "small creek" }, dams: [{ km: 0.4, name: "Weir", height_m: 2 }] }), null)}
                          tiles={{} as never} theme="light" palette={LIGHT} onOpen={() => undefined} />);
    expect(screen.queryByTestId("mini-map")).toBeNull();
    expect(screen.queryByTestId("stream-map-card-words")).toBeNull();
    expect(screen.getByTestId("stream-along-1").textContent).toBe("1Dam: Weir0.4 km · 2 m high");
    expect(screen.getByTestId("stream-map-card-open").textContent).toBe("Open on the Info mapThe whole creek on the big map, with its fish runs");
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
});

describe("(T1332, owner) the card's map is held to its water", () => {
  it("handed core's lock for its water's box, framed as the card frames it (340 x 220, 28 px in, at most z15)", () => {
    render(<StreamMapCard model={model(ENGLISHMAN)} tiles={{} as never} theme="light" palette={LIGHT} />);
    expect(JSON.parse(screen.getByTestId("mini-map-lock").textContent!)).toEqual(infoMapLock([-124.6, 49.2, -124.26, 49.33], { maxZoom: 15, width: 340, height: 220, pad: 28 }));
  });
});
