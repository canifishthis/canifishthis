/**
 * The conditions panel, mounted (P12a): it draws `useConditionsView` and decides nothing.
 *
 * Whole strings only (AGENTS 33): the expected lines are core's finished sentences, so a
 * reading line that rendered broken cannot pass on a fragment.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { fireGestureHandler, getByGestureTestId } from "react-native-gesture-handler/jest-utils";
import { CHANGE_LOW_WATER, changeBrief, changeSourceLine, CONDITIONS_WORDS, NO_RECORD_LINE, noGaugeSentence, readingHeading, standingLong,
         stageLine, TIDAL_NOTE, BACKWATER_NOTE, rankedOnWords } from "@app/core";
import type { Panel, WaterSource, SectionId } from "@app/data";
import { clearAnswers, clearPanelCache } from "@app/ui";
import type { MenuControls } from "@app/ui";
import { ConditionsPanel } from "./ConditionsPanel";
import { MenuContext } from "./menu/MenuContext";
import { WaterViewsContext, type WaterViews } from "./ViewSwipe";
import { LIGHT } from "./theme";


// (T1205) a reading is current by the clock: these fixtures read at 2026-09-04T06:00Z, so the clock is 06:05Z that day
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true }); vi.setSystemTime(Date.parse("2026-09-04T06:05:00Z")); });
afterEach(() => { vi.useRealTimers(); });

afterEach(cleanup);
beforeEach(clearPanelCache);

const SEC = 7 as SectionId;
const PANEL: Panel = { areaKm2: 50, members: [
  { station: "LEAD" as never, role: "up", areaKm2: 60, years: { discharge: 40, level: 40 }, regulated: false,
    sameRiver: true },
] };

const sourceWith = (now: Record<string, unknown> | null, panel: Panel | null) => ({
  panelsFor: async () => new Map(panel ? [[SEC, panel]] : []),
  panelRoutes: async () => [{ station: "LEAD", name: "Lead Creek near Town", lat: 49,
                              lon: -122, role: "up", path: [SEC] }],
  lakeStationsFor: async () => new Map(),
  gaugesOnWater: async () => [], waterFor: async () => null,
  gaugeForSection: async () => null,
  traceToGauge: async () => [],
  gaugeSeries: async () => null,
  gaugeParameters: async () => ["discharge", "level"],
  gaugeNow: async () => (now ? { fetchedAt: Date.now() - 5 * 60_000, value: now } : null),
}) as unknown as WaterSource;

const feed = { index: async () => ({ stations: {
  LEAD: { percentile: 0.15, parameter: "discharge" as const, discharge: 0.15 } } }) };

describe("the conditions panel", () => {
  it("(T569) offers Report a problem, with the water, the gauge charted, its quantity and span and the feed's version filled in", async () => {
    const source = sourceWith({ discharge: 12.5, level: 1.2, percentile: 0.15,
                                standing: "below", at: "2026-09-04T06:00:00Z" }, PANEL);
    const report = vi.fn();
    const menu = { report } as unknown as MenuControls;
    const seen = { ...feed, observations: async () => ({ fetchedAt: Date.UTC(2026, 8, 4, 6, 5) }) as never };
    render(<MenuContext.Provider value={menu}>
             <ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={seen} scroll={false} day={new Date(2026, 8, 4, 12)}
                              reportAbout={{ water: "gnis:3062", place: "Vedder River", part: 1, partLabel: "Vedder Crossing → Fraser River" }} />
           </MenuContext.Provider>);
    await waitFor(() => expect(screen.getByTestId("report-link-water")).toBeTruthy());
    fireEvent.click(screen.getByTestId("report-link-water"));
    await waitFor(() => expect(report).toHaveBeenCalledTimes(1));
    expect(report.mock.calls[0]![0]).toEqual({
      screen: "water · conditions", tab: "Conditions", section: null, water: "gnis:3062", place: "Vedder River", part: 1,
      partLabel: "Vedder Crossing → Fraser River", day: "Sep 4", station: "LEAD", quantity: "Flow", span: "Last 72 hours",
      feed: "2026-09-04T06:05:00.000Z" });
  });

  it("(T2110) with the routes lost the title is still the gauge's name; the code only where the release has none", async () => {
    const title = async (gauges: object[]) => {
      clearPanelCache();
      const source = { ...sourceWith({ discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below", at: "2026-09-04T06:00:00Z" }, PANEL),
                       panelRoutes: async () => { throw new Error("lost"); }, gaugePoints: async () => gauges } as unknown as WaterSource;
      render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={feed} scroll={false} day={new Date(2026, 8, 4, 12)} />);
      await waitFor(() => expect(screen.getByTestId("reading-figure")).toBeTruthy());
      await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
      const said = screen.getByTestId("gauge-title").textContent;
      cleanup();
      return said;
    };
    expect(await title([{ station: "LEAD", name: "Fraser River at Hansard", lat: 54, lon: -121, mag: 7 }])).toBe("Fraser River at Hansard");
    expect(await title([])).toBe("LEAD");
  });

  it("draws the lead donor's reading as the view model finished it", async () => {
    const source = sourceWith({ discharge: 12.5, level: 1.2, percentile: 0.15,
                                standing: "below", at: "2026-09-04T06:00:00Z" }, PANEL);
    render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={feed}
                            scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByTestId("reading-figure")).toBeTruthy());
    // (T367) the gauge card's title is the gauge's name as sourced — the old "AT …" kicker is not drawn
    expect(screen.getByTestId("gauge-title").textContent).toBe("Lead Creek near Town");
    expect(screen.queryByText(readingHeading("Lead Creek near Town"))).toBeNull();
    expect(screen.getByText("12.5")).toBeTruthy();
    expect(screen.getByText("m³/s")).toBeTruthy();
    expect(screen.getByText(`· ${stageLine(1.2)}`)).toBeTruthy();   // (T367) beside the figure, after a dot
    expect(screen.getByText(standingLong(0.15, "below"))).toBeTruthy();
    expect(screen.getByText("Lower than normal · less water than on 9 of 10 days at this time of year")).toBeTruthy();
    // The donor panel above it is drawn for the CHOSEN day.
    expect(screen.getByText("Less water than on 8 of 10 days")).toBeTruthy();
  });

  describe("(T2103) what the water did over the last day, on its own line under the number", () => {
    /** an hourly line of three days that moves by `f` over its last day, ending `end` */
    const line = (f: number, parameter = "discharge", end = "2026-09-04T06:00:00Z") => {
      const t = Date.parse(end), at = Array.from({ length: 73 }, (_, i) => new Date(t - (72 - i) * 3_600_000).toISOString());
      const values = at.map((_, i) => 10 * (i < 48 ? 1 : 1 + ((f - 1) * (i - 48)) / 24));
      return { fetchedAt: t, value: { step: "1h", from: at[0], parameter, at, values, band: at.map(() => null), now: { index: 72, value: values[72] }, forecast: null, models: [] } };
    };
    const show = async (series: unknown, extra: object = {}, parameter: "discharge" | "level" = "discharge", horizon: 0 | "change" = 0, route: object | null = {}) => {
      const source = { ...sourceWith({ discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below", at: "2026-09-04T06:00:00Z", ...extra }, PANEL),
                       panelRoutes: route === null ? () => new Promise(() => {}) : async () => [{ station: "LEAD", name: "Lead Creek near Town", lat: 49, lon: -122, role: "up", path: [SEC], ...route }],
                       gaugeSeries: async () => series } as unknown as WaterSource;
      render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={feed} scroll={false} day={new Date(2026, 8, 4, 12)} parameter={parameter} onParameter={() => {}} horizon={horizon} />);
      await waitFor(() => expect(screen.getByTestId("reading-figure")).toBeTruthy());
      await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
      return screen.queryByTestId("reading-trend")?.textContent ?? null;
    };
    it.each([[3, "Rising"], [1, "Steady"], [0.4, "Falling"]])("a line that ends at x%s: %s", async (f, word) => expect(await show(line(f))).toBe(word));
    it("a level the release calls tidal has no word though the feed does not say so; a level that is not tidal has one; none before the release is read", async () => {
      const said: (string | null)[] = [];
      for (const route of [{}, { tidal: true }, null]) { said.push(await show(line(3, "level"), {}, "level", 0, route)); cleanup(); clearPanelCache(); clearAnswers(); }
      expect(said).toEqual(["Rising", null, null]);
    });
    it("no word: an old line, a tidal level, another quantity's line, or under Change, whose headline has the same words", async () => {
      for (const ask of [() => show(line(3, "discharge", "2026-09-03T12:00:00Z")), () => show(line(3, "level"), { tidal: true }, "level"), () => show(line(3, "level")), () => show(line(3), {}, "discharge", "change")]) {
        expect(await ask()).toBeNull();
        cleanup(); clearPanelCache(); clearAnswers();
      }
    });
  });

  it("(T585 F8, F14) a figure the index did not rank says both times, a kept one says it is the phone's copy — never 'no record'", async () => {
    // the station file is a run ahead of the index (or, offline, a newer kept row): no rank of its own, `rankedAt` names the ranked one
    const base = sourceWith(null, PANEL);
    const source = { ...base, gaugeNow: async () => ({ fetchedAt: Date.now() - 5 * 60_000, kept: true as const, value: {
      discharge: 12.5, level: 1.2, percentile: null, standing: null, at: "2026-09-04T06:00:00Z", parameter: "discharge",
      rankedAt: "2026-09-04T05:00:00Z" } }) } as unknown as WaterSource;
    render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={feed} scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByTestId("reading-figure")).toBeTruthy());
    expect(screen.getByText("The app compared the reading from 2026-09-03 at 22:00 PT with past years. This number is from 2026-09-03 at 23:00 PT.")).toBeTruthy();
    expect(screen.queryByText(standingLong(null))).toBeNull();
    expect(screen.queryByTestId("reading-dot")).toBeNull();              // no rank, no standing dot
    expect(screen.getByTestId("gauge-card-foot").textContent)
      .toBe("Reading saved on this device · observed 2026-09-03 at 23:00 PT · checked 5 min ago");
  });

  it("(T585 F12, F13; T920 owner 2026-11-19: \"we dont need the data release code just the last date\") the card's foot is the reading's date, never the data release", async () => {
    const now = { discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below", at: "2026-09-04T06:00:00Z" };
    render(<ConditionsPanel source={sourceWith(now, PANEL)} section={SEC} palette={LIGHT} feed={feed} scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByTestId("reading-figure")).toBeTruthy());
    const plain = screen.getByTestId("gauge-card-foot").textContent;
    expect(plain).toMatch(/^This gauge's own reading · observed .+ · checked .+ ago$/);
    // (T920, owner 2026-11-19: "we dont need the data release code just the last date") no release line in any build
    expect(screen.queryByTestId("gauge-card-data-release")).toBeNull();
  });

  it("(T1561) the estimate follows the picker's Level where the gauge has a level estimate: its own figures, no \"Flow only\"", async () => {
    // owner 2026-12-13 "one control driving it ... it should drive all" (was T971: the pick was a view of the chart only)
    const both = { index: async () => ({ stations: {
      LEAD: { percentile: 0.15, parameter: "discharge" as const, discharge: 0.15, level: 0.8 } } }) };
    const source = sourceWith({ discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below",
                                at: "2026-09-04T06:00:00Z", parameter: "discharge" }, PANEL);
    const read = async (parameter: "discharge" | "level") => {
      render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={both} parameter={parameter}
                              scroll={false} day={new Date(2026, 8, 4, 12)} horizon={0} onHorizon={() => {}} />);
      await waitFor(() => expect(screen.getByTestId("estimate-tile")).toBeTruthy());
      await waitFor(() => expect(screen.getByTestId("panel-horizons")).toBeTruthy());
      const note = screen.queryByTestId("estimate-ranked-on")?.textContent ?? null;
      const out = { estimate: screen.getByTestId("estimate-tile").textContent!.replace(note ?? "", ""),
                    horizons: screen.getByTestId("panel-horizons").textContent, flowOnly: screen.queryByText("Flow only"), note };
      cleanup();
      clearPanelCache();
      return out;
    };
    const flow = await read("discharge");
    const level = await read("level");
    expect(level.estimate).not.toBe(flow.estimate);   // the level estimate, not flow's
    expect(level.horizons).toBe(flow.horizons);
    expect(level.flowOnly).toBeNull();
    // the headline is in the quantity the card shows, so it has nothing to add; where it is not, the box says so (rankedOnWords, below)
    expect([flow.note, level.note]).toEqual([null, null]);
    expect(rankedOnWords("discharge")).toBe("(compared by flow)");
  });

  it("(T1561) ONE control: with the strip drawn the chart has no Flow | Level of its own, and the strip's pick moves headline and chart together", async () => {
    const both = { index: async () => ({ stations: {
      LEAD: { percentile: 0.15, parameter: "discharge" as const, discharge: 0.15, level: 0.8 } } }) };
    const source = sourceWith({ discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below",
                                at: "2026-09-04T06:00:00Z", parameter: "discharge" }, PANEL);
    const props = { source, section: SEC, palette: LIGHT, feed: both, scroll: false, day: new Date(2026, 8, 4, 12), horizon: 0 as const, onHorizon: () => {} };
    const at = async (parameter: "discharge" | "level") => {
      render(<ConditionsPanel {...props} parameter={parameter} onParameter={() => {}} />);
      await waitFor(() => expect(screen.getByTestId("estimate-tile")).toBeTruthy());
      await waitFor(() => expect(screen.getByTestId("reading-figure")).toBeTruthy());
      expect(screen.queryByTestId("chart-quantity")).toBeNull();
      expect(screen.getByTestId("card-show")).toBeTruthy();
      const out = { estimate: screen.getByTestId("estimate-tile").textContent, figure: screen.getByTestId("reading-figure").textContent };
      cleanup(); clearPanelCache();
      return out;
    };
    const flow = await at("discharge");
    const level = await at("level");
    expect(level.estimate).not.toBe(flow.estimate);
    expect(level.figure).not.toBe(flow.figure);
  });

  // no strip (no horizon control on this card): the chart keeps its own switch, there is no other
  it("(T1561) without the strip the chart keeps its own Flow | Level", async () => {
    const source = sourceWith({ discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below",
                                at: "2026-09-04T06:00:00Z", parameter: "discharge" }, PANEL);
    render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={feed} parameter="discharge" onParameter={() => {}}
                            scroll={false} day={new Date(2026, 8, 4, 12)} horizon={0} />);
    await waitFor(() => expect(screen.getByTestId("reading-figure")).toBeTruthy());
    expect(screen.queryByTestId("card-show")).toBeNull();
    expect(screen.getByTestId("chart-quantity")).toBeTruthy();
  });

  it("never puts one quantity's figure under the other's chart (T567)", async () => {
    // a station that reports both, ranked in flow: under a LEVEL chart the figure is the level, its standing says it was ranked on flow
    const both = sourceWith({ discharge: 197, level: 2.18, percentile: 0.27, standing: "below",
                              at: "2026-09-04T06:00:00Z", parameter: "discharge" }, PANEL);
    render(<ConditionsPanel source={both} section={SEC} palette={LIGHT} feed={feed} parameter="level"
                            scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByTestId("reading-figure")).toBeTruthy());
    expect([screen.getByTestId("reading-figure").textContent, screen.queryByText("m")?.textContent])
      .toEqual(["2.18", "m"]);
    expect(screen.getByText(`${standingLong(0.27, "below")} (compared by flow)`)).toBeTruthy();
    expect(screen.queryByText("m³/s")).toBeNull();
    cleanup();
    clearPanelCache();
    // a station that reports level only, asked for flow: the words, no figure
    const levelOnly = sourceWith({ discharge: null, level: 1.548, percentile: 0.66, standing: "normal",
                                   at: "2026-09-04T06:00:00Z", parameter: "level" }, PANEL);
    render(<ConditionsPanel source={levelOnly} section={SEC} palette={LIGHT} feed={feed} parameter="discharge"
                            scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByTestId("reading-other-quantity")).toBeTruthy());
    expect(screen.getByTestId("reading-other-quantity").textContent)
      .toBe("Reports water level only today, not flow. Choose Level to see the reading.");
    expect(screen.queryByTestId("reading-figure")).toBeNull();
    cleanup();
    clearPanelCache();
    // (T2144) the button under it is the way there: the one control's Level. MUTATION: `reading-see-level` not drawn, or it picks nothing
    const pick = vi.fn();
    render(<ConditionsPanel source={levelOnly} section={SEC} palette={LIGHT} feed={feed} parameter="discharge" onParameter={pick}
                            scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByTestId("reading-see-level").textContent).toBe("See the water level"));
    fireEvent.click(screen.getByTestId("reading-see-level"));
    expect(pick.mock.calls).toEqual([["level"]]);
  });

  it("(T1867) under Level the gauge is said by its level's own rank, under Flow by its flow's: never one box far lower and the next far higher by flow", async () => {
    // the Stikine at Telegraph Creek, 2026-12-24
    const stikine = sourceWith({ discharge: 182, level: 1.176, percentile: 0.95, standing: "much-above", at: "2026-09-04T06:00:00Z", parameter: "discharge",
                                 ranks: { discharge: 0.95, level: 0.05 } }, PANEL);
    const index = { index: async () => ({ stations: { LEAD: { percentile: 0.95, parameter: "discharge" as const, discharge: 0.95, level: 0.05 } } }) };
    const said = async (parameter: "discharge" | "level") => {
      clearPanelCache();
      render(<ConditionsPanel source={stikine} section={SEC} palette={LIGHT} theme="light" feed={index} parameter={parameter} scroll={false} day={new Date(2026, 8, 4, 12)} />);
      await waitFor(() => expect(screen.getByTestId("reading-dot")).toBeTruthy());
      const out = [screen.getByTestId("reading-figure").textContent, screen.queryByText(standingLong(0.05)) !== null, screen.queryByText(standingLong(0.95)) !== null, screen.queryByText(/compared by/), screen.queryByTestId("reading-level-apart")?.textContent ?? null];
      cleanup();
      return out;
    };
    expect([await said("level"), await said("discharge")]).toEqual([["1.18", true, false, null, "The flow at this gauge is far higher than normal."], ["182", false, true, null, null]]);
  });

  it("(T830) offers Level for a station that reads a level live with no band, and shows it unranked in Python's words", async () => {
    // Capilano at Canyon (08GA031): a flow band only in the bundle; the index says it reports flow AND level (0.998 m)
    const capilano = (reports: readonly string[] | undefined) => ({
      ...sourceWith({ discharge: 25.7, level: 0.998, percentile: 0.54, standing: "normal", at: "2026-09-04T06:00:00Z",
                      parameter: "discharge", ...(reports ? { reports } : {}) }, PANEL),
      gaugeParameters: async () => ["discharge"],
    }) as unknown as WaterSource;
    render(<ConditionsPanel source={capilano(["discharge", "level"])} section={SEC} palette={LIGHT} theme="light" feed={feed}
                            scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByRole("radio", { name: "Level" })).toBeTruthy());
    expect(screen.getByTestId("reading-dot")).toBeTruthy();                 // under Flow: ranked, as before
    fireEvent.click(screen.getByRole("radio", { name: "Level" }));
    await waitFor(() => expect(screen.getByTestId("reading-no-record")).toBeTruthy());
    expect([screen.getByTestId("reading-figure").textContent, screen.getByTestId("reading-no-record").textContent])
      .toEqual(["1.00", NO_RECORD_LINE]);                     // (T830) a level to two decimals: never "1"
    expect(screen.queryByTestId("reading-dot")).toBeNull();                 // no rank, no standing dot
    expect(screen.queryByText(`${standingLong(0.54, "normal")} (compared by flow)`)).toBeNull();
    expect(screen.queryByTestId("reading-other-quantity")).toBeNull();
    cleanup();
    clearPanelCache();
    // a feed from before `reports`: no Level choice, as before
    render(<ConditionsPanel source={capilano(undefined)} section={SEC} palette={LIGHT} feed={feed}
                            scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByTestId("reading-figure")).toBeTruthy());
    expect(screen.queryByRole("radio", { name: "Level" })).toBeNull();
  });

  it("on a forecast day the card says its figure is today's and gives the day asked its own line (T567)", async () => {
    const ahead = { index: async () => ({ stations: {
      LEAD: { percentile: 0.15, parameter: "discharge" as const, discharge: 0.15,
              ahead: { "3": { percentile: 0.4, discharge: 0.4 } } } } }) };
    const source = sourceWith({ discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below",
                                at: "2026-09-04T06:00:00Z" }, PANEL);
    render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={ahead} parameter="discharge"
                            horizon={3} scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByTestId("reading-scope")).toBeTruthy());
    expect([screen.getByTestId("reading-scope").textContent, screen.getByTestId("reading-figure").textContent,
            screen.getByTestId("reading-forecast").textContent])
      .toEqual(["Today's reading", "12.5", "Mon 7 Sep, forecast: Reads normal · less water than on 6 of 10 days."]);
  });

  /*
   * (T823, owner 2026-11-16: "Allow, with a warning") THE SMALL-WATER SENTENCE rides on the panel the release hands over
   * (`Panel.small`: Python's flags and the conditions meta's words); the card shows it, word for word, only while the
   * gauge it shows is a flagged one — the lead, or the reader's pick. Mutations: showing it for any flagged member (not
   * the shown one) fails "an unflagged lead"; dropping it from the card fails "a flagged lead"; reading `leadOver`'s lead
   * instead of the pick's fails "a picked flagged gauge".
   */
  describe("(T823) the small-water warning beside the gauge shown", () => {
    const WORDS = "the release's own sentence, as Python wrote it";
    const NOW = { discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below", at: "2026-09-04T06:00:00Z" };
    const show = async (panel: Panel) => {
      render(<ConditionsPanel source={sourceWith(NOW, panel)} section={SEC} palette={LIGHT} feed={feed}
                              scroll={false} day={new Date(2026, 8, 4, 12)} />);
      await waitFor(() => expect(screen.getByTestId("reading-figure")).toBeTruthy());
    };
    it("a flagged lead: the sentence, whole", async () => {
      await show({ ...PANEL, small: { stations: ["LEAD" as never], text: WORDS } });
      expect(screen.getByTestId("small-water").textContent).toBe(WORDS);
    });
    it("an unflagged lead (another member flagged), or no flags at all: no sentence", async () => {
      await show({ ...PANEL, small: { stations: ["OTHER" as never], text: WORDS } });
      expect(screen.queryByTestId("small-water")).toBeNull();
      cleanup(); clearPanelCache();
      await show(PANEL);
      expect(screen.queryByTestId("small-water")).toBeNull();
    });
    it("a picked flagged gauge: the sentence comes with the pick", async () => {
      const big = { ...PANEL.members[0]!, station: "BIG" as never, areaKm2: 9000 };
      const panel: Panel = { ...PANEL, members: [...PANEL.members, big], small: { stations: ["BIG" as never], text: WORDS } };
      const source = { ...sourceWith(NOW, panel) as object,
        panelRoutes: async () => [{ station: "LEAD", name: "Lead Creek near Town", lat: 49, lon: -122, role: "up", path: [SEC] },
                                  { station: "BIG", name: "Big River at Town", lat: 49.1, lon: -122, role: "down", path: [SEC] }],
      } as unknown as WaterSource;
      const both = { index: async () => ({ stations: {
        LEAD: { percentile: 0.15, parameter: "discharge" as const, discharge: 0.15 },
        BIG: { percentile: 0.5, parameter: "discharge" as const, discharge: 0.5 } } }) };
      render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={both} scroll={false}
                              day={new Date(2026, 8, 4, 12)} />);
      await waitFor(() => expect(screen.getByTestId("gauge-title").textContent).toBe("Lead Creek near Town"));
      expect(screen.queryByTestId("small-water")).toBeNull();
      fireEvent.click(screen.getByTestId("gauge-pick"));
      fireEvent.click(screen.getByRole("radio", { name: /Big River at Town/ }));
      await waitFor(() => expect(screen.getByTestId("gauge-title").textContent).toBe("Big River at Town"));
      expect(screen.getByTestId("small-water").textContent).toBe(WORDS);
    });
  });

  it("refuses in words where no gauge may speak", async () => {
    render(<ConditionsPanel source={sourceWith(null, null)} section={SEC} palette={LIGHT}
                            feed={feed} scroll={false} />);
    await waitFor(() => expect(screen.getByText(noGaugeSentence())).toBeTruthy());
  });

  it("(T1855) the gauge's card says its water temperature and when it was measured, and nothing where the gauge gives none", async () => {
    const now = { discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below", at: "2026-09-04T06:00:00Z" };
    const warm = { index: async () => ({ stations: { LEAD: { percentile: 0.15, parameter: "discharge" as const, discharge: 0.15,
      temperatureC: 4.1, temperatureAt: "2026-09-04T11:00:00Z" } } }) };
    render(<ConditionsPanel source={sourceWith(now, PANEL)} section={SEC} palette={LIGHT} feed={warm} scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByTestId("gauge-temperature").textContent).toBe("Water 4.1 °C, measured at 04:00 PT"));
    cleanup();
    render(<ConditionsPanel source={sourceWith(now, PANEL)} section={SEC} palette={LIGHT} feed={feed} scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByTestId("reading-figure")).toBeTruthy());
    expect(screen.queryByTestId("gauge-temperature")).toBeNull();
  });

  it("(T1851) refuses with the gauge the river has elsewhere, and a tap on its row opens it; one the feed lacks is not offered", async () => {
    const refused = (stations: string[]) => ({ ...sourceWith(null, null),
      gaugesOnWater: async () => stations.map((station) => ({ station, name: `Gauge ${station}` })),
      waterFor: async () => ({ name: "Lead River", kind: "stream" }) }) as unknown as WaterSource;
    const onGauge = vi.fn();
    render(<ConditionsPanel source={refused(["LEAD", "SILENT"])} section={SEC} palette={LIGHT} feed={feed} scroll={false} onGauge={onGauge} />);
    await waitFor(() => expect(screen.getByText("The app cannot show conditions here. This river has a gauge, but not one that fits this part.")).toBeTruthy());
    expect(screen.queryByText(noGaugeSentence())).toBeNull();
    expect(screen.queryByTestId("gauge-elsewhere-SILENT")).toBeNull();
    fireEvent.click(screen.getByTestId("gauge-elsewhere-LEAD"));
    expect(onGauge.mock.calls).toEqual([["LEAD"]]);
    cleanup();
    render(<ConditionsPanel source={refused(["SILENT"])} section={SEC} palette={LIGHT} feed={feed} scroll={false} onGauge={onGauge} />);
    await waitFor(() => expect(screen.getByText(noGaugeSentence())).toBeTruthy());
  });

  it("(T1342, T105) a panel with gauges but no catchment area is not refused: its gauge's reading is drawn and the fit is not none", async () => {
    const source = sourceWith({ discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below", at: "2026-09-04T06:00:00Z" },
                              { ...PANEL, areaKm2: null } as unknown as Panel);
    render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={feed} scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByTestId("reading-figure")).toBeTruthy());
    expect(screen.queryByText(noGaugeSentence())).toBeNull();
  });

  it("hands the map's quantity to the donor panel, so a tidal lead is disclosed in Level only (T78)", async () => {
    const tidalSource = (base: WaterSource) => ({
      ...base,
      panelRoutes: async () => [{ station: "LEAD", name: "Lead Creek near Town", lat: 49, lon: -122, role: "up",
                                  path: [SEC], tidal: true }],
    }) as unknown as WaterSource;
    const both = { index: async () => ({ stations: {
      LEAD: { percentile: 0.15, parameter: "discharge" as const, discharge: 0.15, level: 0.4 } } }) };
    const source = tidalSource(sourceWith({ discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below",
                                            at: "2026-09-04T06:00:00Z" }, PANEL));
    const fold = () => fireEvent.click(screen.getByRole("button", { name: CONDITIONS_WORDS.fold }));
    render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={both} parameter="level"
                            scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByRole("button", { name: CONDITIONS_WORDS.fold })).toBeTruthy());
    fold();
    await waitFor(() => expect(screen.getByText(TIDAL_NOTE)).toBeTruthy());
    cleanup();
    clearPanelCache();
    render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={both} parameter="discharge"
                            scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByRole("button", { name: CONDITIONS_WORDS.fold })).toBeTruthy());
    fold();
    await waitFor(() => expect(screen.getByText(standingLong(0.15, "below"))).toBeTruthy());
    expect(screen.queryByText(TIDAL_NOTE)).toBeNull();
  });

  it("discloses a lake's backwater on a backed-up lead in Level only, in its own words (T160)", async () => {
    const backedSource = (base: WaterSource) => ({
      ...base,
      panelRoutes: async () => [{ station: "LEAD", name: "Lead Creek near the Mouth", lat: 49, lon: -122, role: "up",
                                  path: [SEC], backwater: true }],
    }) as unknown as WaterSource;
    const both = { index: async () => ({ stations: {
      LEAD: { percentile: 0.15, parameter: "discharge" as const, discharge: 0.15, level: 0.4 } } }) };
    const source = backedSource(sourceWith({ discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below",
                                             at: "2026-09-04T06:00:00Z" }, PANEL));
    const fold = () => fireEvent.click(screen.getByRole("button", { name: CONDITIONS_WORDS.fold }));
    render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={both} parameter="level"
                            scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByRole("button", { name: CONDITIONS_WORDS.fold })).toBeTruthy());
    fold();
    await waitFor(() => expect(screen.getByText(BACKWATER_NOTE)).toBeTruthy());
    expect(screen.queryByText(TIDAL_NOTE)).toBeNull();
    cleanup();
    clearPanelCache();
    render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={both} parameter="discharge"
                            scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByRole("button", { name: CONDITIONS_WORDS.fold })).toBeTruthy());
    fold();
    await waitFor(() => expect(screen.getByText(standingLong(0.15, "below"))).toBeTruthy());
    expect(screen.queryByText(BACKWATER_NOTE)).toBeNull();
  });
});

