/** (T2196) THE GAUGE'S OWN PAGE, drawn from the series the app reads: which forecast it shows, what it credits, and what it says when a read is lost. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { bcWeekdayAbbr, GAUGE_PAGE_WORDS, localDate, setFailureSink } from "@app/core";
import { clearPanelCache } from "@app/ui";
import { GaugeBody } from "./GaugeBody";
import { DISCLAIMER, outlookGauge, runOf } from "./outlookGauge.fixture";
import { LIGHT } from "./theme";

afterEach(cleanup);
beforeEach(() => { clearPanelCache(); credit = ""; });
const said = (id: string) => screen.queryByTestId(id)?.textContent?.replace(/\u00a0/g, " ") ?? null;
const feedOf = (row: object = {}) => ({ index: async () => ({ stations: { G: { percentile: 0.45, parameter: "discharge", ...row } } }) }) as never;
let credit = "";
const page = (o: Parameters<typeof outlookGauge>[0], row?: object) => render(<GaugeBody source={outlookGauge(o) as never} station={"G" as never} palette={LIGHT} feed={feedOf(row)} onCredit={(t) => { credit = t; }} />);

describe("the forecast at a gauge", () => {
  it("the Province's run is drawn, and its own words go to the page's sources", async () => {
    page({ runs: [runOf("CLEVER")] });
    await waitFor(() => expect(screen.queryByTestId("next-days")).toBeTruthy());
    expect([said("next-days-none"), screen.queryByText(DISCLAIMER)]).toEqual([null, null]);
    await waitFor(() => expect(credit).toBe(DISCLAIMER));
  });
  // MUTATION PIN: the first run there is, drawn unasked. ELF and our own are drawn only when a reader picks them
  it.each(["ELF", "RIFFLE"])("a gauge with %s alone draws none unasked", async (model) => {
    page({ runs: [runOf(model)] });
    await waitFor(() => expect(said("next-days-none")).toBe("No forecast for this gauge"));
    expect(credit).toBe("");
  });
  // MUTATION PIN: the dam asked for after the forecast is drawn
  it("below a dam the Province's run is not shown, nor where the dam can't be told ahead", async () => {
    page({ runs: [runOf("COFFEE")] }, { dam: { kind: "dam", warns: "no" } });
    await waitFor(() => expect(said("next-days-none")).toBe("The dam controls the flow"));
    expect([said("now-dam"), document.body.textContent!.includes("COFFEE")]).toEqual(["Below a dam. Flow can jump without warning.", false]);
  });
  // (T2213) while our own forecast is off, the Province's is drawn there as at any gauge: the map colours its days by it
  it("below a dam that can be told ahead, with our own forecast off, the Province's run is drawn under the dam's line", async () => {
    page({ runs: [runOf("COFFEE")] }, { dam: { kind: "dam", warns: "well" } });
    await waitFor(() => expect(screen.queryByTestId("next-days-look")).toBeTruthy());
    expect([said("now-dam"), said("next-days-none")]).toEqual(["Below a dam. Flow can jump without warning.", null]);
  });
  it("below a dam our own run is a range, under its name and its BETA line", async () => {
    page({ runs: [runOf("COFFEE"), runOf("RIFFLE")] }, { dam: { kind: "dam", warns: "well" } });
    await waitFor(() => expect(said("forecast-name")).toContain("RIFFLE"));
    expect(said("next-days-none")).toBeNull();
  });
});

describe("(T2213) a gauge that is silent now", () => {
  const silent = { reading: { at: new Date(Date.now() - 30 * 3_600_000).toISOString(), observedAt: new Date(Date.now() - 30 * 3_600_000).toISOString(), percentile: null, standing: "no-record" } } as never;
  const day = (n: number) => new Date(Date.parse(`${localDate(Date.now())}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
  const name = (n: number) => bcWeekdayAbbr(Date.parse(`${day(n)}T20:00:00Z`));
  const change = (o: object = {}) => ({ percentile: null, change: { discharge: 0.9, models: ["CLEVER"], dir: "rise", ratio: 4.1, day: day(4), ...o } });
  // MUTATION PIN: the strip drawn with a reading only. The map's arrow led to a page that said nothing of the flood
  it("still says what is coming, with the height where it is known, and what stands above it", async () => {
    page(silent, { ...change({ percentile: 0.95 }), dam: { kind: "dam", warns: "well" } });
    await waitFor(() => expect(said("rising-strip")).toBe(`Rising fast: very high ${name(4)}`));
    expect([screen.queryByTestId("gauge-no-reading") !== null, screen.queryByTestId("water-now"), said("now-dam")]).toEqual([true, null, "Below a dam. Flow can jump without warning."]);
    cleanup(); clearPanelCache();
    page(silent, change());
    await waitFor(() => expect(said("rising-strip")).toBe(`Rising fast ${name(4)}`));
  });
  it("keeps a dam's warning through the last day it names, with that day's name as on the days before", async () => {
    const by = localDate(Date.now());
    page(silent, { dam: { kind: "dam", warns: "well" }, warning: { by } });
    await waitFor(() => expect(said("rising-strip")).toBe(`Big rise likely by ${new Intl.DateTimeFormat("en-CA", { weekday: "short", timeZone: "America/Vancouver" }).format(Date.now()).replace(".", "")}`));
  });
  it("says nothing of a rise that only the low-water forecast has", async () => {
    page(silent, change({ models: ["ELF"], lowWater: true }));
    await waitFor(() => expect(screen.queryByTestId("gauge-no-reading")).toBeTruthy());
    await new Promise((go) => setTimeout(go, 20));
    expect(screen.queryByTestId("rising-strip")).toBeNull();
  });
});

describe("(T2213) the water's temperature", () => {
  it("is on the gauge's page where the gauge measures it, with the time as the line under it has", async () => {
    page({}, { temperatureC: 5.8, temperatureAt: "2027-01-02T22:00:00Z" });
    await waitFor(() => expect(said("gauge-temperature")).toBe("Water 5.8 °C, measured at 3:00 p.m. PT"));
  });
});

describe("a lost read", () => {
  it("the next days and past years are said to be missing, and Try again brings them", async () => {
    let lost = true;
    page({ runs: [runOf("CLEVER")], lost: () => lost });
    await waitFor(() => expect(screen.queryByTestId("outlook-pending")?.querySelector("[role=button]")).toBeTruthy());
    expect(screen.queryByTestId("next-days")).toBeNull();
    lost = false;
    fireEvent.click(screen.getByTestId("outlook-pending").querySelector("[role=button]")!);
    await waitFor(() => expect(screen.queryByTestId("next-days")).toBeTruthy());
    expect(screen.queryByTestId("outlook-pending")).toBeNull();
  });
});

describe("the word is about the number beside it", () => {
  // MUTATION PIN: a gauge that reads both and is compared by level said "Flow now" over the level's word
  it("a gauge compared by its level says so, and its level first", async () => {
    page({ reading: { level: 3.2, parameter: "level" } });
    await waitFor(() => expect(said("water-now")).toMatch(/^(Water level|Level) nowNormal3.2\d* m · 30 m³\/s/));
  });
  it("a number newer than the compared one keeps its word by its own rank", async () => {
    page({ runs: [runOf("CLEVER")], reading: { percentile: null, standing: "no-record", rankedAt: new Date(Date.now() - 90 * 60_000).toISOString(), ownRank: 0.85, discharge: 90 } });
    await waitFor(() => expect(said("now-word")).toBe("High"));
    await waitFor(() => expect(screen.queryByTestId("next-days")).toBeTruthy());   // its own read: later than the word on a slow machine
    expect(said("gauge-standing")).toBeNull();
  });
  // MUTATION PIN: a level the tide moves, with a word and nothing to say that it is the day's average that is compared
  it("a newer level that the tide moves says the average its word is about", async () => {
    page({ reading: { percentile: null, standing: "no-record", rankedAt: new Date(Date.now() - 90 * 60_000).toISOString(), ownRank: 0.5, discharge: null, level: 3.2, parameter: "level", tidal: true } });
    await waitFor(() => expect(said("gauge-mean")).toMatch(/average.*30/i));
    expect(said("now-word")).toBe("Normal");
    // (T2213) each tide crosses all five steps, which are of daily averages: the plain chart stands there
    expect([said("now-level"), screen.queryByTestId("next-days"), screen.queryByTestId("gauge-detailed-toggle")]).toEqual(["Level now: 3.20 m", null, null]);
  });
});

describe("only readings kept on the phone", () => {
  // MUTATION PIN (the Mac, Bulkley River at Quick with the signal off, 2027-01-02): "No forecast for this gauge", where its forecast had only not been read
  it("says nothing of a forecast, says that the past years are missing, and Try again brings both", async () => {
    let kept = true;
    page({ runs: [runOf("CLEVER")], kept: () => kept });
    await waitFor(() => expect(screen.queryByTestId("past-year-pending")?.querySelector("[role=button]")).toBeTruthy());
    expect([screen.queryByTestId("next-days") !== null, said("next-days-none"), screen.queryByTestId("past-year"), said("now-word")]).toEqual([true, null, null, "Normal"]);
    kept = false;
    fireEvent.click(screen.getByTestId("past-year-pending").querySelector("[role=button]")!);
    await waitFor(() => expect(screen.queryByTestId("past-year")).toBeTruthy());
    expect([screen.queryByTestId("past-year-pending"), said("next-days-none"), screen.queryByTestId("next-days-look") !== null]).toEqual([null, null, true]);
  });
});

describe("(T1194, T1205) a reading that fails or grows old", () => {
  it("a feed that fails: said and reported, with no number and no word", async () => {
    const sent: string[] = [];
    setFailureSink((e) => { sent.push((e as Error).message); });
    try {
      const source = { ...outlookGauge(), gaugeNow: async () => { throw new Error("feed 500"); } };
      render(<GaugeBody source={source as never} station={"G" as never} palette={LIGHT} feed={feedOf()} />);
      await waitFor(() => expect(said("gauge-feed-failed")).toBe(GAUGE_PAGE_WORDS.feedFailed));
      expect([sent.includes("feed 500"), screen.queryByTestId("water-now")]).toEqual([true, null]);
    } finally { setFailureSink(null); }
  });
  it("older than 8 hours by the clock: when it last reported, and no number", async () => {
    page({ reading: { at: new Date(Date.now() - 9 * 3_600_000).toISOString(), observedAt: new Date(Date.now() - 9 * 3_600_000).toISOString() } as never });
    await waitFor(() => expect(said("gauge-no-reading")).toMatch(/^No current reading\. Last reported /));
    expect(screen.queryByTestId("water-now")).toBeNull();
  });
});
