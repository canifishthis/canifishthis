/** (T2196) THE GAUGE'S OWN PAGE, drawn from the series the app reads: which forecast it shows, what it credits, and what it says when a read is lost. */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
  it("below a dam our own run is a range, under its name and its BETA line", async () => {
    page({ runs: [runOf("COFFEE"), runOf("RIFFLE")] }, { dam: { kind: "dam", warns: "well" } });
    await waitFor(() => expect(said("forecast-name")).toContain("RIFFLE"));
    expect(said("next-days-none")).toBeNull();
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
