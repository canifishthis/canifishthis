/**
 * (T1297, owner 2026-11-29: "The map should maybe be pinned to top for lakes? Also for streams I don't think we need the map in info ...
 * it is only needed for lakes with charts right now") THE WATER CARD'S INFO TAB AS A PAGE.
 *   - a lake whose depth lines are drawn: the gauge page's `MiniMap` pinned ABOVE the scroll (handed the shared style's Depth colouring
 *     through `modes` / `groups` / the lake feed, the lake's own line kept), then the key strip and the folding sections;
 *   - a lake with no chart, and a stream: NO map and no Depth section; the facts start the tab;
 *   - a section folds (`aria-expanded`); a failed run load is one quiet line inside Fish runs; "Show on map" hands the water's box over.
 * The map renderer is replaced by a line saying what it was handed (no WebGL in jsdom).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Text, View } from "react-native";
import { decodeLakeFacts, factsMapFrame, infoMapLock, type LakeFacts } from "@app/core";
import { STYLE_META } from "@app/map";
import { DEPTH_CARD_GROUPS } from "./InfoPanels";
import type { ItemId, SectionId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { LayoutWidthContext } from "@app/ui";
import { LIGHT } from "./theme";

type Stub = { creditsChip?: boolean; waterLine?: { sections: readonly number[] }; modes?: Record<string, string>; groups?: Record<string, boolean>; lakes?: unknown; bare?: boolean;
              info?: { access: readonly { kind: string }[] | null } | null; onError?: (e: Error) => void; lockTo?: unknown };
vi.mock("./MiniMap", () => ({
  MiniMap: (p: Stub) => (
    <View><Text testID="mini-map">{JSON.stringify({ modes: p.modes, depth: p.groups?.depth, water: p.waterLine?.sections, lakes: !!p.lakes, bare: p.bare, chip: p.creditsChip })}</Text>
      {p.info?.access && <Text testID="mini-map-access">{p.info.access.map((a) => a.kind).join(",")}</Text>}
      <Text testID="mini-map-lock">{JSON.stringify(p.lockTo ?? null)}</Text>
      <Text testID="mini-map-fail" onPress={() => p.onError?.(new Error("tiles: refused"))}>fail</Text></View>
  ),
}));
// (T1332) the water's facts handed over (the release read is the hook's own test's); null: a release with none
const held = vi.hoisted(() => ({ facts: null as unknown, read: null as unknown, reported: [] as string[] }));
vi.mock("@app/ui", async (orig) => ({ ...(await orig<typeof import("@app/ui")>()),
  useItemFacts: () => held.read ?? ({ state: "ready", value: held.facts, error: null }),
  mapError: (e: Error) => { held.reported.push(e.message); } }));
const { WaterInfo } = await import("./WaterViews");
afterEach(() => { cleanup(); held.facts = null; held.read = null; held.reported.length = 0; });

const H = "d768d6e135e62b99";
const HANDLES = [0xd7, 0x68, 0xd6, 0xe1, 0x35, 0xe6, 0x2b, 0x99];
/** section 12: digitised, deepest line 6096 cm, survey 1971, numbered in feet; section 13: a chart exists, no lines (sheet) */
const FACTS: LakeFacts = decodeLakeFacts(Uint8Array.from([0x42, 0x43, 0x4c, 0x4b, 2, ...HANDLES, 0, 2, 12, 2, 0, 0xd0, 0x2f, 0xb3, 0x0f, 2, 1, 1, 0, 0, 0, 0]), H);
const LAKE = "gnis:lake" as ItemId;
const BOX = [-122.5, 49.3, -122.3, 49.4] as const;
const source = (kind: string, sections: number[], areaHa: number | null = 1234) => ({
  ...makeFixtureSource(),
  water: async () => ({ item: LAKE, name: "Test Lake", kind, sections: sections as unknown as SectionId[], areaHa }),
  waterBox: async () => BOX,
});
const facts = (access_points: unknown[]) => ({ species: [], reach: null, falls: [], dams: [], rapids: [], stream: null, stream_lakes: [],
  lake: null, access: null, access_osm: null, falls_osm: [], fishways: [], access_points });
