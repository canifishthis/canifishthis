/**
 * (T1332 stage C, owner's pick "B+A") THE WATER CARD'S INFO TAB AS A PAGE, on literal facts (the hook that reads the release and
 * the run sheet are stubbed to hand them over; the words are core's):
 *   - (jasij 2027-01-02 "B: tiles") a lake with everything: a tile per subject (At a glance, the runs, the fish), each with its content behind a press,
 *     and one SHUT "More about this lake" fold under the figures (the survey report is an outbound link);
 *   - a lake with no facts: the tiles that hang on no fact of this lake, and nothing says "none" of the others (AGENTS 32);
 *   - a stream: its figures, and its own tile for how far fish swim up and what stands along it.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { parseStockingFeed, STOCKING_FEED_FORMAT, streamMapView, type RunSheetVM, type WaterFactsOf } from "@app/core";
import { createNotifySettings, type ItemId, type SectionId } from "@app/data";
import { createUnitsSetting, NotifyRoot, UnitsRoot } from "@app/ui";
import { makeFixtureSource } from "@app/data/fixture";
import { LIGHT } from "../theme";
import { fraserHope } from "./fixtures";

const held = vi.hoisted(() => ({ facts: null as unknown, vm: null as unknown, day: null as unknown, stream: { state: "ready", value: null, error: null } as unknown }));
vi.mock("@app/ui", async (orig) => ({ ...(await orig<typeof import("@app/ui")>()),
  useItemFacts: () => ({ state: "ready", value: held.facts, error: null }),
  // (T1332 U-map) the stream map card's model (its read from the release is `useStreamMap.render.test.tsx`'s)
  useWaterStreamMap: () => held.stream }));
vi.mock("@app/core", async (orig) => ({ ...(await orig<typeof import("@app/core")>()), runSheet: (...a: unknown[]) => { held.day = a[3]; return held.vm; } }));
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
const runs = { facts: { runsAt: () => [] } as never, problem: null, loading: false, chosen: [{ name: "Coho" }], pentad: 5, today: 51 } as never;
const mount = (kind: string, areaHa: number | null, f: WaterFactsOf | null, vm: RunSheetVM | null = null,
               over: Record<string, unknown> = {}) => {
  held.facts = f; held.vm = vm;
  return render(<WaterInfo source={source(kind, areaHa) as never} item={WATER} tapSid={12 as SectionId} palette={LIGHT} runs={runs} offered {...over} />);
};

/** a subject with more to tell has its own page behind its card */
const openTopic = async (key: string) => { fireEvent.click(await screen.findByTestId(`facts-open-${key}`)); };
const backToFacts = () => { fireEvent.click(screen.getByTestId("facts-page-back")); };
/** what else is known of the water's figures, and its chart's rows, is in the fold of the same card */
const openMore = async () => { fireEvent.click(await screen.findByTestId("info-more-toggle")); };
const cards = () => [...screen.getByTestId("facts-cards").children].map((e) => (e.getAttribute("data-testid") ?? "river").replace(/^facts-open-/, "").replace(/^facts-flat-/, "flat "));

