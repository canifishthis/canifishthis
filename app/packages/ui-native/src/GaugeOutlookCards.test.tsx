/** (T2196) THE HEAD of the river, creek and gauge pages, and the next days' card: what each says, whole, and what it must never say below a dam. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dimensions } from "react-native";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { DamAbove, GaugeOutlook, Rise } from "@app/ui";
import { NextDaysCard, NowHead } from "./GaugeOutlookCards";
import { ClarityDrop } from "./StandingCharts";
import { LIGHT } from "./theme";

afterEach(cleanup);
const said = (id: string) => screen.queryByTestId(id)?.textContent?.replace(/\u00a0/g, " ") ?? null;
type Head = Parameters<typeof NowHead>[0];
const head = (o: Partial<Head> = {}) => render(<NowHead palette={LIGHT} standing="normal" at={0.5} day="2027-01-02" said="Normal" flow={34.3} level={1.85} step={null} {...o} />);
const RISE: Rise = { day: "2027-01-06", up: true, to: "much-above" };
const dam = (o: Partial<DamAbove> = {}): DamAbove => ({ kind: "dam", warns: "well", ...o });

describe("the water now", () => {
  it("the word, both numbers, the bar, and what is coming", () => {
    head({ rises: [RISE] });
    expect([said("now-word"), said("now-numbers"), said("standing-bar-normal"), said("rising-strip"), said("now-dam")])
      .toEqual(["Normal", "34.3 m³/s · 1.85 m", "Normal for early January", "Rising fast: very high Wed", null]);
    cleanup();
    head({ rises: [{ ...RISE, up: false, to: "below" }] });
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
  // (T2213, jasij 2027-01-02: one rule for map and page below dams) what the map's arrow tells, the strip says
  it("below a dam the line stands always, and the strip says the dam's warning or the forecast's rise", () => {
    head({ dam: dam() });
    expect([said("now-dam"), said("rising-strip")]).toEqual(["Below a dam. Flow can jump without warning.", null]);
    cleanup();
    head({ rises: [{ ...RISE, to: null, dam: true }], dam: dam() });
    expect(said("rising-strip")).toBe("Big rise likely by Wed");
    cleanup();
    head({ rises: [RISE], dam: dam({ kind: "weir" }) });
    expect([said("now-dam"), said("rising-strip")]).toEqual(["Below a lake weir. Flow is partly controlled.", "Rising fast: very high Wed"]);
  });
  // (T2213) MUTATION PIN: the level of this minute beside a word about the whole day's average
  it("where the tide moves the level: the average beside the word, and the level now under it", () => {
    head({ of: "level", flow: null, level: 2.68, average: 3.23, standing: "above", at: 0.8 });
    expect([said("water-now")!.startsWith("LevelHigh3.23 m"), said("now-level")]).toEqual([true, "Level now: 2.68 m"]);
  });
});

describe("the next days", () => {
  const at = ["2027-01-02T06:00:00Z", "2027-01-02T18:00:00Z"], band = [20, 30, 45, 70, 100] as never;
  const o = (run: GaugeOutlook["run"]): GaugeOutlook => ({ state: "ready", partial: false, again: () => {}, run, from: null, missing: null, band: Array(366).fill(band), years: [], opens: 0,
    days: { at, values: [34, 34.3], bandOn: () => band, forecast: null } as never, outlook: { rows: [{ day: "2027-01-02", value: 34.3, least: 34.3, standing: "normal", leastStanding: "normal", step: null, forecast: false }] } as never });
  const card = (x: GaugeOutlook, d: DamAbove | null = null) => { render(<NextDaysCard palette={LIGHT} o={x} quantity="discharge" dam={d} />); return [said("next-days-none"), document.body.textContent!.includes("Last 3 days")]; };
  it("with no forecast: the days that were, and why there is none", () => {
    expect(card(o(null))).toEqual(["No forecast for this gauge", true]);
    cleanup();
    expect(card(o(null), dam({ warns: "no" }))).toEqual(["The dam controls the flow", true]);
  });
  it("(T2207) the app is not sure of it: said over the days, below a dam too, and not where there is no forecast or our own range", () => {
    const doubt = "The app is not sure of this forecast. It starts far from today's reading.", run = { model: "CLEVER", issuedAt: null, horizonDays: 10 } as never;
    const says = (r: GaugeOutlook["run"], d: DamAbove | null = null, byDam = false) => { cleanup(); render(<NextDaysCard palette={LIGHT} o={{ ...o(r), byDam }} quantity="discharge" dam={d} doubt={doubt} />); return said("forecast-doubt"); };
    expect([says(run), says(null), says(run, dam()), says(run, dam(), true)]).toEqual([doubt, null, doubt, null]);
  });
  // MUTATION PIN (T2213, audit): "Today" stood as "To…" at text size 1.3 and up, in a column of 48
  it("the table's column of days grows with the text", () => {
    const wide = (fontScale: number) => {
      const spy = vi.spyOn(Dimensions, "get").mockReturnValue({ ...Dimensions.get("window"), fontScale });
      render(<NextDaysCard palette={LIGHT} o={o({ model: "CLEVER", issuedAt: null, horizonDays: 10 } as never)} quantity="discharge" />);
      fireEvent.click(screen.getByTestId("next-days-look-table"));
      const w = getComputedStyle(screen.getByTestId("next-days-table").firstElementChild!.firstElementChild!).width;
      cleanup(); spy.mockRestore();
      return parseFloat(w);
    };
    expect([wide(1), wide(1.3), wide(2)].map(Math.round)).toEqual([48, 62, 62]);
  });
  it("the forecast picked does not run here: says so, by its name", () => {
    render(<NextDaysCard palette={LIGHT} o={{ ...o(null), missing: "COFFEE" }} quantity="discharge" />);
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
