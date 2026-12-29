/**
 * T52 — the Change view through the ONE colouring pathway and the panel's VM, whole.
 *
 * Runs are the feed's of 2026-10-22T22:28:51Z; today is Thu
 * 22 Oct 2026.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { answerFrom, buildStandingClasses, sectionStanding, type PanelMember, type SectionId, type StationId } from "@app/data";
import { ROW_HORIZONS, basinDaysVM, codedChange, forecastRowVM, MAP_HORIZONS, mapHorizon, type RunChange, type SourceChange } from "@app/core";
import { classMarks, standingValues } from "./conditionsColour";
import { changeChartModel, changeView, donorView, gaugeChoices, forecastDrawn, flowHorizon, horizonChips, NO_MODEL_PICK, pickModel,
         realtimeOnly } from "./panel";
import { CHANGE_RAMP_BASE, rampPosition, routeLabels, routeValues, toRamp } from "./routeColour";

const st = (s: string) => s as StationId;
const member = (station: string, areaKm2: number, role: "up" | "down" = "up"): PanelMember =>
  ({ station: st(station), role, areaKm2, years: { discharge: 40, level: 40 }, regulated: false, sameRiver: true });
const MEMBERS = new Map([[1, [member("A", 100), member("B", 400, "down")]]]);
const CLASSES = buildStandingClasses("r-test", [{ sid: 5, panel: 1, areaKm2: 120 }, { sid: 7, panel: 1, areaKm2: 900 }],
                                     MEMBERS, new Map(), new Map());
/** A expects 3x, B 1.5x; C (not in the panel) nothing. Today's percentiles beside, to prove Change does not read them. */
const IDX = { stations: {
  A: { percentile: 0.2, discharge: 0.2, parameter: "discharge" as const, change: { discharge: codedChange(3) } },
  B: { percentile: 0.6, discharge: 0.6, parameter: "discharge" as const, change: { discharge: codedChange(1.5) } },
} } as never;
const QUIET = { stations: {
  A: { percentile: 0.2, discharge: 0.2, parameter: "discharge" as const },
  B: { percentile: 0.6, discharge: 0.6, parameter: "discharge" as const },
} } as never;

describe("the day chips (T1189: Change is dropped for now; the days are the foot row's)", () => {
  // (T367) the day chips are dates: a fixed clock (Tuesday 2026-11-03)
  const NOW = new Date(2026, 10, 3, 9);
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(NOW); });
  afterEach(() => { vi.useRealTimers(); });

  it("are Now and the seven days of the row, and no Change: the one horizon state can never hold a day with no tile", () => {
    const chips = horizonChips(3);
    expect(chips.map((c) => c.day)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(chips.map((c) => c.chip)).toEqual(["Now", "Wed 4", "Thu 5", "Fri 6", "Sat 7", "Sun 8", "Mon 9", "Tue 10"]);
    expect(chips.filter((c) => c.on).map((c) => c.day)).toEqual([3]);
    expect(chips[3]).toEqual({ day: 3, chip: "Fri 6", label: "Friday, November 6, forecast 3 days ahead, showing", on: true });
  });

  it("the map has no forecast of Level or Temperature: a held day paints Now there; Flow returns the day", () => {
    expect((["level", "temperature", "discharge"] as const).map((q) => flowHorizon(5, q))).toEqual([0, 0, 5]);
  });
  it("(T1953) the panel's box is on the day that was pressed, under Level too, with an answer or without", () => {
    const at = (quantity: "discharge" | "level", why: "no-forecast" | "flow-forecast-only") => {
      const vm = donorView({ answer: { ok: false, why }, rows: [], areaKm2: 50, routesReady: true } as never,
                           { horizon: 5, quantity, rankedIn: quantity, day: new Date(2026, 11, 30) } as never);
      return vm.horizons!.filter((c) => c.on).map((c) => c.day);
    };
    expect([at("discharge", "no-forecast"), at("level", "no-forecast"), at("level", "flow-forecast-only")]).toEqual([[5], [5], [5]]);
  });

  // (T2152) the Liard at Lower Crossing, rc 3. MUTATION: the reason in `rankedIn`'s words -> "... cannot show the water level here." under Flow
  it("a refusal says flow under Flow, also where the level was tried after it; water level under Level", () => {
    const at = (quantity: "discharge" | "level") => { const vm = donorView({ answer: { ok: false, why: "too-uncertain" }, rows: [], areaKm2: 50, routesReady: true } as never,
      { horizon: 0, quantity, rankedIn: "level", day: new Date(2026, 11, 30) } as never); return vm.ok ? null : vm.reason; };
    expect([at("discharge"), at("level")]).toEqual(["The app cannot show the flow here. The nearby gauges do not agree.",
                                                    "The app cannot show the water level here. The nearby gauges do not agree."]);
  });

  it("NO CONTROL offers a day outside Now..+7 but the foot's Change cell: the panel header's chips, the water card's list and the foot's tiles are all within ROW_HORIZONS (the water card never lists Change)", () => {
    const offered = new Set<unknown>([
      ...horizonChips(0).map((c) => c.day),
      ...basinDaysVM("X", new Map(), 0, "discharge", NOW).days.map((d) => d.day),
      ...basinDaysVM("X", new Map(), 0, "level", NOW).days.map((d) => d.day),
      ...forecastRowVM("X", null, 0, "discharge", NOW).tiles.map((t) => t.day),
      ...forecastRowVM("X", [{ day: 0, percentile: 0.5, cover: 1, unweighed: false, move: null }], 0, "discharge", NOW)
        .tiles.map((t) => t.day)]);
    expect([...offered].filter((d) => !ROW_HORIZONS.includes(d as never))).toEqual([]);
    expect([...offered].length).toBeGreaterThan(0);
    // and the one setter every control calls (`useHorizon`'s pick, through the Shell's `setHorizon`) is fed these alone: a day past the row
    // is refused at the entries (a link, a kept state: `mapHorizon`), never snapped silently on a tap
    // (T1284) the one extra control is the foot's last cell, Change, which sets the existing "change" horizon
    const cells = (q: "discharge" | "level") => forecastRowVM("X", [{ day: 0, percentile: 0.5, cover: 1, unweighed: false, move: null },
      { day: 1, percentile: 0.5, cover: 1, unweighed: false, move: null }], "change", q, NOW).change;
    expect(cells("discharge")).toEqual({ chip: "Change", label: "Expected change over the next 10 days, showing", on: true });
    expect(cells("level")).toBeNull();                                                  // Level has no forecast: Change would do nothing
    expect(forecastRowVM("X", [{ day: 0, percentile: 0.5, cover: 1, unweighed: false, move: null }], 0, "discharge", NOW).change).toBeNull();
  });

  it("the map's horizons: Now .. +7 and Change; +8 .. +10 become Now (a link or a kept state that names one opens on Now)", () => {
    expect(ROW_HORIZONS).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(MAP_HORIZONS).toEqual([0, 1, 2, 3, 4, 5, 6, 7, "change"]);
    expect(([0, 1, 7, 8, 10, "change"] as const).map((h) => mapHorizon(h))).toEqual([0, 1, 7, 0, 0, "change"]);
  });
});