describe("a lake with everything", () => {
  it("a card each for the figures, the runs, the hatches and the fish; one with more to tell is a button that opens its page, back shuts it", async () => {
    mount("lake", 500, LAKE_FACTS, fraserHope());
    await screen.findByTestId("info-tiles");
    expect(cards()).toEqual(["flat quick", "runs", "hatch", "flat fish"]);
    expect(held.day).toBe(51);   // today's. MUTATION: the month picked on the big Facts map (5) was told as "now"
    expect(screen.queryByTestId("runs-table")).toBeNull();
    const under = () => !!screen.getByTestId("facts-cards").closest('[aria-hidden="true"], [inert]');
    expect(screen.getByTestId("info-fish-RB").getAttribute("aria-label")).toBe("Rainbow trout. Last seen 2016. Seen spawning.");
    expect(screen.getByTestId("info-fish-caption").textContent).toBe("Seen in Known BC Fish Observations. A fish not listed may still be here.");
    await openTopic("runs");
    expect([!!screen.getByTestId("runs-table"), under()]).toEqual([true, true]);   // the cards beneath take no focus and are not read out
    backToFacts();
    expect([screen.queryByTestId("facts-page"), under()]).toEqual([null, false]);
  });
  it("(T200) a part of a split lake shows the whole lake's stocking, by which the list names it, and its alert is the whole lake's; weights follow the Units setting", async () => {
    const feed = parseStockingFeed({ format: STOCKING_FEED_FORMAT, minAppVersion: "0.0.0", checkedAt: "2026-12-24T15:05:00Z", newest: "2026-12-07",
      lakes: { "wbk:9": { rows: [["2026-12-07", "RB", "Yearling", 845, 700, "2026-12-08"]] } } })!;
    let kept: string | null = null;
    const settings = createNotifySettings({ read: () => kept, write: (t) => { kept = t; } });
    const platform = { permission: async () => "granted", ask: async () => "granted", openSettings: () => {}, schedule: async () => {}, onResume: () => () => {} };
    held.facts = { ...LAKE_FACTS, whole: { item: "wbk:9", name: "Shannon Lake" } } as WaterFactsOf; held.vm = null;
    render(<UnitsRoot setting={createUnitsSetting({ read: () => "imperial", write: () => {} })}><NotifyRoot controls={{ settings, platform } as never}>
      <WaterInfo source={source("lake", 10) as never} item={WATER} tapSid={12 as SectionId} palette={LIGHT} runs={runs} offered stocking={{ feed, loading: false, lost: false, again: () => undefined }} />
    </NotifyRoot></UnitsRoot>);
    await openTopic("stocked");
    expect(screen.getAllByTestId("info-stocked-line")[0]!.textContent).toBe("Rainbow troutDec 7, 2026Catchable size, about 1.5 lb each845");
    fireEvent.click(await screen.findByTestId("stock-alert"));
    await waitFor(() => expect(settings.read().stocking).toMatchObject([{ item: "wbk:9", name: "Shannon Lake", on: true }]));
  });
  it("(T2212) the stocking page opens on every size: the year's fish are all counted, and a size picks its own", async () => {
    const feed = parseStockingFeed({ format: STOCKING_FEED_FORMAT, minAppVersion: "0.0.0", checkedAt: "2026-12-24T15:05:00Z", newest: "2026-12-07",
      lakes: { [WATER]: { rows: [["2026-06-07", "CCT", "Fry", 500, 5, "2026-06-08"], ["2026-04-07", "RB", "Yearling", 300, 700, "2026-04-08"]] } } })!;
    mount("lake", 10, LAKE_FACTS, null, { stocking: { feed, loading: false } });
    expect((await screen.findByTestId("facts-open-stocked")).textContent).toContain("Years stocked, by month");
    await openTopic("stocked");
    const size = (w: string) => screen.getByText(w, { selector: "[data-testid^=stocked-size] *" }).closest("[role=radio]")!;
    expect(screen.getByTestId("info-stocked").textContent).toContain("Fish each yearAll sizes");
    expect([size("All sizes"), size("Catchable size")].map((e) => e.getAttribute("aria-checked"))).toEqual(["true", "false"]);
    expect(screen.getByTestId("info-stocked").textContent).toContain("2026800");
    fireEvent.click(size("Catchable size"));
    expect(screen.getByTestId("info-stocked").textContent).toContain("2026300");
  });
  it("(T1658) a part of a split lake says the facts are the whole lake's, over the figures and first in the small print in the fold; a whole lake says nothing", async () => {
    mount("lake", 38920, { ...LAKE_FACTS, whole: { item: "wbk:9", name: "Kootenay Lake" } } as WaterFactsOf);
    await screen.findByTestId("info-tiles");
    expect(screen.getByTestId("info-whole-lake").textContent).toBe("These facts are for all of Kootenay Lake. The size is for this part only.");
    await openMore();
    // (owner 2026-12-22: "yes but add disclaimer to bottom") and first in the small print under them
    const small = screen.getByTestId("info-tiles-caption").textContent!;
    expect(small.startsWith("These facts are for all of Kootenay Lake. The size is for this part only. ")).toBe(true);
    cleanup();
    mount("lake", 500, LAKE_FACTS);
    await screen.findByTestId("info-tiles");
    expect(screen.queryByTestId("info-whole-lake")).toBeNull();
    await openMore();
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
    await openTopic("runs");
    fireEvent.click(await screen.findByTestId("runs-fish-CO"));
    expect(screen.getByTestId("runs-fish-CO").getAttribute("aria-expanded")).toBe("true");
  });
});

