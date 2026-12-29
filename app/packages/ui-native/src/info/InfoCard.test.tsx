/**
 * (T1332 stage C, owner's pick "B+A") THE WATER CARD'S INFO TAB AS A PAGE, on literal facts (the hook that reads the release and
 * the run sheet are stubbed to hand them over; the words are core's):
 *   - a lake with everything: the tiles, then "Fish seen here" (open), then "Fish runs here" as one table, then one SHUT "More about
 *     this lake" fold (its summary line when shut; the survey report is an outbound link);
 *   - a lake with no facts: no tile, no fish, no fold, and nothing says "none" (AGENTS 32);
 *   - a stream: its tiles, its map card right after them (T1332 U-map), no reach sentences and no "Along the river"
 *     in the body (those are the map card's), the fold in the river's words.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { parseStockingFeed, STOCKING_FEED_FORMAT, streamMapView, type RunSheetVM, type WaterFactsOf } from "@app/core";
import { createNotifySettings, type ItemId, type SectionId } from "@app/data";
import { createUnitsSetting, NotifyRoot, UnitsRoot } from "@app/ui";
import { makeFixtureSource } from "@app/data/fixture";
import { LIGHT } from "../theme";
import { fraserHope } from "./fixtures";

const held = vi.hoisted(() => ({ facts: null as unknown, vm: null as unknown, stream: { state: "ready", value: null, error: null } as unknown }));
vi.mock("@app/ui", async (orig) => ({ ...(await orig<typeof import("@app/ui")>()),
  useItemFacts: () => ({ state: "ready", value: held.facts, error: null }),
  // (T1332 U-map) the stream map card's model (its read from the release is `useStreamMap.render.test.tsx`'s)
  useWaterStreamMap: () => held.stream }));
vi.mock("@app/core", async (orig) => ({ ...(await orig<typeof import("@app/core")>()), runSheet: () => held.vm }));
const opened = vi.hoisted(() => [] as string[]);
vi.mock("../openLink", () => ({ openLink: async (u: string) => { opened.push(u); } }));
const { WaterInfo } = await import("../WaterViews");

afterEach(() => { cleanup(); opened.length = 0; held.stream = { state: "ready", value: null, error: null }; });

const facts = (over: Partial<WaterFactsOf>): WaterFactsOf =>
  ({ species: [], reach: null, falls: [], dams: [], rapids: [], stream: null, stream_lakes: [], lake: null, access: null,
     access_osm: null, falls_osm: [], fishways: [], access_points: [], park_near: null, ...over });
const LAKE_FACTS = facts({
  lake: { max_depth: 56.4, max_depth_source: "survey", max_depth_year: 1960, mean_depth: 24.5, mean_depth_year: 1960, secchi: 9,
          secchi_year: 1978, shoal_pct: 6, shoal_year: 1978, elevation: 187, shoreline: 16.8, survey_report: 1234 },
  access: { launches: 3, launch_type: "gravel", road: "2wd", camp_sites: 40, park_camping: null, dock: null },
  species: [{ sp: "KO", last_year: 2016, spawn: false }, { sp: "RB", last_year: 2016, spawn: true }],
});
const RIVER_FACTS = facts({
  stream: { size_word: "small river", order: null, length: 39.9, drainage: 320, mouth_elev: 1, source_rise: 1633, aug_temp_mouth: 16.8,
            aug_temp_warmest: 0 },
  reach: { salmon: "lower", salmon_km: 16.1, salmon_dam_below: false, steelhead: "lower", steelhead_km: 33.6, steelhead_dam_below: false },
  species: [{ sp: "CO", last_year: 2022, spawn: true }],
  rapids: [{ km: 12.3, name: "Ledge Rapids" }],
});
const WATER = "gnis:w" as ItemId;
const source = (kind: string, areaHa: number | null) => ({
  ...makeFixtureSource(),
  water: async () => ({ item: WATER, name: "Test Water", kind, sections: [12 as unknown as SectionId], areaHa }),
});
const runs = { facts: {} as never, problem: null, loading: false, chosen: [{ name: "Coho" }], pentad: 51 } as never;
const mount = (kind: string, areaHa: number | null, f: WaterFactsOf | null, vm: RunSheetVM | null = null,
               over: Record<string, unknown> = {}) => {
  held.facts = f; held.vm = vm;
  return render(<WaterInfo source={source(kind, areaHa) as never} item={WATER} tapSid={12 as SectionId} palette={LIGHT} runs={runs} offered {...over} />);
};

describe("a lake with everything", () => {
  it("(T2104) tiles, the runs table, fish seen (open), then the shut fold, in that order", async () => {
    mount("lake", 500, LAKE_FACTS, fraserHope());
    await screen.findByTestId("info-tiles");
    const order = ["info-tiles", "info-runs", "info-fish", "info-more"].map((id) => screen.getByTestId(id));
    order.slice(1).forEach((el, i) => expect(order[i]!.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
    expect(screen.getByTestId("info-fish-toggle").getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByTestId("info-fish-RB").getAttribute("aria-label")).toBe("Rainbow trout. Last seen 2016. Seen spawning.");
    expect(screen.getByTestId("info-fish-caption").textContent).toBe("Seen in Known BC Fish Observations. A fish not listed may still be here.");
    expect(screen.getByTestId("runs-table")).toBeTruthy();
  });
  it("(T200) a part of a split lake shows the whole lake's stocking, by which the list names it, and its alert is the whole lake's; weights follow the Units setting", async () => {
    const feed = parseStockingFeed({ format: STOCKING_FEED_FORMAT, minAppVersion: "0.0.0", checkedAt: "2026-12-24T15:05:00Z", newest: "2026-12-07",
      lakes: { "wbk:9": { rows: [["2026-12-07", "RB", "Yearling", 845, 700, "2026-12-08"]] } } })!;
    let kept: string | null = null;
    const settings = createNotifySettings({ read: () => kept, write: (t) => { kept = t; } });
    const platform = { permission: async () => "granted", ask: async () => "granted", openSettings: () => {}, schedule: async () => {}, onResume: () => () => {} };
    held.facts = { ...LAKE_FACTS, whole: { item: "wbk:9", name: "Shannon Lake" } } as WaterFactsOf; held.vm = null;
    render(<UnitsRoot setting={createUnitsSetting({ read: () => "imperial", write: () => {} })}><NotifyRoot controls={{ settings, platform } as never}>
      <WaterInfo source={source("lake", 10) as never} item={WATER} tapSid={12 as SectionId} palette={LIGHT} runs={runs} offered stocking={{ feed, loading: false }} />
    </NotifyRoot></UnitsRoot>);
    fireEvent.click(await screen.findByTestId("info-stocked-all"));
    expect(screen.getAllByTestId("info-stocked-line")[0]!.textContent).toBe("Rainbow troutDec 7, 2026, Catchable size845 fishabout 1.5 lb each");
    fireEvent.click(await screen.findByTestId("stock-alert"));
    await waitFor(() => expect(settings.read().stocking).toMatchObject([{ item: "wbk:9", name: "Shannon Lake", on: true }]));
  });
  it("(T1658) a part of a split lake says the facts are the whole lake's, before the tiles and in the small print under them; a whole lake says nothing", async () => {
    mount("lake", 38920, { ...LAKE_FACTS, whole: { item: "wbk:9", name: "Kootenay Lake" } } as WaterFactsOf);
    const said = await screen.findByTestId("info-whole-lake");
    expect(said.textContent).toBe("These facts are for all of Kootenay Lake. The size is for this part only.");
    expect(said.compareDocumentPosition(screen.getByTestId("info-tiles")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // (owner 2026-12-22: "yes but add disclaimer to bottom") and first in the small print under the tiles
    const small = screen.getByTestId("info-tiles-caption").textContent!;
    expect(small.startsWith("These facts are for all of Kootenay Lake. The size is for this part only. ")).toBe(true);
    cleanup();
    mount("lake", 500, LAKE_FACTS);
    await screen.findByTestId("info-tiles");
    expect(screen.queryByTestId("info-whole-lake")).toBeNull();
    expect(screen.getByTestId("info-tiles-caption").textContent).toBe(small.slice("These facts are for all of Kootenay Lake. The size is for this part only. ".length));
  });
  it("More about this lake is shut and says what is inside; opened, the survey report leaves the app", async () => {
    mount("lake", 500, LAKE_FACTS);
    const toggle = await screen.findByTestId("info-more-toggle");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.textContent).toBe("More about this lakeAverage 25 m · shoal 6% · elevation 187 m · shoreline 16.8 km · survey report");
    fireEvent.click(toggle);
    fireEvent.click(screen.getByTestId("info-more-report"));
    await waitFor(() => expect(opened).toEqual(["http://a100.gov.bc.ca/pub/acat/public/viewReport.do?reportId=1234"]));
  });
  it("a fish's lanes open under it on a tap (the opened state is the card's)", async () => {
    mount("lake", 500, LAKE_FACTS, fraserHope());
    fireEvent.click(await screen.findByTestId("runs-fish-CO"));
    expect(screen.getByTestId("runs-fish-CO").getAttribute("aria-expanded")).toBe("true");
  });
});

describe("a lake with no facts", () => {
  it("draws no tile, no fish and no fold, and says none of them is missing", async () => {
    mount("lake", null, null);
    await screen.findByTestId("info-runs");
    expect([screen.queryByTestId("info-tiles"), screen.queryByTestId("info-fish"), screen.queryByTestId("info-more")]).toEqual([null, null, null]);
    expect(screen.queryByText(/none|unknown|not known/i)).toBeNull();
  });
});

describe("a stream", () => {
  it("its tiles and modelled caption, the fold in the river's words, and no reach sentences or Along-the-river in the body", async () => {
    mount("stream", null, RIVER_FACTS);
    const tiles = await screen.findByTestId("info-tiles");
    expect(["big", "august", "seaRun"].map((k) => screen.getByTestId(`info-tile-${k}`).textContent)).toEqual([
      "SizeSmall river40 km long", "Water in August17 °Cat the mouthEstimate", "Steelhead go upUp to 33.6 kmsalmon up to 16.1 kmEstimate"]);
    expect(within(tiles).getByTestId("info-tiles-caption").textContent).toBe("The app's fish map comes from known barriers. The fish map is not a count of fish.");
    expect(screen.getByTestId("info-more-toggle").textContent).toBe("More about this riverDrains 320 km² · 1 m to 1,634 m · 1 named rapids");
    expect(screen.queryByText(/can reach|Along the/)).toBeNull();
    expect(screen.queryByTestId("info-depth-map")).toBeNull();
  });
});

describe("(T1332 U-map) a stream's map card", () => {
  const BOX = [-124.6, 49.2, -124.26, 49.33] as const;
  const model = () => ({ stem: null, box: BOX, key: "2855:7",
                         view: streamMapView(RIVER_FACTS, { stem: null, lakeName: () => null, units: "metric" })! });
  it("(T1536 A) right under the map, before the tiles and the fish; no Open on the Info map row", async () => {
    held.stream = { state: "ready", value: model(), error: null };
    mount("stream", null, RIVER_FACTS);
    const card = await screen.findByTestId("stream-map-card");
    const tiles = screen.getByTestId("info-tiles");
    expect(tiles.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(card.compareDocumentPosition(screen.getByTestId("info-fish")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByTestId("stream-map-card-open")).toBeNull();
  });
  it("nothing to say: no card; still reading: no card; a failed read: the fault said in its place, the page kept", async () => {
    mount("stream", null, RIVER_FACTS);
    await screen.findByTestId("info-tiles");
    expect(screen.queryByTestId("stream-map-card")).toBeNull();
    cleanup();
    held.stream = { state: "loading", value: null, error: null };
    mount("stream", null, RIVER_FACTS);
    await act(async () => {});
    // (T1629, device run 7) while it is not known whether the stream gets a map, nothing is drawn under the map's place: no card, no tiles yet
    expect([screen.queryByTestId("stream-map-card"), screen.queryByTestId("info-tiles")]).toEqual([null, null]);
    cleanup();
    held.stream = { state: "failed", value: null, error: new Error("lines: refused") };
    mount("stream", null, RIVER_FACTS);
    expect((await screen.findByTestId("stream-map-failed")).textContent).toBe("This map could not be read. That is a fault, not missing data.");
    expect(screen.getByTestId("info-tiles")).toBeTruthy();
  });
});

describe("runs that the fish map speaks against (T1849)", () => {
  const NONE = { salmon: "none", salmon_km: null, salmon_dam_below: null, steelhead: "none", steelhead_km: null, steelhead_dam_below: null } as const;
  it("start shut with the doubt said; opened, the reason stands above the table", async () => {
    mount("stream", null, facts({ ...RIVER_FACTS, reach: NONE }), fraserHope());
    const toggle = await screen.findByTestId("info-runs-toggle");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.textContent).toBe("Fish runs hereNot sure: salmon and steelhead may not get up this river.");
    expect(screen.queryByTestId("runs-table")).toBeNull();
    fireEvent.click(toggle);
    const why = screen.getByTestId("info-runs-doubt");
    expect(why.textContent).toBe("The app's fish map says that salmon and steelhead cannot swim up this river. The runs below can be for a bigger area, or from old counts.");
    expect(why.compareDocumentPosition(screen.getByTestId("runs-table")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it("a river the fish do get up keeps its runs open, with no doubt", async () => {
    mount("stream", null, RIVER_FACTS, fraserHope());
    expect((await screen.findByTestId("info-runs-toggle")).getAttribute("aria-expanded")).toBe("true");
    expect(screen.queryByTestId("info-runs-doubt")).toBeNull();
  });
});