describe("the Conditions tab's Source row (T991 round 3, owner 2026-11-22)", () => {
  it("heads the Sources and notes fold with the tab's own authorities, shown closed; the chevron alone opens the verbatim credits", async () => {
    const feed = { index: async () => ({ stations: { LEAD: { percentile: 0.15, parameter: "discharge" as const, discharge: 0.15 } } }) };
    const source = sourceWith({ discharge: 12.5, percentile: 0.15, standing: "below", at: "2026-09-04T06:00:00Z" }, PANEL);
    render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={feed} credits={["Hydrometric data: Environment and Climate Change Canada"]}
                            scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByRole("button", { name: CONDITIONS_WORDS.fold })).toBeTruthy());
    const row = screen.getByTestId("conditions-sources");
    // no synopsis, no DFO: those are the Regulations tab's ("condition sources don't need to be on regulations", and back)
    expect(row.textContent).toBe("SourceEnvironment Canada ↗BC River Forecast Centre ↗Open-Meteo ↗");
    expect(screen.queryByText("Hydrometric data: Environment and Climate Change Canada")).toBeNull();
    const toggle = screen.getByRole("button", { name: CONDITIONS_WORDS.fold });
    expect(toggle.contains(row)).toBe(false);
    fireEvent.click(toggle);
    await waitFor(() => expect(screen.getByText("Hydrometric data: Environment and Climate Change Canada")).toBeTruthy());
    expect(screen.getAllByTestId("conditions-sources")).toHaveLength(1);
  });
});