const runs = { facts: null, problem: "failed", loading: false, chosen: [], pentad: 58 } as never;
// a phone's layout (T1362: the Facts map's height and the title row are the phone's), whatever width jsdom's window has
const mount = (src: ReturnType<typeof source>, over: Record<string, unknown> = {}) =>
  render(<LayoutWidthContext.Provider value={390}><WaterInfo source={src as never} item={LAKE} tapSid={12 as SectionId} palette={LIGHT} runs={runs} offered
                    lakes={{ file: "ready", facts: FACTS }} tiles={{} as never} lakeFeed={{ facts: FACTS } as never}
                    onView={() => undefined} {...over} /></LayoutWidthContext.Provider>);

describe("(T1297) a charted lake: the map pinned, then the facts", () => {
  it("hands the pinned map the shared style's Depth colouring and keeps the lake's own line; the key strip and Depth chart say metres AND feet", async () => {
    mount(source("lake", [12]));
    const map = JSON.parse((await screen.findByTestId("mini-map")).textContent!);
    expect(map).toEqual({ modes: { stream: "quiet", lake: "surveyed", lake_flowing: "quiet", wetland_flowing: "quiet", under_lake: "quiet", gauges: "standing", basin: "plain" },
                          depth: true, water: [12], lakes: true, bare: true, chip: true });
    // the credits stay behind the (c) button: the bare map is handed it, and a look with the Depth colouring on credits "Lake depth"
    // (credits.ts `creditLines`, pinned in packages/map T1269.tint-credit.test.ts)
    expect([screen.getByTestId("info-tile-deep").textContent, screen.getByTestId("info-tile-year").textContent]).toEqual(["Deepest line61 m", "Chart dated1971"]);
    expect(screen.getByTestId("info-depth-deepest").textContent).toBe("Deepest chart line61 m");
    expect(screen.getByTestId("info-depth-units").textContent).toBe("Chart depths are inFeet");
  });
  it("a failed run load is one quiet line inside Fish runs, never the page; a section folds", async () => {
    mount(source("lake", [12]));
    await screen.findByTestId("info-runs-failed");
    expect(screen.getByTestId("info-runs").contains(screen.getByTestId("info-runs-failed"))).toBe(true);
    const toggle = screen.getByTestId("info-runs-toggle");
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(toggle);
    expect([screen.getByTestId("info-runs-toggle").getAttribute("aria-expanded"), screen.queryByTestId("info-runs-failed")]).toEqual(["false", null]);
  });
  it("(T1507) there is no About this water block, on a charted lake or on a stream", async () => {
    mount(source("lake", [12]));
    await screen.findByTestId("info-runs");
    expect(screen.queryByTestId("info-about")).toBeNull();
    cleanup();
    mount(source("stream", [12], null));
    await screen.findByTestId("info-runs");
    expect(screen.queryByTestId("info-about")).toBeNull();
  });
  it("(T1332, owner; T1362) the pinned map is held to the lake: core's lock for its box, framed as the map frames it (the window's width, the height the lake's shape gives, the chip's room in, at most z15)", async () => {
    Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
    window.dispatchEvent(new Event("resize"));
    mount(source("lake", [12]));
    const width = 390;
    const frame = factsMapFrame(BOX, { width, edge: 16, maxZoom: 15 });
    expect(JSON.parse((await screen.findByTestId("mini-map-lock")).textContent!)).toEqual(infoMapLock(BOX, { maxZoom: 15, width, height: frame.height, pad: frame.room.top }));
  });
  it("Show on map hands over the water's box", async () => {
    const seen: unknown[] = [];
    mount(source("lake", [12]), { onShowOnMap: (b: unknown) => seen.push(b) });
    fireEvent.click(await screen.findByTestId("info-show-on-map"));
    expect(seen).toEqual([BOX]);
  });
});