describe("a lake with no facts", () => {
  it("(T2212) no run of any salmon here: said for all of them, whichever fish is picked", async () => {
    mount("lake", null, null, { rows: [], credit: "Run timing: test credit" } as unknown as RunSheetVM);
    expect((await screen.findByTestId("facts-flat-runs")).textContent).toBe("Salmon and steelheadNo salmon or steelhead run is recorded on this water. No record does not mean no fish.Run timing: test credit");
  });
  it("(T2212) a run on another section of the water (the lower Stikine): the page never denies every salmon", async () => {
    const none = { rows: [], credit: "Run timing: test credit", noneOfSpecies: "No coho run is recorded on this water. No record does not mean no fish." } as unknown as RunSheetVM;
    const two = { ...source("stream", null), water: async () => ({ item: WATER, name: "Test Water", kind: "stream", sections: [12, 13], areaHa: null }) };
    mount("stream", null, null, none, { source: two, runs: { ...(runs as object), facts: { runsAt: (s: number) => (s === 13 ? [{}] : []) } } });
    expect((await screen.findByTestId("info-none-of-species")).textContent).toBe("No coho run is recorded on this water. No record does not mean no fish.");
  });
  it("(T2212) a creek with no name: its other sections are not known, so the page never denies every salmon", async () => {
    const none = { rows: [], credit: "Run timing: test credit", noneOfSpecies: "No coho run is recorded on this water. No record does not mean no fish." } as unknown as RunSheetVM;
    mount("stream", null, null, none, { item: null });
    expect((await screen.findByTestId("info-none-of-species")).textContent).toBe("No coho run is recorded on this water. No record does not mean no fish.");
  });
  it("draws the cards that hang on no fact of this lake, and says none of the others is missing", async () => {
    mount("lake", null, null);
    await screen.findByTestId("facts-flat-runs");
    expect(cards()).toEqual(["flat runs", "hatch"]);
    expect(screen.queryByText(/none|unknown|not known/i)).toBeNull();
  });
});

describe("a stream", () => {
  it("its figures short on the card, whole in the fold with the modelled caption and the fold in the river's words", async () => {
    mount("stream", null, RIVER_FACTS);
    await screen.findByTestId("info-tiles");
    expect(["big", "august"].map((k) => screen.getByTestId(`info-tile-${k}`).textContent)).toEqual(["Length40 km", "Water in August17 °Can estimate"]);
    expect(screen.getByTestId("info-more-toggle").textContent).toBe("More about this riverDrains 320 km² · 1 m to 1,634 m · 1 named rapids");
    await openMore();
    expect(["big", "august"].map((k) => screen.getByTestId(`facts-quick-${k}`).parentElement!.textContent)).toEqual([
      "Length40 kmSmall river", "Water in August17 °Cat the mouth · an estimate"]);
    expect(screen.getByTestId("info-tiles-caption").textContent).toBe("The app's fish map comes from known barriers. The fish map is not a count of fish.");
    expect(screen.queryByTestId("info-depth-map")).toBeNull();
  });
});