describe("the Change block, mounted (T144)", () => {
  // The station's change as the feed writes it: ELF alone (no flood model running), so the low-water caveat.
  const low = { models: ["ELF"], lowWater: true, reach: { ELF: "2026-09-08" }, dir: "fall", base: 1,
                peak: { day: "2026-09-04", ratio: 1, value: 1, back: null },
                trough: { day: "2026-09-08", ratio: 0.4, value: 0.4, back: null },
                days: [["2026-09-04", 1, 1], ["2026-09-08", 0.4, 0.4]] };
  const elfRun = { model: "ELF", issuedAt: "2026-09-04T09:00:00", horizonDays: 30, value: 5, extreme: "min",
                   min: 5, ave: 8, max: 12, unit: "m3/s", disclaimer: null,
                   series: { step: "1d", at: ["2026-09-04"], mid: [12], lo: [12], hi: [12] },
                   change: { ...low, base: 12, models: undefined } };
  const series = (change: unknown) => ({ fetchedAt: Date.now(), value: {
    step: "1h", from: "2026-09-04T00:00:00Z", parameter: "discharge", at: [], values: [], band: [], now: null,
    forecast: elfRun, forecasts: [elfRun], priorYears: [], change } });

  it("draws the publisher's source line and the low-water caveat it carries", async () => {
    const source = { ...sourceWith({ discharge: 12, level: null, percentile: 0.15, standing: "below",
                                     at: "2026-09-04T06:00:00Z" }, PANEL),
                     gaugeSeries: async () => series(low) } as unknown as WaterSource;
    render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={feed} horizon="change"
                            scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByTestId("change-block")).toBeTruthy());
    // (T1824) the short sentence stands on the page, the rest in its fold
    expect(screen.getByText(changeBrief(low as never, "2026-09-04"))).toBeTruthy();
    expect(screen.queryByText(changeSourceLine(low as never, "2026-09-04"))).toBeNull();
    expect(screen.queryByTestId("change-more")).toBeNull();
    // the block is drawn anew when the gauge's data settles, and the fold starts closed: press until the settled one is open
    await waitFor(() => {
      if (!screen.queryByTestId("change-more")) fireEvent.click(within(screen.getByTestId("change-block")).getByText("More details"));
      expect(screen.getByTestId("change-more")).toBeTruthy();
    });
    expect(screen.getByTestId("change-more").textContent).toBe("The water is still falling on the last day shown.This is the ELF forecast.");
    expect(screen.getByTestId("change-caveat").textContent).toBe(CHANGE_LOW_WATER);
  });

  it("(T2104) the time cells stand only with their chart: none under Change, all three on a day", async () => {
    const source = { ...sourceWith({ discharge: 12, level: null, percentile: 0.15, standing: "below",
                                     at: "2026-09-04T06:00:00Z" }, PANEL),
                     gaugeSeries: async () => series(low) } as unknown as WaterSource;
    const panel = (horizon: 0 | "change") => <ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={feed} horizon={horizon}
                                                              scroll={false} day={new Date(2026, 8, 4, 12)} />;
    const drawn = render(panel("change"));
    await waitFor(() => expect([!!screen.queryByTestId("change-block"), screen.queryByTestId("chart-span")]).toEqual([true, null]));
    drawn.rerender(panel(0));
    await waitFor(() => expect(within(screen.getByTestId("chart-span")).getAllByRole("radio").map((r) => r.textContent)).toEqual(["72 h", "1 week", "Year"]));
  });

  it("an older feed with no station change lists the runs and says no caveat", async () => {
    const source = { ...sourceWith({ discharge: 12, level: null, percentile: 0.15, standing: "below",
                                     at: "2026-09-04T06:00:00Z" }, PANEL),
                     gaugeSeries: async () => series(undefined) } as unknown as WaterSource;
    render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={feed} horizon="change"
                            scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByTestId("change-block")).toBeTruthy());
    expect(screen.getByText("ELF: falls to about 40% of today's flow by Tue, still falling on the last day shown."))
      .toBeTruthy();
    expect(screen.queryByTestId("change-caveat")).toBeNull();
  });

  // T157: the day line at the COFFEE -> CLEVER handover is drawn as a handover (a gap and a tick), never a fall.
  // Mutation: the ChangeBlock not drawing `spark.handovers` -> fails.
  it("marks where COFFEE stops on the joined change's day line", async () => {
    const joined = { ...low, models: ["CLEVER", "COFFEE"], lowWater: false, dir: "rise",
                     reach: { CLEVER: "2026-09-08", COFFEE: "2026-09-05" },
                     peak: { day: "2026-09-05", ratio: 3, value: 3, back: null, until: "2026-09-05" },
                     trough: { day: "2026-09-04", ratio: 1, value: 1, back: null },
                     days: [["2026-09-04", 1, 1], ["2026-09-05", 2, 3], ["2026-09-06", 1, 1.1], ["2026-09-08", 1, 1]] };
    const source = { ...sourceWith({ discharge: 12, level: null, percentile: 0.15, standing: "below",
                                     at: "2026-09-04T06:00:00Z" }, PANEL),
                     gaugeSeries: async () => series(joined) } as unknown as WaterSource;
    render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={feed} horizon="change"
                            scroll={false} day={new Date(2026, 8, 4, 12)} />);
    await waitFor(() => expect(screen.getByTestId("change-block")).toBeTruthy());
    expect(screen.getAllByTestId("change-handover").map((e) => e.getAttribute("d"))).toEqual(["M118,0 L118,120"]);   // (T367) the one Change chart, 120 tall: the tick spans it
    expect(screen.getByRole("img", { name: /COFFEE's forecast ends tomorrow$/ })).toBeTruthy();
    // (T157 review: "Peak Sun" under the tick read as the tick's label) (T367) the mark's words are the chart's key
    // now, beside a dot like the mark — never under the line where the tick stands
    expect(screen.getByText("● Peak tomorrow")).toBeTruthy();
  });

  // T144 review — owner "no elf": the chart under a CLEVER+COFFEE change drew the freshest run, ELF.
  it("charts the change's own lead model under Change, the freshest run elsewhere", async () => {
    const joined = { ...low, models: ["CLEVER", "COFFEE"], lowWater: false,
                     reach: { CLEVER: "2026-09-08", COFFEE: "2026-09-08" } };
    for (const [horizon, want] of [["change", "CLEVER"], [0, undefined]] as const) {
      const asked: (string | undefined)[] = [];
      clearPanelCache();
      const source = { ...sourceWith({ discharge: 12, level: null, percentile: 0.15, standing: "below",
                                       at: "2026-09-04T06:00:00Z" }, PANEL),
                       gaugeSeries: async (_s: unknown, _sp: unknown, _p: unknown, model?: string) =>
                         (asked.push(model), series(joined)) } as unknown as WaterSource;
      const { unmount } = render(<ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={feed}
                                                  horizon={horizon} scroll={false} day={new Date(2026, 8, 4, 12)} />);
      await waitFor(() => expect(asked.length).toBeGreaterThan(0));
      await waitFor(() => expect(asked.includes(want)).toBe(true));
      // the chart is asked for the lead model and never for another named one
      expect([...new Set(asked)].filter((m) => m !== undefined)).toEqual(want ? [want] : []);
      unmount();
    }
  });
});

