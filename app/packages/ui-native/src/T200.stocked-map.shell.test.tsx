/**
 * (T200) THE FACTS MAP'S STOCKED SEGMENT, through the real Shell: drawn only once a stocking feed that lists lakes is read; choosing it hands the
 * map the lakes' colour and their badges and opens its key; with no feed the picker is as it was. The map itself is a line saying what it was handed.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Pressable, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { decodeLakeFacts, parseStockingFeed, STOCKING_FEED_FORMAT, type LakeFacts, type PaintDoc, type RunsDoc, type StatusIndex,
         MAP_KEY, parseRunTimingIndex, RunTimingFacts, type StockingFeed } from "@app/core";
import { parseManifest, type RunTimingSource } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { HOME, type PairingInput, type StatusSource } from "@app/ui";
import { LIGHT } from "./theme";

const HANDLES = [0xd7, 0x68, 0xd6, 0xe1, 0x35, 0xe6, 0x2b, 0x99];
const H = "d768d6e135e62b99";
/** lakes/2 as the pipeline's writer makes it: two digitised lakes, no stocking. */
const FILE = decodeLakeFacts(Uint8Array.from([0x42, 0x43, 0x4c, 0x4b, 2, ...HANDLES, 0, 2, 12, 2, 0, 0, 0, 0, 3, 2, 0, 0, 0, 0]), H);

type Stub = { fit?: unknown; onPressFeature?: (l: string, id: number) => void; view?: string; groups?: Record<string, boolean>; modes?: { stream: string; lake: string }; lakes?: { facts: LakeFacts; day: number } | null; stocked?: unknown; charts?: unknown; lookKey?: string; onLookDrawn?: (k: string) => void; onMoved?: (at: { lat: number; lon: number; zoom: number; bounds?: readonly [number, number, number, number] }) => void };
vi.mock("./MapScreen", async () => {
  // (T566) a map says the look it was handed is drawn (MapProps.onLookDrawn): the key under it follows that word
  const { useEffect } = await import("react");
  const Drawn = ({ k, on }: { k?: string; on?: (k: string) => void }) => { useEffect(() => { if (k !== undefined) on?.(k); }, [k, on]); return null; };
  return {
    MapScreen: (p: Stub) =>
      <View>
        <Drawn k={p.lookKey} on={p.onLookDrawn} />
        <Text testID="map-modes">{`${p.modes?.stream} ${p.modes?.lake}`}</Text>
        <Text testID="map-look">{JSON.stringify({ view: p.view, modes: p.modes, groups: p.groups })}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="tap the map" onPress={() => { void p.onPressFeature?.("streams", 15); }}><Text>map</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="zoom in" onPress={() => p.onMoved?.({ lat: 50, lon: -120, zoom: 8 })}><Text>in</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="zoom close" onPress={() => p.onMoved?.({ lat: 50, lon: -120, zoom: 11 })}><Text>close</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="pan off" onPress={() => p.onMoved?.({ lat: 50, lon: -120, zoom: 10, bounds: [-120.2, 49.8, -119.8, 50.2] })}><Text>pan</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="zoom out" onPress={() => p.onMoved?.({ lat: 50, lon: -120, zoom: 7.9 })}><Text>out</Text></Pressable>
        <Text testID="map-fit">{JSON.stringify(p.fit ?? null)}</Text>
        <Text testID="map-stocked">{JSON.stringify(p.stocked ?? null)}</Text>
        <Text testID="map-charts">{JSON.stringify(p.charts ?? null)}</Text>
        <Text testID="map-lakes">{p.lakes ? `${p.lakes.facts.surveyed} surveyed, ${p.lakes.facts.stocked} stocked` : "no lakes"}</Text>
      </View>,
  };
});
vi.mock("./FishSpinner", () => ({ FishSpinner: () => null }));
vi.mock("./MiniMap", () => ({ MiniMap: () => null }));   // (T1297) the card's pinned map: no WebGL in jsdom
const { Shell } = await import("./Shell");

