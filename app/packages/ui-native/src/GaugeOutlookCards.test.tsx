/** (T2196) THE HEAD of the river, creek and gauge pages, and the next days' card: what each says, whole, and what it must never say below a dam. */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { DamAbove, GaugeOutlook } from "@app/ui";
import { NextDaysCard, NowHead } from "./GaugeOutlookCards";
import { ClarityDrop } from "./StandingCharts";
import { LIGHT } from "./theme";

afterEach(cleanup);
const said = (id: string) => screen.queryByTestId(id)?.textContent?.replace(/\u00a0/g, " ") ?? null;
type Head = Parameters<typeof NowHead>[0];
const head = (o: Partial<Head> = {}) => render(<NowHead palette={LIGHT} standing="normal" at={0.5} day="2027-01-02" said="Normal" flow={34.3} level={1.85} step={null} rise={null} {...o} />);
const RISE = { day: "2027-01-06", up: true, to: "much-above" } as Head["rise"];
const dam = (o: Partial<DamAbove> = {}): DamAbove => ({ kind: "dam", warns: "well", by: null, ...o });

describe("the water now", () => {
  it("the word, both numbers, the bar, and what is coming", () => {
    head({ rise: RISE });
    expect([said("now-word"), said("now-numbers"), said("standing-bar-normal"), said("rising-strip"), said("now-dam")])
      .toEqual(["Normal", "34.3 m³/s · 1.85 m", "Normal for early January", "Rising fast: very high Wed", null]);
    cleanup();
    head({ rise: { ...RISE!, up: false, to: "below" } });
    expect(said("rising-strip")).toBe("Dropping fast: low Wed");
  });
  it("no record: the number stands in the word's place, and there is no bar", () => {
    head({ standing: "no-record", at: null });
    expect([said("now-word"), said("now-numbers"), screen.queryByTestId("standing-bar")]).toEqual(["34.3 m³/s", "1.85 m", null]);
  });
  it("an estimate: what else it could be, a stretch on the bar and no arrow, and no number", () => {
    head({ flow: null, level: null, at: [0.2, 0.7], could: "could be low" });
    expect([said("now-numbers"), said("now-could"), screen.queryByTestId("standing-stretch") !== null, screen.queryByTestId("standing-arrow")]).toEqual([null, "could be low", true, null]);
  });
  // MUTATION PIN: the strip taken from the line alone. A release below a dam comes without one, and a line that rises there is no warning
  it("below a dam the strip has only the dam's own warning, never Rising fast", () => {
    head({ rise: RISE, dam: dam() });
    expect([said("now-dam"), said("rising-strip")]).toEqual(["Below a dam. Flow can jump without warning.", null]);
    cleanup();
    head({ rise: RISE, dam: dam({ by: "2027-01-06" }) });
    expect(said("rising-strip")).toBe("Big rise likely by Wed");
    cleanup();
    head({ rise: RISE, dam: dam({ kind: "weir" }) });
    expect([said("now-dam"), said("rising-strip")]).toEqual(["Below a lake weir. Flow is partly controlled.", null]);
  });
});

describe("the next days", () => {
  const at = ["2027-01-02T06:00:00Z", "2027-01-02T18:00:00Z"], band = [20, 30, 45, 70, 100] as never;
  const o = (run: GaugeOutlook["run"]): GaugeOutlook => ({ state: "ready", partial: false, again: () => {}, run, from: null, missing: null, band: Array(366).fill(band), years: [], opens: 0,
    days: { at, values: [34, 34.3], bandOn: () => band, forecast: null } as never, outlook: { rows: [{ day: "2027-01-02", value: 34.3, least: 34.3, standing: "normal", leastStanding: "normal", step: null, forecast: false }] } as never });
  const card = (x: GaugeOutlook, d: DamAbove | null = null) => { render(<NextDaysCard palette={LIGHT} o={x} quantity="discharge" rise={null} dam={d} />); return [said("next-days-none"), document.body.textContent!.includes("Last 3 days")]; };
  it("with no forecast: the days that were, and why there is none", () => {
    expect(card(o(null))).toEqual(["No forecast for this gauge", true]);
    cleanup();
    expect(card(o(null), dam({ warns: "no" }))).toEqual(["The dam controls the flow", true]);
  });
  it("(T2207) the app is not sure of it: said over the days, and not where there is no forecast or a dam's own range", () => {
    const doubt = "The app is not sure of this forecast. It starts far from today's reading.", run = { model: "CLEVER", issuedAt: null, horizonDays: 10 } as never;
    const says = (r: GaugeOutlook["run"], d: DamAbove | null = null) => { cleanup(); render(<NextDaysCard palette={LIGHT} o={o(r)} quantity="discharge" rise={null} dam={d} doubt={doubt} />); return said("forecast-doubt"); };
    expect([says(run), says(null), says(run, dam())]).toEqual([doubt, null, null]);
  });
  it("the forecast picked does not run here: says so, by its name", () => {
    render(<NextDaysCard palette={LIGHT} o={{ ...o(null), missing: "COFFEE" }} quantity="discharge" rise={null} />);
    expect(said("forecast-missing")).toBe("COFFEE has no forecast here.");
  });
});

describe("how clear the water is", () => {
  it("clear is an empty drop, stained half, dirty full; not known is a dash and no drop", () => {
    const clarity = { steps: LIGHT.clarity } as never, fill = (step: 0 | 1 | 2 | 3) => {
      render(<ClarityDrop palette={LIGHT} clarity={clarity} step={step} />);
      const y = screen.queryByTestId("clarity-drop-fill")?.getAttribute("y") ?? null, drop = screen.queryByTestId(`clarity-drop-${step}`) !== null;
      cleanup();
      return [drop, y];
    };
    expect(([0, 1, 2, 3] as const).map(fill)).toEqual([[true, null], [true, null], [true, "12.25"], [true, "2.5"]]);
    const { container } = render(<ClarityDrop palette={LIGHT} clarity={clarity} step={null} />);
    expect([screen.queryByTestId("clarity-unknown") !== null, container.innerHTML.includes("M12 22a7")]).toEqual([true, false]);   // MUTATION PIN: a dotted drop, read as clear
  });
});