describe("(T1332 U-map) a stream's map card", () => {
  const BOX = [-124.6, 49.2, -124.26, 49.33] as const;
  const model = () => ({ stem: null, box: BOX, key: "2855:7",
                         view: streamMapView(RIVER_FACTS, { stem: null, lakeName: () => null, units: "metric" })! });
  it("its card stands under the figures, always open, and says how far fish swim up", async () => {
    held.stream = { state: "ready", value: model(), error: null };
    mount("stream", null, RIVER_FACTS);
    const river = await screen.findByTestId("facts-river");
    expect(cards()).toEqual(["flat quick", "river", "flat runs", "hatch", "flat fish"]);
    expect(river.textContent).toMatch(/Steelhead: up to 33\.6 km.*Salmon: up to 16\.1 km|Salmon: up to 16\.1 km.*Steelhead: up to 33\.6 km/);
  });
  // MUTATION: draw the bar for `whole` -> the words come after "Mouth", with a stop under them
  it("(T2212) fish that swim the whole river: the words stand over the line, with no stop bar on it", async () => {
    const draw = async (reach: WaterFactsOf["reach"]) => {
      const f = { ...RIVER_FACTS, reach };
      held.stream = { state: "ready", value: { stem: null, box: BOX, key: "2855:7", view: streamMapView(f, { stem: null, lakeName: () => null, units: "metric" })! }, error: null };
      mount("stream", null, f);
      const t = (await screen.findByTestId("facts-river")).textContent!, line = screen.getByTestId("facts-river-reach").textContent!; cleanup();
      return t.indexOf("Mouth") < t.indexOf(line);
    };
    const whole = { salmon: "whole", salmon_km: null, salmon_dam_below: false, steelhead: "whole", steelhead_km: null, steelhead_dam_below: false } as WaterFactsOf["reach"];
    expect(await draw(whole)).toBe(false);
  });
  it("nothing to say: no card; still reading: no card; a failed read: the fault said in its place, the page kept", async () => {
    mount("stream", null, RIVER_FACTS);
    await screen.findByTestId("info-tiles");
    expect(screen.queryByTestId("facts-river")).toBeNull();
    cleanup();
    held.stream = { state: "loading", value: null, error: null };
    mount("stream", null, RIVER_FACTS);
    await act(async () => {});
    // (T1629, device run 7) while it is not known whether the stream gets a map, nothing is drawn under the map's place: no card, no tiles yet
    expect([screen.queryByTestId("facts-river"), screen.queryByTestId("info-tiles")]).toEqual([null, null]);
    cleanup();
    held.stream = { state: "failed", value: null, error: new Error("lines: refused") };
    mount("stream", null, RIVER_FACTS);
    expect((await screen.findByTestId("stream-map-failed")).textContent).toBe("This map could not be read. That is a fault, not missing data.");
    expect(screen.getByTestId("info-tiles")).toBeTruthy();
  });
});

describe("runs that the fish map speaks against (T1849)", () => {
  const NONE = { salmon: "none", salmon_km: null, salmon_dam_below: null, steelhead: "none", steelhead_km: null, steelhead_dam_below: null } as const;
  it("the tile says the doubt and no answer; opened, the reason stands above the table", async () => {
    mount("stream", null, facts({ ...RIVER_FACTS, reach: NONE }), fraserHope());
    await screen.findByTestId("facts-open-runs");
    expect(screen.getByTestId("facts-open-runs").textContent).toBe("Salmon and steelheadNot sure: salmon and steelhead may not get up this river.");
    await openTopic("runs");
    const why = screen.getByTestId("info-runs-doubt");
    expect(why.textContent).toBe("The app's fish map says that salmon and steelhead cannot swim up this river. The runs below can be for a bigger area, or from old counts.");
    expect(why.compareDocumentPosition(screen.getByTestId("runs-table")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it("a river the fish do get up has no doubt", async () => {
    mount("stream", null, RIVER_FACTS, fraserHope());
    await openTopic("runs");
    expect(screen.getByTestId("runs-table")).toBeTruthy();
    expect(screen.queryByTestId("info-runs-doubt")).toBeNull();
  });
});