describe("(T1297) no map without a chart: a lake with no depth lines, and a stream", () => {
  it("a lake with only a chart sheet: no map, its Depth line said, its size a tile (T1332)", async () => {
    mount(source("lake", [13]));
    await screen.findByTestId("info-runs");
    expect([screen.queryByTestId("mini-map"), screen.queryByTestId("info-show-on-map")]).toEqual([null, null]);
    expect(screen.getByTestId("info-depth-fact").textContent).toBe("This lake has a depth chart. The map does not show the chart's lines.");
    // (T1332) the size is an answer tile now, never a second row in About
    expect(screen.getByTestId("info-tile-big").textContent).toBe("Size1,234 ha3,049 acres");
    expect(screen.queryByTestId("info-area")).toBeNull();
  });
  it("a stream: no map, no Depth section at all, no area row", async () => {
    mount(source("stream", [12], null));
    await screen.findByTestId("info-runs");
    expect([screen.queryByTestId("mini-map"), screen.queryByTestId("info-depth"), screen.queryByTestId("info-area")]).toEqual([null, null, null]);
    expect(screen.queryByTestId("info-about")).toBeNull();
  });
});

describe("(T1332, M2) a lake's public access points on its pinned map", () => {
  // (T1536 A) the key is on the map, behind its Key button
  const openKey = () => fireEvent.click(screen.getByTestId("info-depth-map-map-key").querySelector("[data-testid=map-key-chip]")!);
  const POINTS = [
    { kind: "launch", lon: -122.41, lat: 49.35, name: "North launch", source: "rec", camp_sites: null, possibly_private: null },
    { kind: "camp", lon: -122.40, lat: 49.36, name: "Lakeside", source: "rec", camp_sites: 40, possibly_private: null },
  ];
  it("an UNCHARTED lake with access points gets the pinned map: the marks handed to it, the key naming the kinds, no depth wording", async () => {
    held.facts = facts(POINTS);
    mount(source("lake", [13]));
    expect((await screen.findByTestId("mini-map-access")).textContent).toBe("launch,camp");
    openKey();
    expect(screen.getByTestId("info-depth-map-access-key").getAttribute("aria-label")).toBe("On the map: boat launch, campground");
    expect(screen.getByLabelText("Map of this lake: its public launches, docks and campgrounds")).toBeTruthy();
    expect(screen.queryByTestId("info-show-on-map")).toBeNull();
  });
  it("(T1829) the map is held to the lake and every mark, also one outside the lake's own box", async () => {
    const far = { ...POINTS[0]!, lon: BOX[0] - 0.02, lat: BOX[1] - 0.01 }, both = [far.lon, far.lat, BOX[2], BOX[3]] as const;
    held.facts = facts([far]);
    Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
    window.dispatchEvent(new Event("resize"));
    mount(source("lake", [12]));
    const frame = factsMapFrame(both, { width: 390, edge: 16, maxZoom: 15 });
    expect(JSON.parse((await screen.findByTestId("mini-map-lock")).textContent!)).toEqual(infoMapLock(both, { maxZoom: 15, width: 390, height: frame.height, pad: frame.room.top }));
  });
  it("a CHARTED lake keeps its depth map and its marks; an uncharted lake with none has no map; a stream's points are not a lake map", async () => {
    held.facts = facts(POINTS);
    mount(source("lake", [12]));
    expect((await screen.findByTestId("mini-map-access")).textContent).toBe("launch,camp");
    expect(screen.getByLabelText("Depth chart map of this lake")).toBeTruthy();
    cleanup();
    held.facts = facts([]);
    mount(source("lake", [13]));
    await screen.findByTestId("info-runs");
    expect(screen.queryByTestId("mini-map")).toBeNull();
    cleanup();
    held.facts = facts(POINTS);
    mount(source("stream", [12], null));
    await screen.findByTestId("info-runs");
    expect(screen.queryByTestId("info-depth-map")).toBeNull();
  });
  it("(T1354) a possibly private point is marked (brown, its key line) and its line is said under the tiles", async () => {
    const PRIVATE = { kind: "launch", lon: -122.42, lat: 49.34, name: null, source: "osm", camp_sites: null, possibly_private: true };
    held.facts = facts([...POINTS, PRIVATE]);
    mount(source("lake", [13]));
    expect((await screen.findByTestId("mini-map-access")).textContent).toBe("launch,camp,launch");
    openKey();
    expect(screen.getByTestId("info-depth-map-access-key").getAttribute("aria-label"))
      .toBe("On the map: boat launch, campground, may be private");
    expect(screen.getByLabelText("Map of this lake: its public launches, docks and campgrounds, and some that may be private")).toBeTruthy();
    expect(screen.getByTestId("info-tiles-caption").textContent)
      .toBe("A boat launch here may be private. The boat launch is next to private land. † © OpenStreetMap contributors.");
    cleanup();
    // its one point possibly private: the uncharted lake still gets the map for its brown mark, and the line is said
    held.facts = facts([PRIVATE]);
    mount(source("lake", [13]));
    expect((await screen.findByTestId("info-tiles-caption")).textContent)
      .toBe("A boat launch here may be private. The boat launch is next to private land. † © OpenStreetMap contributors.");
    openKey();
    expect((await screen.findByTestId("info-depth-map-access-key-private")).textContent).toBe("may be private");
    expect(screen.getByLabelText("Map of this lake: boat launches, docks or marinas that may be private")).toBeTruthy();
  });
});