const SLOTS = ["Chinook", "Chum", "Coho", "Pink (even)", "Pink (odd)", "Sockeye", "Steelhead"];
const hex = (ps: number[]) => ps.reduce((h, p) => h | (1n << BigInt(p)), 0n).toString(16).padStart(19, "0");
const RUNS: RunsDoc = {
  format: "runtiming-runs/1", slots: SLOTS, default: 6, relations: ["spawning", "passage", "observed"],
  relation_words: { spawning: "s", passage: "p", observed: "o" },
  sources: { psf: { credit: "PSF", title: "t", dataset: "d", updated: null, fetched: null, terms: "t", url: "u" } },
  runs: [{ id: "psf:1", src: "psf", sp: "Steelhead", slot: 6, name: "Chilliwack Winter", label: "winter", months: 0, pentads: hex([56, 57, 58, 59]) }],
};
const PAINT: PaintDoc = { format: "runtiming-paint/1", section_handles: H, tile_version: `${H}.aaa`, runs_sha256: "s",
  profiles: [{ r: [0], s: 0, m: [] }], sid: [15], p: [0], km: [0], basins: { ids: [], m: [] } };
const RT_INDEX = parseRunTimingIndex({ format: "runtiming-index/1", built_at: "2026-10-29T00:00:00Z", section_handles: H,
  tile_version: `${H}.aaa`, sources: {}, files: { runs: { url: "r", bytes: 1, sha256: "s" }, paint: { url: "p", bytes: 1, sha256: "q" } } })!;
const FEED: RunTimingSource = { latest: async () => ({ facts: new RunTimingFacts(RT_INDEX, RUNS, PAINT), from: "live" }) };

const INDEX = { handles: H, reachDigest: "", sections: 0, waters: 0, profiles: 0, codeOn: () => "base",
                profileOf: () => null, profileCodeOn: () => "base", waterCodeOn: () => "base" } as unknown as StatusIndex;
const STATUS: StatusSource = { key: "t200-depth-status", load: async () => INDEX };
const PAIRING: PairingInput = {
  kind: "release",
  manifest: parseManifest({
    format: "app-manifest/2", data_release: "r-t200d",
    tiles: { compatible: [`${H}.*`], assets: null, mask: null,
             current: { id: `${H}.aaa`, url: `tiles/${H}.aaa/atlas.pmtiles`, bytes: 1, sha256: "x" } },
    basemap: null, files: {}, regulations: { valid_until: null, versions: null },
  }),
  held: { tiles: null, basemap: null, release: "r-1", files: {} },
};

beforeAll(() => {
  Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
  Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: 844 });
});
afterEach(cleanup);
afterAll(() => vi.restoreAllMocks());

const STOCKED = parseStockingFeed({ format: STOCKING_FEED_FORMAT, checkedAt: "2026-12-24T15:05:00Z", newest: "2026-12-07", lakes: {
  "wbk:1": { rows: [["2026-12-07", "RB", "Catchable 1yo", 845, 260, "2026-12-08"]] },
  "wbk:2": { called: "Allen Meadows", rows: [["2024-05-02", "RB", "Fry", 500, 1, "2026-12-22"]] } } });
const CHARTS = { kept: () => null, url: (f: string) => f, lost: () => false,
                 latest: async () => ({ format: "depth-charts/1", packs: new Map(), lakes: new Map([["wbk:1", []], ["wbk:2", []], ["wbk:9", []]]) }) } as never;
const settle = () => act(async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); });