describe("the conditions panel in a water's views", () => {
  it("takes the view swipe on its body (inside its ScrollView, as the Regulations view does)", async () => {
    Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: 390 });
    window.dispatchEvent(new Event("resize"));
    const release = vi.fn(() => null);
    const swipe = { enabled: true, starts: () => true, offset: (dx: number) => dx, release };
    const views: WaterViews = { views: ["regs", "conditions"], on: "conditions", onView: () => {}, onBack: () => {},
                                backLabel: "Conditions", close: () => {}, closeLabel: "Close, back to Conditions",
                                swipe: null, bodySwipe: swipe };
    render(
      <GestureHandlerRootView>
        <WaterViewsContext.Provider value={views}>
          <ConditionsPanel source={sourceWith(null, null)} section={SEC} palette={LIGHT} feed={feed} />
        </WaterViewsContext.Provider>
      </GestureHandlerRootView>);
    await waitFor(() => expect(screen.getByText(noGaugeSentence())).toBeTruthy());
    // the detector registers in a passive effect, and `waitFor` runs outside act: it can resolve on the commit that drew
    // the text before that effect has run (CI, 2026-11-12: "Handler with id ... cannot be found"). Wait for the handler.
    await waitFor(() => getByGestureTestId("view-swipe-conditions"));
    act(() => {
      fireGestureHandler(getByGestureTestId("view-swipe-conditions"), [
        { absoluteX: 200, translationX: 0, translationY: 0 },
        { absoluteX: 80, translationX: -120, translationY: 0, velocityX: 0 }]);
    });
    expect(release.mock.calls).toEqual([[-120, 0, 0]]);
  });
});