describe("(T1332 review) failures said, and the Depth chart fold beside a survey's depth", () => {
  const lakeFacts = (lake: unknown) => ({ species: [], reach: null, falls: [], dams: [], rapids: [], stream: null, stream_lakes: [],
    lake, access: null, access_osm: null, falls_osm: [], fishways: [], access_points: [], park_near: null });
  it("(W46) a pinned map's failure is reported and said under it", async () => {
    mount(source("lake", [12]));
    fireEvent.click(await screen.findByTestId("mini-map-fail"));
    expect(screen.getByTestId("info-depth-map-failed").textContent).toBe("Part of this map could not be drawn. That is a fault, not missing data.");
    expect(held.reported).toEqual(["tiles: refused"]);
  });
  it("(W46) a water-facts file that could not be read is said, and the rest of the page stays", async () => {
    held.read = { state: "failed", value: null, error: new Error("water-facts: another atlas") };
    mount(source("lake", [12]));
    expect((await screen.findByTestId("info-facts-failed")).textContent).toBe("The app cannot show the facts for this water. The app could not read the facts file. This is an error in the app. The facts are not missing.");
    expect(screen.getByTestId("info-depth")).toBeTruthy();
  });
  it("a How deep? tile from a SURVEY: the fold keeps the chart's own deepest line and year; from the CHART: the fold leaves them to the tile", async () => {
    const survey = { max_depth: 30, max_depth_source: "survey", max_depth_year: 1960, mean_depth: null, mean_depth_year: null, secchi: null,
                     secchi_year: null, shoal_pct: null, shoal_year: null, elevation: null, shoreline: null, survey_report: null };
    held.facts = lakeFacts(survey);
    mount(source("lake", [12]));
    expect((await screen.findByTestId("info-depth-deepest")).textContent).toBe("Deepest chart line61 m");
    expect(screen.getByTestId("info-depth-year").textContent).toBe("Chart dated1971");
    cleanup();
    held.facts = lakeFacts({ ...survey, max_depth: 61, max_depth_source: "chart", max_depth_year: 1971 });
    mount(source("lake", [12]));
    await screen.findByTestId("info-depth");
    expect([screen.queryByTestId("info-depth-deepest"), screen.queryByTestId("info-depth-year")]).toEqual([null, null]);
  });
});

describe("(T1332 review) the pinned map names only groups the style lets a screen switch", () => {
  it("every group it sets is toggleable (a fixed one is refused and reported, and hides nothing)", () => {
    const toggleable = new Set(STYLE_META.groups.filter((g) => g.toggleable).map((g) => g.id));
    expect(Object.keys(DEPTH_CARD_GROUPS).filter((g) => !toggleable.has(g))).toEqual([]);
  });
});