async function mount(feed: StockingFeed | null, broken = false) {
  const asked = { places: 0 };
  const source = { ...makeFixtureSource(), lakeFacts: async () => FILE, waterPlaces: async () => { asked.places += 1; if (broken) throw new Error("no such table"); return new Map<string, unknown>([
    ["wbk:1", { sections: [12, 13], at: { lat: 50.5, lon: -120.5, sid: 12 } }], ["wbk:2", { sections: [15], at: { lat: 49, lon: -123, sid: 15 } }],
    ...(broken ? [] : [["wbk:9", { sections: [99], at: { lat: 52, lon: -125, sid: 99 } }] as const])]) as never; } };
  render(
    <GestureHandlerRootView>
      <Shell source={source} palette={LIGHT} theme="light" themeName="light" onTheme={() => {}}
             tiles={{ atlas: "a", basemap: "b" } as never} initialRoute={HOME} status={STATUS} pairing={PAIRING}
             depthCharts={CHARTS} runTiming={FEED} stocking={{ kept: () => null, latest: async () => feed, lost: () => false }} />
    </GestureHandlerRootView>);
  await settle();
  act(() => { fireEvent.click(screen.getByRole("tab", { name: "Facts" })); });
  await waitFor(() => expect(screen.getByRole("radio", { name: /^Depth/ }).getAttribute("aria-disabled")).not.toBe("true"));
  return asked;
}
const names = () => within(screen.getByTestId("info-show")).getAllByRole("radio").map((r) => r.textContent);
const SIZE = MAP_KEY.groups.size;
/** the open key down to the land, which is the same on every map */
const key = () => screen.getByTestId("map-key-card").textContent!.split(MAP_KEY.landTitle)[0];
const text = (id: string) => screen.getByTestId(id).textContent;