describe("the Change values, through the one engine's standing channel", () => {
  it("live in their own domain (200-300) of the same channel; a refusal there is nothing, never steady", () => {
    expect([toRamp(0.5, "change"), toRamp(0.75, "change"), toRamp(-0.01, "change"), toRamp(0.5, 3), toRamp(-0.01, 0)])
      .toEqual([250, 275, NaN, 50, -1]);
    expect(CHANGE_RAMP_BASE).toBe(200);
    expect([rampPosition(250), rampPosition(50), rampPosition(-1)]).toEqual([0.5, 0.5, -0.01]);
  });

  it("each class's value is the section's own expected change through `sectionStanding`, offset", () => {
    const v = standingValues(CLASSES, IDX, "discharge", "change");
    for (const s of [5, 7]) {
      const want = sectionStanding({ areaKm2: s === 7 ? 900 : 120, members: MEMBERS.get(1)! }, undefined, IDX,
                                   "discharge", "change")!;
      expect(v.section(CLASSES.classOf(s)!)).toBe(200 + want * 100);
    }
    // between 1.5x and 3x: the panel's weighted geometric mean, on the change scale
    const mid = v.section(CLASSES.classOf(5)!);
    expect([mid > 200 + codedChange(1.5) * 100, mid < 200 + codedChange(3) * 100]).toEqual([true, true]);
    // Level has no change at all: nothing, not the dashed "no baseline"
    const lv = standingValues(CLASSES, IDX, "level", "change");
    expect([0, 1].map((k) => lv.section(k)).every(Number.isNaN)).toBe(true);
    // out of season (no station carries a change): nothing either
    const off = standingValues(CLASSES, QUIET, "discharge", "change");
    expect([0, 1].map((k) => off.section(k)).every(Number.isNaN)).toBe(true);
  });

  it("the legend's marks sit on the change scale, 0-1", () => {
    const v = { section: (k: number) => [275, NaN][k] ?? NaN, basins: {} };
    // one class reads 275 (a quarter of the way from steady to the top), the other nothing: one mark, at 0.75
    expect(classMarks(CLASSES, v, [5, 7].map((s) => s as SectionId))).toEqual([0.75]);
  });

  it("the route map carries the same offset values", () => {
    const labels = routeLabels([5 as SectionId]);
    expect(routeValues(labels, new Map([[5 as SectionId, 0.75]]), "change")!.section(0)).toBe(275);
    expect(routeValues(labels, new Map([[5 as SectionId, -0.01]]), "change")!.section(0)).toBeNaN();
  });
});

/** 08HA003's CLEVER run: 23x on Mon 26 Oct, back down by Tue. */
const SPIKE: RunChange = {
  dir: "rise", base: 0.467,
  peak: { day: "2026-10-26", ratio: 22.7944, value: 10.645, percentile: 0.7717, points: 0.6717, back: "2026-10-27" },
  trough: { day: "2026-10-22", ratio: 1, value: 0.467, percentile: 0.1, points: 0, back: null },
  days: [["2026-10-22", 0.467, 0.467], ["2026-10-23", 0.467, 0.467], ["2026-10-24", 0.467, 0.467],
         ["2026-10-25", 0.467, 10.617], ["2026-10-26", 1.391, 10.645], ["2026-10-27", 0.469, 1.253],
         ["2026-10-28", 0.468, 0.469], ["2026-10-29", 0.468, 2.151], ["2026-10-30", 0.642, 2.152],
         ["2026-10-31", 0.47, 0.615]],
};
/** Its ELF run: steady over the window. */
const ELF: RunChange = { ...SPIKE, dir: "steady", base: 0.456,
  peak: { day: "2026-10-22", ratio: 1, value: 0.456, back: null },
  trough: { day: "2026-11-01", ratio: 0.9135, value: 0.4166, back: null },
  days: [["2026-10-22", 0.456, 0.456], ["2026-11-01", 0.4166, 0.4166]] };