describe("(T1506, T1535) a charted lake's map keeps its place from the first frame", () => {
  it("stands a plain box of the map's height where the map will be until the lake's box is read, then the map takes its place", async () => {
    let give: (b: typeof BOX) => void = () => undefined;
    const slow = { ...source("lake", [12]), waterBox: () => new Promise<typeof BOX>((r) => { give = r; }) };
    mount(slow as never);
    const space = await screen.findByTestId("info-depth-map-space");
    expect(screen.queryByTestId("info-depth-map")).toBeNull();
    expect(space.getAttribute("style") ?? "").toContain("168");
    give(BOX);
    expect(await screen.findByTestId("info-depth-map")).toBeTruthy();
    expect(screen.queryByTestId("info-depth-map-space")).toBeNull();
  });
  it("a box read that ends with no box leaves no spinner standing", async () => {
    const none = { ...source("lake", [12]), waterBox: async () => null };
    mount(none as never);
    await screen.findByTestId("info-depth");        // the chart's section is drawn: the lake file and the sheet are in
    await waitFor(() => expect(screen.queryByTestId("info-depth-map-space")).toBeNull());
    expect(screen.queryByTestId("info-depth-map")).toBeNull();
  });
  it("(T1629) an UNCHARTED lake with access marks holds the map's room from the first frame too, so the page does not move when the map comes in", async () => {
    let give: (b: typeof BOX) => void = () => undefined;
    held.facts = { species: [], reach: null, falls: [], dams: [], rapids: [], stream: null, stream_lakes: [], lake: null, access: null, access_osm: null,
                   falls_osm: [], fishways: [], access_points: [{ kind: "launch", lon: -122.41, lat: 49.35, name: "North launch", source: "rec", camp_sites: null, possibly_private: null }] };
    mount({ ...source("lake", [13]), waterBox: () => new Promise<typeof BOX>((r) => { give = r; }) } as never);
    expect(await screen.findByTestId("info-depth-map-space")).toBeTruthy();
    expect(screen.queryByTestId("info-depth-map")).toBeNull();
    // nothing under the room until its height is known: the tiles would stand in its place and move when the map came in
    expect(screen.queryByTestId("info-tiles")).toBeNull();
    give(BOX);
    expect(await screen.findByTestId("info-depth-map")).toBeTruthy();
  });
  it("a lake with no chart has no space held", async () => {
    mount(source("lake", [99]), { lakes: { file: "ready", facts: FACTS } });
    await screen.findByTestId("info-runs-failed");   // the page is drawn (its runs line says so) before the absence is asserted
    expect(screen.queryByTestId("info-depth-map-space")).toBeNull();
  });
});

describe("(T2172) insect hatches on the Facts page", () => {
  it("the small chart opens the hatch page over the facts, and back shuts it", async () => {
    mount(source("lake", [12]));
    fireEvent.click(await screen.findByTestId("info-hatch"));
    expect(screen.getByTestId("hatch-note").textContent).toContain("Usual dates, most of them for Interior lakes");
    const under = () => !!screen.getByTestId("info-hatch").closest('[aria-hidden="true"], [inert]');
    expect(under()).toBe(true);                     // the facts beneath take no focus and are not read out
    fireEvent.click(screen.getByTestId("hatch-back"));
    expect([screen.queryByTestId("hatch-page"), !!screen.getByTestId("info-hatch"), under()]).toEqual([null, true, false]);
  });
  it("another water shows its facts, and so does the first one when it is gone back to", async () => {
    const at = (item: string) => <LayoutWidthContext.Provider value={390}><WaterInfo source={source("lake", [12]) as never} item={item as ItemId} tapSid={12 as SectionId}
      palette={LIGHT} runs={runs} offered lakes={{ file: "ready", facts: FACTS }} tiles={{} as never} lakeFeed={{ facts: FACTS } as never} onView={() => undefined} /></LayoutWidthContext.Provider>;
    const r = render(at(LAKE));
    fireEvent.click(await screen.findByTestId("info-hatch"));
    expect(screen.getByTestId("hatch-page")).toBeTruthy();
    r.rerender(at("gnis:other"));
    await screen.findByTestId("info-hatch");
    r.rerender(at(LAKE));
    await screen.findByTestId("info-hatch");
    expect(screen.queryByTestId("hatch-page")).toBeNull();
  });
  it("a river's point that could not be read is said, with Try again, and no dates are drawn", async () => {
    held.facts = { ...facts([]), stream: { mouth_elev: 300, source_rise: 500, length: 20 } };
    let asked = 0;
    mount({ ...source("stream", [12], null), waterPoint: async () => { if (asked++ === 0) throw new Error("no geo"); return { lat: 50, lon: -120 }; } } as never);
    expect((await screen.findByTestId("info-hatch-failed")).textContent).toContain("The app could not load the insect hatches");
    expect(screen.queryByTestId("info-hatch")).toBeNull();
    fireEvent.click(screen.getByTestId("info-hatch-retry"));
    expect(await screen.findByTestId("info-hatch")).toBeTruthy();
  });
});