describe("(T200) the Stocked segment of the Facts map", () => {
  it("no stocking file: Runs and Depth as before, no badge, and the release is asked nothing about places", async () => {
    const asked = await mount(null);
    expect([names(), text("map-stocked"), asked.places]).toEqual([["Runs", "Depth"], "null", 0]);
  });

  it("with the feed: Stocked colours the lakes, puts their badges on and has its own key; Runs takes them off", async () => {
    const asked = await mount(STOCKED);
    expect([names(), asked.places]).toEqual([["Runs", "Stocked", "Depth"], 0]);   // the places are read when Stocked is chosen
    act(() => { fireEvent.click(screen.getByRole("radio", { name: "Stocked: when a lake was last stocked" })); });
    await waitFor(() => expect([text("map-modes"), text("map-lakes")]).toEqual(["quiet stocked", "2 surveyed, 2 stocked"]));
    act(() => { fireEvent.click(screen.getByRole("button", { name: "zoom out" })); });
    expect(text("map-modes")).toBe("quiet quiet");
    act(() => { fireEvent.click(screen.getByRole("button", { name: "zoom in" })); });
    expect(text("map-modes")).toBe("quiet stocked");
    const marks = JSON.parse(text("map-stocked")!) as Record<string, unknown>[];
    expect(marks.map((m) => [m.item, m.lon, m.lat, m.sid, m.size, m.likely])).toEqual([["wbk:1", -120.5, 50.5, 12, "big", false], ["wbk:2", -123, 49, 15, "tiny", true]]);
    expect(text("map-key-row")).toBe("Now4 months1 year3 years10 yearsKey");   // the colours are in sight with the key shut
    act(() => { fireEvent.click(screen.getByTestId("map-key-chip")); });
    // far out the key explains the numbers alone; close up the badges alone
    act(() => { fireEvent.click(screen.getByRole("button", { name: "zoom out" })); });
    expect(key()).toBe("3Number of lakes stocked with fish of catchable size in the last 12 months. Tap to zoom in.Zoom in to see all stocked lakes.Not fishable");
    act(() => { fireEvent.click(screen.getByRole("button", { name: "zoom in" })); });
    // (T2125) the big mark and the small squares, then the colours
    expect(key()).toBe(`Last stocked:Last 4 months4–12 months ago1–3 years ago3–10 years ago${SIZE}Catchable size, last 12 monthsSmaller or older fish?Most likely this lake, not confirmedNot fishable`);
    act(() => { fireEvent.click(screen.getByRole("button", { name: "zoom close" })); });
    expect(key()).toBe("Last stocked:Last 4 months4–12 months ago1–3 years ago3–10 years ago" + SIZE + "Catchable size when stockedSmall when stocked"
      + "Very small when stocked?Most likely this lake, not confirmedNot fishable");
    act(() => { fireEvent.click(screen.getByRole("radio", { name: "Runs: when fish come in from the sea" })); });
    await waitFor(() => expect([text("map-modes"), text("map-stocked")]).toEqual(["runs runs", "null"]));
  });

  it("(T2144) none on the screen: Show the nearest sends the map to the lake; another tab and back does not send it there again", async () => {
    // MUTATION: the lake's fit kept when the tab changes (the next map would open on it, wherever the reader had moved to)
    await mount(STOCKED);
    act(() => { fireEvent.click(screen.getByRole("radio", { name: "Stocked: when a lake was last stocked" })); });
    await waitFor(() => expect(text("map-stocked")).not.toBe("null"));
    act(() => { fireEvent.click(screen.getByRole("button", { name: "pan off" })); });
    act(() => { fireEvent.click(screen.getByTestId("info-stocked-nearest")); });
    expect(JSON.parse(text("map-fit")!)).toMatchObject({ key: "stocked:1", bbox: [-120.5, 50, -120, 50.5] });
    act(() => { fireEvent.click(screen.getByRole("tab", { name: "More" })); });
    await settle();
    act(() => { fireEvent.click(screen.getByRole("tab", { name: "Rules" })); });
    await waitFor(() => screen.getByTestId("map-fit"));
    expect(text("map-fit")).toBe("null");
  });

  it("(T2125) the Depth segment marks each lake with a chart, blue where the map has its depth lines; its key says so, and the numbers far out", async () => {
    await mount(null);
    expect(text("map-charts")).toBe("null");
    act(() => { fireEvent.click(screen.getByRole("radio", { name: /^Depth/ })); });
    await waitFor(() => expect((JSON.parse(text("map-charts")!) as Record<string, unknown>[] | null)?.map((m) => [m.sid, m.lines])).toEqual([[12, true], [15, true], [99, false]]));
    act(() => { fireEvent.click(screen.getByTestId("map-key-chip")); });
    const rows = () => screen.getAllByTestId("legend-entry").map((e) => e.textContent).slice(0, 3);
    expect(rows()).toEqual(["Depth lines and chart", "Chart only", "No depth lines"]);
    act(() => { fireEvent.click(screen.getByRole("button", { name: "zoom out" })); });
    expect(key()).toContain("The numbers say how many lakes. Tap to zoom in.");
    act(() => { fireEvent.click(screen.getByRole("button", { name: "zoom close" })); });
    expect(key()).not.toContain("The numbers say");
    act(() => { fireEvent.click(screen.getByRole("radio", { name: "Runs: when fish come in from the sea" })); });
    await waitFor(() => expect(text("map-charts")).toBe("null"));
  });

  it("a feed with no lakes offers no Stocked; places that cannot be read are said, never an empty map alone", async () => {
    await mount({ ...STOCKED!, lakes: {} });
    expect(names()).toEqual(["Runs", "Depth"]);
    cleanup();
    await mount(STOCKED, true);
    expect(screen.queryByTestId("info-depth-fault")).toBeNull();
    act(() => { fireEvent.click(screen.getByRole("radio", { name: "Stocked: when a lake was last stocked" })); });
    await waitFor(() => expect(text("info-depth-fault")).toBe("This layer is off. The app could not load the lake data. This is an error in the app. The data is not missing."));
    expect(text("map-stocked")).toBe("null");
  });

  it("the badges stay on the Facts map: the other tabs are handed none", async () => {
    await mount(STOCKED);
    act(() => { fireEvent.click(screen.getByRole("radio", { name: "Stocked: when a lake was last stocked" })); });
    await waitFor(() => expect(text("map-stocked")).not.toBe("null"));
    act(() => { fireEvent.click(screen.getByRole("tab", { name: "Rules" })); });
    await waitFor(() => expect(text("map-stocked")).toBe("null"));
  });
});