describe("(T508) the panel says it is drawn whole only once its first answers are in", () => {
  it("held while the reading, the routes and the chart come in late; at its word, what it draws is what it keeps", async () => {
    const { PaneReadyContext } = await import("./shell/paneReveal");
    const late = <T,>(ms: number, v: T) => new Promise<T>((ok) => setTimeout(() => ok(v), ms));
    const base = sourceWith({ discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below", at: "2026-09-04T06:00:00Z" }, PANEL);
    const source = { ...base,
      gaugeNow: (...a: unknown[]) => late(150, null).then(() => (base.gaugeNow as (...x: unknown[]) => unknown)(...a)),
      panelRoutes: (...a: unknown[]) => late(250, null).then(() => (base.panelRoutes as (...x: unknown[]) => unknown)(...a)),
    } as unknown as WaterSource;
    let waits = 0, atWord: string | null = null;
    const hold = { wait: () => { waits += 1; return () => { atWord ??= document.body.textContent ?? ""; }; } };
    render(
      <PaneReadyContext.Provider value={hold}>
        <ConditionsPanel source={source} section={SEC} palette={LIGHT} feed={feed} scroll={false} day={new Date(2026, 8, 4, 12)} />
      </PaneReadyContext.Provider>);
    expect(waits).toBeGreaterThan(0);                  // it waits from its first draw
    await waitFor(() => expect(atWord).not.toBeNull(), { timeout: 10_000 });
    expect(atWord).toContain("12.5");                  // the reading was in at its word
    // settled: the text unchanged for 500 ms after the last late answer (routes at 250 ms)
    let was = "", since = Date.now();
    await waitFor(() => { const now = document.body.textContent ?? "";
                          if (now !== was) { was = now; since = Date.now(); } expect(Date.now() - since).toBeGreaterThan(500); },
                  { timeout: 10_000, interval: 50 });
    expect(atWord).toBe(document.body.textContent);
  }, 20_000);
});