const TODAY = new Date(2026, 9, 22, 15, 0);
const ATTRIBUTION = "Forecast data provided by the BC River Forecast Centre, Province of British Columbia, and used "
  + "under the Province's copyright terms (https://www2.gov.bc.ca/gov/content/home/copyright). Users should use the "
  + "information on this website with caution and at their own risk.";

describe("the Change block for the charted gauge", () => {
  it("names each model in the publisher's order, with its line, the attribution, and (T367) one chart", () => {
    const vm = changeView([{ model: "ELF", change: ELF }, { model: "COFFEE", change: null },
                           { model: "CLEVER", change: SPIKE }], TODAY, ATTRIBUTION, { width: 90, height: 40 });
    expect(vm.runs.map((r) => r.line)).toEqual([
      "CLEVER: rises to about 25× today's flow on Mon (more water than on 8 of 10 days, higher than normal for the time of year), back down by Tue.",
      "ELF: little change expected."]);
    expect([vm.none, vm.attribution, vm.models, vm.runs.length]).toEqual([null, ATTRIBUTION, null, 2]);
    // a feed from before T144: the chart is the first run's, alone (no station change to join models under)
    expect([vm.chart?.series.map((x) => [x.model, x.bold]), vm.chart?.mark?.label, vm.chart?.days.map((d) => d.label)])
      .toEqual([[["CLEVER", true]], "Peak Mon", ["today", "Mon", "Sat 31 Oct"]]);
  });

  it("says so when no run is running for the gauge — and claims no attribution for a forecast it does not show", () => {
    expect(changeView([{ model: "CLEVER", change: null }], TODAY, ATTRIBUTION)).toEqual({
      runs: [], caveat: null, note: null, none: "There is no forecast for this gauge now.", attribution: null,
      models: null, chart: null });
  });

  it("(T2082) says that the forecast can't tell, never that there is none, where the feed marks the gauge so", () => {
    const run = [{ model: "COFFEE", change: null }];
    expect(changeView(run, TODAY, ATTRIBUTION, undefined, null, undefined, true)).toMatchObject({
      runs: [], attribution: null, none: "The app cannot tell from this gauge's forecast if the water will rise or fall now." });
    // a feed from before the mark
    expect(changeView(run, TODAY, ATTRIBUTION).none).toBe("There is no forecast for this gauge now.");
  });

  it("(T1956) a kept forecast compares with the day it was made, and one with nothing to come is not told", () => {
    const late = (d: number) => changeView([{ model: "CLEVER", change: SPIKE }], new Date(2026, 9, d, 15), ATTRIBUTION, { width: 90, height: 40 }, { ...JOINED, models: ["CLEVER"] }, "2026-10-22");
    expect(late(24).runs.map((r) => r.brief)).toEqual(["Tomorrow the river has the most water: about 30 times as much as on 22 Oct."]);
    // no change of the station's own (an older feed): the run's line names the day too
    expect(changeView([{ model: "CLEVER", change: SPIKE }], new Date(2026, 9, 24, 15), ATTRIBUTION, undefined, null, "2026-10-22").runs[0]!.line).toContain("× the flow on 22 Oct ");
    // the peak is past and the forecast goes on: no mark on a day that is over
    const both = { ...JOINED, dir: "both" as const, models: ["CLEVER"], trough: { day: "2026-10-31", ratio: 0.4, value: 0.4, back: null } };
    const after = changeView([], new Date(2026, 9, 27, 15), ATTRIBUTION, { width: 90, height: 40 }, both, "2026-10-22");
    expect([after.runs[0]!.brief, after.chart!.mark]).toEqual(["On Saturday the river changes a lot: from about 60% less to about 30% more than on 22 Oct.", null]);
    const gone = late(28);
    expect([gone.runs, gone.chart, gone.none]).toEqual([[], null, "There is no forecast for this gauge now."]);
  });

  // T144: the publisher's station change decides which models speak; the block only words it.
  const JOINED: SourceChange = {
    models: ["CLEVER", "COFFEE"], lowWater: false, reach: { CLEVER: "2026-10-31", COFFEE: "2026-10-26" },
    dir: "rise", base: 1,
    peak: { day: "2026-10-25", ratio: 31.6876, value: 31.6876, percentile: 0.8327, points: 0.7327, back: "2026-10-27" },
    trough: { day: "2026-10-22", ratio: 1, value: 1, percentile: 0.1, points: 0, back: null },
    days: [["2026-10-22", 1, 1], ["2026-10-24", 3.3417, 3.3417], ["2026-10-25", 6.6458, 31.6876],
           ["2026-10-27", 1.0043, 2.6831], ["2026-10-31", 1.0064, 1.3169]],
  };
  const COFFEE: RunChange = { ...SPIKE, base: 0.6,
    peak: { day: "2026-10-25", ratio: 44.1667, value: 26.5, percentile: 0.95, points: 0.85, back: null } };

  it("(T367) leads with the station's change, unnamed; the models behind it are one note and thin lines on its chart — ELF left out", () => {
    const vm = changeView([{ model: "ELF", change: { ...ELF, dir: "fall" } }, { model: "COFFEE", change: COFFEE },
                           { model: "CLEVER", change: SPIKE }], TODAY, ATTRIBUTION, { width: 40, height: 40 }, JOINED);
    expect([vm.runs, vm.models, vm.caveat, vm.note, vm.none, vm.attribution]).toEqual([
      [{ model: "CLEVER and COFFEE together", part: false,
         line: "Rises to about 30× today's flow on Sun (more water than on 8 of 10 days, higher than normal for the time of year), back down by Tue.",
         // (T1824) what the page shows: the short sentence, and its fold
         brief: "On Sunday the river has the most water: about 30 times as much as today.",
         more: ["Higher than normal for the time of year.", "The water is back down by Tuesday.",
                "CLEVER forecast: on Monday the river has the most water, about 25 times as much as today.",
                "COFFEE forecast: on Sunday the river has the most water, about 45 times as much as today.",
                "The COFFEE forecast ends on Monday. After that, the line is CLEVER alone."] }],
      "Models: CLEVER rises to 23× (Mon) · COFFEE rises to 44× (Sun)",
      null, "COFFEE runs to Mon; after that, CLEVER alone.", null, ATTRIBUTION]);
    // one chart: the station's line bold first, each model thin; 1× always a gridline; the peak marked
    const c = vm.chart!;
    expect([c.series.map((x) => [x.model, x.bold]), c.grid.some((g) => g.label === "1.0×"), c.mark?.label])
      .toEqual([[["CLEVER and COFFEE together", true], ["CLEVER", false], ["COFFEE", false]], true, "Peak Sun"]);
  });

  /*
   * T157: the joined line is CLEVER and COFFEE together to COFFEE's fifth day and CLEVER alone after it, so it can drop
   * the day after with neither model forecasting a fall. Every day of 08HD027's shape (T144 review: COFFEE 11x and
   * still rising on its last day, CLEVER 1.06x): the drawing breaks there and marks it, never draws the cliff.
   * Mutations: the break dropped (every day `L`) -> this and the joined block test fail; `handovers` empty -> both fail;
   * a one-model line broken at its own reach -> "one model alone" below fails.
   */
  it("one model alone is one line, named, with its chart", () => {
    const alone: SourceChange = { ...JOINED, models: ["CLEVER"], reach: { CLEVER: "2026-10-31" } };
    const vm = changeView([{ model: "CLEVER", change: SPIKE }, { model: "ELF", change: ELF }], TODAY, ATTRIBUTION,
                          { width: 40, height: 40 }, alone);
    expect([vm.runs.map((r) => [r.model, r.line, r.part]), vm.models, vm.chart?.series.map((x) => x.model),
            vm.chart?.mark?.label, vm.caveat, vm.note]).toEqual([
      [["CLEVER", "CLEVER: rises to about 30× today's flow on Sun (more water than on 8 of 10 days, higher than normal for the time of year), back down by Tue.",
        false]], null, ["CLEVER"], "Peak Sun", null, null]);
  });

  it("ELF alone carries the low-water caveat", () => {
    const low: SourceChange = { ...ELF, dir: "fall", base: 1, models: ["ELF"], lowWater: true,
      reach: { ELF: "2026-11-01" },
      trough: { day: "2026-11-01", ratio: 0.45, value: 0.45, back: null },
      days: [["2026-10-22", 1, 1], ["2026-11-01", 0.45, 0.45]] };
    const vm = changeView([{ model: "ELF", change: ELF }], TODAY, ATTRIBUTION, { width: 40, height: 40 }, low);
    expect([vm.runs.map((r) => r.line), vm.caveat, vm.note]).toEqual([
      ["ELF: falls to about 45% of today's flow by Sun 1 Nov, still falling on the last day shown."],
      "ELF cannot predict a rise. ELF is a low-water model. ELF only continues the river's recent fall. ELF does not use rain or snow melt.",
      null]);
  });

  it("(T1824) the chart draws and marks the end the words say, where the feed calls the run steady", () => {
    const s: SourceChange = { ...ELF, dir: "steady", base: 1, models: ["CLEVER"], lowWater: false, reach: { CLEVER: "2026-10-24" },
      peak: { day: "2026-10-22", ratio: 1.05, value: 1.05, back: null }, trough: { day: "2026-10-23", ratio: 0.6, value: 0.6, back: null },
      days: [["2026-10-22", 1, 1.05], ["2026-10-23", 0.6, 0.9], ["2026-10-24", 0.8, 0.9]] };
    const vm = changeView([{ model: "CLEVER", change: ELF }], TODAY, ATTRIBUTION, { width: 40, height: 40 }, s);
    expect(`${vm.runs[0]!.brief} / ${vm.chart?.mark?.label}`).toBe("Tomorrow the river has the least water: about 40% less than today. / Lowest tomorrow");
    // the fold is never empty: with one model it names it
    expect(changeView([], TODAY, ATTRIBUTION, { width: 40, height: 40 }, { ...s, trough: s.peak, days: s.days.slice(0, 1) }).runs[0]!.more).toEqual(["This is the CLEVER forecast."]);
  });

  it("(T1841) a change that starts far from the gauge's reading says so, before the low-water caveat", () => {
    const s: SourceChange = { ...ELF, dir: "steady", base: 1, models: ["CLEVER"], lowWater: false, reach: { CLEVER: "2026-11-01" }, far: true };
    const said = (c: SourceChange) => changeView([{ model: c.models[0]!, change: ELF }], TODAY, ATTRIBUTION, { width: 40, height: 40 }, c).caveat;
    expect(said(s)).toBe("The app is not sure of this forecast. It starts far from today's reading.");
    expect(said({ ...s, models: ["ELF"], lowWater: true, reach: { ELF: "2026-11-01" } })).toBe("The app is not sure of this forecast. It starts far from today's reading. "
      + "ELF cannot predict a rise. ELF is a low-water model. ELF only continues the river's recent fall. ELF does not use rain or snow melt.");
  });
});

