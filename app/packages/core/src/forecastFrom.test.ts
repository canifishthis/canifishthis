/** (T2169) "Forecast from": its words, its order and what each row says, as whole strings. */
import { describe, expect, it } from "vitest";
import { FORECAST_FROM_WORDS, forecastFromName, forecastFromVM, forecastsHere, type ForecastFromDay } from "./forecastFrom";
import { donorReason } from "./conditions";
import { gaugeFeedRefusal, GAUGE_FEED_FORMAT } from "./gaugeFeed";

const FRI = new Date(2027, 0, 1, 12);
const day = (percentile: number | null, unsure = false): ForecastFromDay => ({ percentile, unsure });
const DAYS: Record<string, ForecastFromDay[]> = {
  "": [day(0.5), day(0.5), day(0.8, true), day(0.95), day(0.5), day(0.5), day(0.5)],
  RIFFLE: [day(0.5), day(0.5), day(0.5), day(0.5), day(0.5), day(0.5), day(null, true)],
  COFFEE: [day(0.05)],
};
const vm = (use: string | null) => forecastFromVM(["RIFFLE", "COFFEE"], use, FRI, (m) => DAYS[m ?? ""]!);

it("the words", () => {
  expect(FORECAST_FROM_WORDS).toMatchObject({ from: "Forecast from", blend: "B.C. blend", beta: "BETA",
    ownNote: "RIFFLE is this app's own forecast. It is new, so check the river before you go." });
  expect([null, "RIFFLE", "CLEVER"].map(forecastFromName)).toEqual(["B.C. blend", "RIFFLE beta", "CLEVER"]);
});

describe("the list", () => {
  it("the blend first, then the feed's order; one is on; only the app's own is a beta; the days start tomorrow", () => {
    expect(vm("RIFFLE").rows.map((r) => [r.name, r.model, r.on, r.beta])).toEqual([["B.C. blend", null, false, false], ["RIFFLE", "RIFFLE", true, true], ["COFFEE", "COFFEE", false, false]]);
    expect(vm(null).rows.map((r) => r.on)).toEqual([true, false, false]);
    expect(vm(null).heads).toEqual(["Sa", "Su", "Mo", "Tu", "We", "Th", "Fr"]);
  });
  it("each row aloud: every day, an unsure one and a day with no forecast said as that", () => {
    expect(vm(null).rows.map((r) => r.label)).toEqual([
      "B.C. blend: Sat normal; Sun normal; Mon high, forecast unsure; Tue very high; Wed normal; Thu normal; Fri normal",
      "RIFFLE beta: Sat normal; Sun normal; Mon normal; Tue normal; Wed normal; Thu normal; Fri no forecast",
      "COFFEE: Sat very low; Sun no forecast; Mon no forecast; Tue no forecast; Wed no forecast; Thu no forecast; Fri no forecast"]);
  });
  it("a day with no number has no colour and is not called unsure", () => {
    expect(vm(null).rows[1]!.days[6]).toEqual({ band: null, unsure: false });
  });
});

describe("(T2196) the forecasts of one gauge", () => {
  const OFFERED = ["RIFFLE", "CLEVER", "COFFEE", "ELF"], own = { model: "RIFFLE" };
  const at = (runs: { model: string }[], picked: string | null = null) => forecastsHere(OFFERED, runs, picked, ["CLEVER", "COFFEE", "RIFFLE"].find((m) => runs.some((r) => r.model === m)) ?? null);
  it("one forecast: nothing to pick, whoever makes it", () => {
    expect([at([]), at([{ model: "CLEVER" }]), at([own])]).toEqual(Array(3).fill({ here: null, missing: null }));
  });
  it("only those that run here, in the feed's order; the one a gauge draws with no pick is first, under its own name and never as the blend", () => {
    expect(at([{ model: "COFFEE" }, { model: "CLEVER" }, own]).here).toEqual({ models: ["RIFFLE", "COFFEE"], use: null, first: "CLEVER" });
    const { here } = at([{ model: "CLEVER" }, own], "RIFFLE");
    expect(here).toEqual({ models: ["RIFFLE"], use: "RIFFLE", first: "CLEVER" });
    expect(forecastFromVM(here!.models, here!.use, FRI, () => [], here!.first).rows.map((r) => [r.name, r.model, r.on])).toEqual([["CLEVER", null, false], ["RIFFLE", "RIFFLE", true]]);
  });
  it("the one picked does not run here: another stands in, and the page can name what is missing", () => {
    expect(at([{ model: "CLEVER" }, own], "COFFEE")).toEqual({ here: { models: ["RIFFLE"], use: null, first: "CLEVER" }, missing: "COFFEE" });
    expect(at([{ model: "CLEVER" }], "RIFFLE")).toEqual({ here: null, missing: "RIFFLE" });
    expect(at([{ model: "CLEVER" }], "CLEVER").missing).toBeNull();
    expect(at([], "RIFFLE").missing).toBeNull();
  });
  it("a day the page has placed itself keeps that word", () => {
    expect(forecastFromVM([], null, FRI, () => [{ percentile: null, unsure: false, band: "below" }], "CLEVER").rows[0]!.days[0]).toEqual({ band: "below", unsure: false });
  });
});

it("the models file: read with its models, refused without them or in another format", () => {
  const ok = { format: GAUGE_FEED_FORMAT, models: { RIFFLE: { stations: {} } } };
  expect(gaugeFeedRefusal(ok, "models")).toBeNull();
  for (const models of [undefined, [], { RIFFLE: {} }, { RIFFLE: null }])
    expect(gaugeFeedRefusal({ ...ok, models }, "models")).toBe("the gauge feed's models file has no models");
  expect(gaugeFeedRefusal({ models: {} }, "models")).toContain("names no format");
});

it("no change under a picked forecast: the Province's months are not the reason", () => {
  expect(donorReason("no-forecast", "change", "discharge", "river", "RIFFLE")).toBe("The app cannot show an expected change now. The gauges here have no forecast running.");
  expect(donorReason("no-forecast", "change")).toBe("The app cannot show an expected change now. The gauges here have no forecast running. The River Forecast Centre makes forecasts only in some months.");
});
