/**
 * (T1570, owner 2026-12-14 "A: grey others (Recommended)"; T1571 "Under the name (Recommended)") THE FACTS MAP'S LOOK AND KEY PLACE, a stream's:
 * the map is handed this stream lit (`highlight`), every other water grey (`focus`, dimmed selection) and the plain colouring (so the
 * browse map's rule colours never show in a card), the reach line stays; the Key stands UNDER the name box, in the name's column, with its
 * card below the chip (never the bottom-left); with no name box (the wide split) it keeps the bottom. The renderer is a stub.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Text, View } from "react-native";
import { mainStem, streamMapView, type WaterFactsOf } from "@app/core";
import type { StreamMapModel } from "@app/ui";
import { layersRoom, MINI_LAYERS_SIZE } from "./shell/MapLayersMini";
import { LIGHT } from "./theme";

type Stub = { highlight?: readonly number[]; focus?: boolean; selection?: string; modes?: unknown; info?: { reach?: unknown } };
vi.mock("./MiniMap", () => ({
  MiniMap: (p: Stub) => (
    <View><Text testID="mini-map">{JSON.stringify({ highlight: p.highlight, focus: p.focus, selection: p.selection, modes: p.modes, reach: !!p.info?.reach })}</Text></View>
  ),
}));
const { StreamPinnedMap } = await import("./info/StreamMapCard");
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

const map = () => JSON.parse(screen.getByTestId("mini-map").textContent!);

describe("(T1570) a stream's Facts map: this water lit, every other water grey", () => {
  it("the map is handed the stream's sections lit, focus with a dimmed selection, the plain colouring and the reach line", () => {
    render(<StreamPinnedMap model={model(ENGLISHMAN)} tiles={{} as never} theme="light" palette={LIGHT} width={360} name="Englishman River" />);
    expect(map()).toEqual({ highlight: [56957, 56958, 56959, 56960, 56961, 349], focus: true, selection: "dim",
                            modes: expect.objectContaining({ stream: "plain", lake: "plain" }), reach: true });
  });
});

describe("(T1571) a stream's Facts map: the Key under the name box", () => {
  it("with a name box the Key is in the name's column and its card opens under the chip", () => {
    render(<StreamPinnedMap model={model(ENGLISHMAN)} tiles={{} as never} theme="light" palette={LIGHT} width={360} name="Englishman River" />);
    const name = screen.getByTestId("stream-pinned-map-name"), key = screen.getByTestId("stream-pinned-map-map-key");
    expect(key.parentElement).toBe(name.parentElement!.parentElement);   // (T2050) the name in its own row, clear of the layers button
    fireEvent.click(screen.getByTestId("map-key-chip"));
    const card = screen.getByTestId("map-key-card");
    expect(key.contains(card)).toBe(true);
    // the chip first, the card after it (under it)
    const chip = screen.getByTestId("map-key-chip");
    expect(chip.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(key.textContent).toContain("salmon and steelhead");
  });
  // MUTATION: the name as wide as the map -> at the largest text it lay over the layers button (320 px: "Campbell River")
  it("(T2050) the name ends before the layers button", () => {
    render(<StreamPinnedMap model={model(ENGLISHMAN)} tiles={{} as never} theme="light" palette={LIGHT} width={320} name="Englishman River" />);
    const row = getComputedStyle(screen.getByTestId("stream-pinned-map-name").parentElement!);
    expect([row.paddingRight, row.width, layersRoom(false) - MINI_LAYERS_SIZE]).toEqual([`${layersRoom(false)}px`, "100%", 8]);
  });
  it("the Key is not at the bottom-left in the name's column case, and keeps the bottom without a name box", () => {
    render(<StreamPinnedMap model={model(ENGLISHMAN)} tiles={{} as never} theme="light" palette={LIGHT} width={360} name={null} />);
    const key = screen.getByTestId("stream-pinned-map-map-key");
    expect(screen.queryByTestId("stream-pinned-map-name")).toBeNull();
    expect(JSON.stringify(key.getAttribute("style"))).toContain("bottom");
  });
});