describe("the donor panel under Change", () => {
  const PANEL = { areaKm2: 120, members: MEMBERS.get(1)! };
  const view = (idx: never) => {
    return donorView(answerFrom(PANEL, idx, "discharge", "change"),
                     { day: TODAY, horizon: "change", from: null, size: { width: 300, height: 200 }, selected: null,
                       pickable: false, quantity: "discharge" });
  };

  it("heads and says the section's expected change in core's words", () => {
    const vm = view(IDX);
    if (!vm.ok) throw new Error("expected an answer");
    expect([vm.heading, vm.headline, vm.headlineSuffix, vm.sentence]).toEqual([
      "EXPECTED CHANGE · NEXT 10 DAYS", "A big rise expected", null,
      "At its highest, about 2× today's flow. The app is fairly sure of the forecast. The forecast comes from 2 nearby gauges."]);
    expect(vm.rows.map((r) => r.reads)).toEqual([
      "Expects about 3× today's flow at its highest.", "Expects about 50% more than today's flow at its highest."]);
    // (T1189) the panel header offers the row's days and no Change chip: nothing in the header is lit for it
    expect(vm.horizons.map((c) => [c.day, c.on])).toEqual(ROW_HORIZONS.map((d) => [d, false]));
  });

  it("T380: carries each member's percentile at its extreme through the same pathway, beside today's answer", () => {
    const at = { stations: {
      A: { percentile: 0.2, discharge: 0.2, parameter: "discharge" as const, change: { discharge: codedChange(3), percentile: 0.9 } },
      B: { percentile: 0.6, discharge: 0.6, parameter: "discharge" as const, change: { discharge: codedChange(1.5), percentile: 0.8 } },
    } } as never;
    const a = answerFrom(PANEL, at, "discharge", "change");
    const now = answerFrom(PANEL, at, "discharge", 0);
    if (!now.answer.ok || !a.changeEnds) throw new Error("expected both ends");
    expect(a.changeEnds.from).toBe(now.answer.value.percentile);          // the Now view's own answer, not a second one
    expect(a.changeEnds.to).toBeGreaterThan(0.8);
    expect(a.changeEnds.to).toBeLessThan(0.9);
    const vm = view(at);
    if (!vm.ok) throw new Error("expected an answer");
    expect(vm.sentence).toMatch(/^At its highest, from (?:less|more) water than on \d of 10 days today to about (?:less|more) water than on \d of 10 days \(about 2× today's flow\)\. The app is fairly sure of the forecast\./);
    // MUTATION PIN: no member carrying its extreme's percentile → no ends; a Now question never carries them
    expect(answerFrom(PANEL, IDX, "discharge", "change").changeEnds).toBeUndefined();
    expect(answerFrom(PANEL, at, "discharge", 0).changeEnds).toBeUndefined();
  });

  /*
   * T157 (T144 left it on the charted gauge only): the spot's own Change says the low-water caveat where a counted gauge's
   * change is ELF's alone. Mutations: `lowWater` not carried onto the row (`answerFrom`) -> the first two expectations
   * fail; `all` always false -> the second fails; the note said under every horizon -> the last fails.
   */
  it("says where the change comes from ELF alone, for the spot's own answer (T157)", () => {
    const low = (s: Record<string, true>, times = 1.5) => ({ stations: {
      A: { percentile: 0.2, discharge: 0.2, parameter: "discharge", change: { discharge: codedChange(2 * times), ...(s.A ? { lowWater: true } : {}) } },
      B: { percentile: 0.6, discharge: 0.6, parameter: "discharge", change: { discharge: codedChange(times), ...(s.B ? { lowWater: true } : {}) } },
    } }) as never;
    const said = (idx: never) => { const vm = view(idx); if (!vm.ok) throw new Error("expected an answer"); return vm.lowWater; };
    const CAVEAT = "ELF cannot predict a rise. ELF is a low-water model. ELF only continues the river's recent fall. ELF does not use rain or snow melt.";
    expect(said(low({ B: true }, 0.5))).toBe(`Part of this change comes from ELF alone (B). ${CAVEAT}`);
    expect(said(low({ A: true, B: true }, 0.5))).toBe(`This change comes from ELF alone (A and B). ${CAVEAT}`);
    // (T1903) under a rise the app says what ELF does not know, and never that it is fairly sure
    const all = view(low({ A: true, B: true }));
    if (!all.ok) throw new Error("expected an answer");
    expect([all.headline, all.lowWater, all.change!.more.at(-1)]).toEqual(["A big rise expected",
      "This forecast comes from ELF alone. ELF does not know about rain or snow melt, so the app is not sure of this rise.", "The forecast comes from 2 nearby gauges."]);
    expect(said(IDX)).toBeNull();
    const now = donorView(answerFrom(PANEL, low({ A: true, B: true }), "discharge", 0),
                          { day: TODAY, horizon: 0, from: null, size: { width: 300, height: 200 }, selected: null,
                            pickable: false, quantity: "discharge" });
    expect(now.ok && now.lowWater).toBeNull();
  });

  it("(T1903) says the last day of forecasts that stop before the ten days; an older feed, or one long forecast, keeps the ten", () => {
    const at = (a?: string, b?: string) => ({ stations: Object.fromEntries([["A", a], ["B", b]].map(([k, ends]) =>
      [k, { percentile: 0.5, discharge: 0.5, parameter: "discharge", change: { discharge: codedChange(0.7), ...(ends ? { ends } : {}) } }])) }) as never;
    const said = (i: never) => { const vm = view(i); if (!vm.ok) throw new Error("expected an answer"); return [vm.heading, vm.change!.line, vm.explainer.includes("in the next 10 days")]; };
    const ten = ["EXPECTED CHANGE · NEXT 10 DAYS", "In the next 10 days the river can have about 30% less water than today.", true];
    expect(said(at("2026-10-25", "2026-10-26"))).toEqual(["EXPECTED CHANGE", "By Monday the river can have about 30% less water than today.", false]);
    expect([said(at("2026-10-25", "2026-11-01")), said(at("2026-10-25")), said(at())]).toEqual([ten, ten, ten]);
  });

  it("(T1862) says the rise first where a big rise comes before a big fall, for gauges that make half of the answer or more", () => {
    const idx = (s: Record<string, readonly [number, string?]>) => ({ stations: Object.fromEntries(Object.entries(s).map(([k, [r, day]]) =>
      [k, { percentile: 0.5, discharge: 0.5, parameter: "discharge", change: { discharge: codedChange(r), ...(day ? { day, thenFalls: true } : {}) } }])) }) as never;
    const said = (i: never) => { const vm = view(i); if (!vm.ok) throw new Error("expected an answer"); return vm.headline; };
    const [near, late] = ["2026-10-24", "2026-10-25"];
    expect(said(idx({ A: [7, near], B: [7, late] }))).toBe("A big rise by Sunday, then a fall");   // by then both have risen
    expect(said(idx({ A: [7, near], B: [7] }))).toBe("A big rise by Saturday, then a fall");      // A carries more than half
    expect(said(idx({ A: [7], B: [7, late] }))).toBe("A big rise expected");
    expect(said(idx({ A: [2, near], B: [0.2] }))).not.toContain("then a fall");                   // no big rise of the spot itself
  });

  it("(T1841) the spot is not sure of a forecast that rests, for half or more, on gauges whose forecast starts far from their reading", () => {
    const far = (s: Record<string, true>) => ({ stations: Object.fromEntries((["A", "B"] as const).map((k) => [k, { percentile: 0.5, discharge: 0.5, parameter: "discharge",
      ahead: { 3: { discharge: 0.5, level: 0.5, model: "CLEVER", ...(s[k] ? { far: true } : {}) } }, change: { discharge: codedChange(1.05), ...(s[k] ? { far: true } : {}) } }])) }) as never;
    const said = (idx: never, horizon: "change" | 3 | 0, quantity: "discharge" | "level" = "discharge") => {
      const a = answerFrom(PANEL, idx, quantity, horizon);
      const vm = donorView(a, { day: TODAY, horizon, from: null, size: { width: 300, height: 200 }, selected: null, pickable: false, quantity });
      if (!vm.ok) throw new Error("expected an answer");
      return [vm.far, vm.rank?.[1]?.value ?? null, /fairly sure/.test(`${vm.sentence} ${vm.change?.more.join(" ") ?? ""}`)];
    };
    const FAR = "The app is not sure of this forecast. It starts far from today's reading.";
    expect(said(far({ A: true, B: true }), "change")).toEqual([FAR, null, false]);
    expect(said(far({ A: true, B: true }), 3)).toEqual([FAR, "Not much", false]);
    expect(said(far({ A: true, B: true }), 0)).toEqual([null, "Fairly", true]);     // today is a reading, not a forecast
    expect(said(far({ A: true, B: true }), 3, "level")).toEqual([null, "Fairly", true]);   // the feed compares flow only
    // A carries more than half of this answer, B less
    expect(said(far({ A: true }), "change")).toEqual([FAR, null, false]);
    expect(said(far({ B: true }), "change")).toEqual([null, null, true]);
  });

  it("(T1866) a creek's forecast on the big river it flows into stands under the creek's name, and never as a share of an estimate", () => {
    const river = { areaKm2: 8000, members: [{ ...PANEL.members[0]!, station: "OWN" as StationId, areaKm2: 7900, sameRiver: true },
                                                    { ...PANEL.members[0]!, station: "CREEK" as StationId, areaKm2: 640, sameRiver: false }] };
    const idx = { stations: { OWN: { percentile: 0.4, discharge: 0.4, parameter: "discharge" }, CREEK: { percentile: 0.5, discharge: 0.5, parameter: "discharge",
      ahead: { 3: { discharge: 0.98, model: "CLEVER" } }, change: { discharge: codedChange(6), apart: true } } } } as never;
    const said = (horizon: "change" | 3) => {
      const a = answerFrom(river, idx, "discharge", horizon);
      const rows = a.rows.map((r) => ({ ...r, route: { path: [], lat: 49.35, lon: -121.8, name: r.station === "CREEK" ? "Chehalis River" : "Harrison River" } })) as never;
      const vm = donorView({ ...a, rows, routesReady: true }, { day: TODAY, horizon, from: null, size: { width: 300, height: 200 }, selected: null, pickable: false, noun: "river" });
      if (vm.ok) throw new Error("expected a refusal");
      const pin = vm.map!.pins[0]!;
      return [vm.reason, vm.elsewhere, pin.label, pin.title, pin.share, vm.map!.keys[0]!.label,
              gaugeChoices(rows, "CREEK" as StationId, { horizon, alone: true })[0]!.label];
    };
    const WHY = "No forecast for this river. The gauges with a forecast measure only a small part of its land.";
    expect(said(3)).toEqual([WHY, ["Chehalis River: Far higher than normal."], "Far higher than normal", "CREEK · Far higher than normal", null, "CREEK · Far higher than normal",
      "Showing CREEK, Chehalis River, Far higher than normal"]);
    expect(said("change")).toEqual([WHY, ["Chehalis River: A big rise expected. The app is not sure of this forecast."], "A big rise expected", "CREEK · A big rise expected", null, "CREEK · A big rise expected",
      "Showing CREEK, Chehalis River, A big rise expected"]);
  });

  it("(T1866) nor of one that rests, for half or more, on gauges whose two forecasts speak against each other", () => {
    const apart = (s: Record<string, true>, more: object = {}) => ({ stations: Object.fromEntries((["A", "B"] as const).map((k) => [k, { percentile: 0.5, discharge: 0.5,
      parameter: "discharge", ahead: { 3: { discharge: 0.5, model: "CLEVER+COFFEE", ...(s[k] ? { apart: true, ...more } : {}) } },
      change: { discharge: codedChange(1.05), ...(s[k] ? { apart: true, ...more } : {}) } }])) }) as never;
    const said = (idx: never, horizon: "change" | 3 | 0) => {
      const vm = donorView(answerFrom(PANEL, idx, "discharge", horizon), { day: TODAY, horizon, from: null, size: { width: 300, height: 200 }, selected: null, pickable: false, quantity: "discharge" });
      if (!vm.ok) throw new Error("expected an answer");
      return [vm.far, /fairly sure/.test(`${vm.sentence} ${vm.change?.more.join(" ") ?? ""}`)];
    };
    const NOT_SURE = "The app is not sure of this forecast.";
    expect([said(apart({ A: true }), "change"), said(apart({ A: true }), 3), said(apart({ A: true }), 0), said(apart({ B: true }), "change")])
      .toEqual([[NOT_SURE, false], [NOT_SURE, false], [null, true], [null, true]]);
    // both marks: the line that says why
    expect(said(apart({ A: true }, { far: true }), 3)).toEqual(["The app is not sure of this forecast. It starts far from today's reading.", false]);
  });

  /*
   * T157 review: a reserve member that STOOD BACK (core `answering`: bringing it in made the answer too uncertain) reads
   * a change and weighs nothing — it is not part of "this change". Mutations (each run): `answerFrom` setting `lowWater`
   * on a stood-back member (no `!back`) -> the first expectation fails (R1/R2 carry it); `lowWaterNote` on
   * `donorCounted` instead of `donorVotes` -> the second fails ("Part of" for a change that is all ELF's); both -> fails.
   */
  it("never names a reserve gauge that stood back from the answer (T157 review)", () => {
    const trib = (station: string) => ({ station, role: "up", areaKm2: 100, years: { discharge: 40, level: 40 },
                                         regulated: false, sameRiver: false });
    const DEEP = { areaKm2: 100, members: ["A", "B", "C", "D", "R1", "R2"].map(trib) } as never;
    const ch = (r: number, lowWater = false) => ({ change: { discharge: codedChange(r), ...(lowWater ? { lowWater: true } : {}) } });
    const idx = (o: { core: boolean; reserve: boolean }) => ({ stations: {
      B: ch(1.1, o.core), C: ch(1.15, o.core), D: ch(1.2, o.core), R1: ch(0.05, o.reserve), R2: ch(40, o.reserve) } }) as never;
    const said = (i: never) => {
      const a = answerFrom(DEEP, i, "discharge", "change");
      const vm = donorView(a, { day: TODAY, horizon: "change", from: null, size: { width: 300, height: 200 },
                                selected: null, pickable: false, quantity: "discharge" });
      if (!vm.ok) throw new Error("expected an answer");
      return [a.rows.filter((r) => r.weight === 0 && r.percentile !== null).map((r) => [r.station, r.lowWater ?? null]),
              vm.lowWater];
    };
    const CAVEAT = "ELF cannot predict a rise. ELF is a low-water model. ELF only continues the river's recent fall. ELF does not use rain or snow melt.";
    // the two reserve gauges stood back: the core's change is not ELF's, and nothing is said
    expect(said(idx({ core: false, reserve: true }))).toEqual([[["R1", null], ["R2", null]], null]);
    // the core's change IS all ELF's: "This change", whatever the stood-back reserve is
    expect(said(idx({ core: true, reserve: false }))).toEqual([[["R1", null], ["R2", null]],
      `This change comes from ELF alone (B, C and D). ${CAVEAT}`]);
  });

  it("out of season: the honest refusal, the chips kept to step back, never steady", () => {
    expect(view(QUIET)).toEqual({
      ok: false, elsewhere: [], heading: "NO ESTIMATE",
      reason: "The app cannot show an expected change now. The gauges here have no forecast running. "
        + "The River Forecast Centre makes forecasts only in some months.",
      horizons: horizonChips("change"),
      silent: "No forecast now: A (last report date unknown) · B (last report date unknown)", map: null });
  });
});

describe("the chart's run under Change (T144 review: owner \"no elf\")", () => {
  const joined = { models: ["CLEVER", "COFFEE"] } as unknown as SourceChange;
  it("is the change's own lead model unless the reader picked one; freshest elsewhere and on an older feed", () => {
    expect([changeChartModel(null, "change", joined), changeChartModel("ELF", "change", joined),
            changeChartModel(null, 3, joined), changeChartModel(null, "change", null),
            changeChartModel(null, "change", { models: ["ELF"] } as unknown as SourceChange)])
      .toEqual(["CLEVER", "ELF", undefined, undefined, "ELF"]);
  });
});

describe("(T1824) the chart goes the way the words go", () => {
  it("a run the feed calls steady that falls by 30 % draws each day's lowest flow and marks the low day", () => {
    const flat = { day: "2026-12-23", ratio: 1 }, days = [["2026-12-23", 10, 10], ["2026-12-24", 8, 9.5], ["2026-12-25", 7, 9]] as const;
    const c = { dir: "steady", base: 10, peak: flat, trough: { day: "2026-12-25", ratio: 0.7 }, days, models: ["CLEVER"], reach: {} } as unknown as SourceChange;
    const chart = changeView([], new Date(2026, 11, 23), null, { width: 200, height: 40 }, c).chart!;
    expect([chart.mark?.x, chart.label]).toEqual([200, "Each day's lowest forecast flow compared with today's, from today to Fri"]);
  });
});

describe("(T398) forecastDrawn — ELF is opt-in, a forecast can always be switched off", () => {
  const elf = [{ model: "ELF" }], both = [{ model: "CLEVER" }, { model: "ELF" }];
  it("untouched: drawn unless ELF is the only model, none while the runs are unknown", () => {
    expect([forecastDrawn(null, elf), forecastDrawn(null, both), forecastDrawn(null, []), forecastDrawn(null, null)])
      .toEqual([false, true, true, false]);
  });
  it("the reader's switch wins either way", () => {
    expect([forecastDrawn(true, elf), forecastDrawn(false, both), forecastDrawn(false, elf)]).toEqual([true, false, false]);
  });
});

describe("(T377) pickModel — several models drawn at once, each legend entry a switch", () => {
  it("with none drawn, a tap draws that one alone", () => {
    expect(pickModel({ model: "CLEVER", also: ["GEM"], on: false }, "ELF", null, false)).toEqual({ model: "ELF", also: [], on: true });
  });
  it("a tap on one not drawn adds it beside the chosen one, which is pinned (the default never shifts under it)", () => {
    expect(pickModel(NO_MODEL_PICK, "GEM", "CLEVER", true)).toEqual({ model: "CLEVER", also: ["GEM"], on: true });
    expect(pickModel({ model: "CLEVER", also: ["GEM"], on: true }, "ELF", "CLEVER", true))
      .toEqual({ model: "CLEVER", also: ["GEM", "ELF"], on: true });
  });
  it("a tap on one drawn beside the chosen takes it off", () => {
    expect(pickModel({ model: "CLEVER", also: ["GEM", "ELF"], on: true }, "GEM", "CLEVER", true))
      .toEqual({ model: "CLEVER", also: ["ELF"], on: true });
  });
  it("a tap on the chosen one: the next drawn takes its place; the last one off is Real-time only", () => {
    expect(pickModel({ model: "CLEVER", also: ["GEM", "ELF"], on: true }, "CLEVER", "CLEVER", true))
      .toEqual({ model: "GEM", also: ["ELF"], on: true });
    expect(pickModel({ model: null, also: [], on: null }, "CLEVER", "CLEVER", true)).toEqual({ model: null, also: [], on: false });
    expect(forecastDrawn(pickModel(NO_MODEL_PICK, "CLEVER", "CLEVER", true).on, [{ model: "CLEVER" }])).toBe(false);
  });
  it("Real-time only clears every model and keeps the choice for when one is drawn again", () => {
    expect(realtimeOnly({ model: "GEM", also: ["ELF"], on: true })).toEqual({ model: "GEM", also: [], on: false });
  });
});
