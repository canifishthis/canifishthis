/**
 * Owner 2026-10-21, the Conditions chart, mounted:
 *
 *   - "the way you switch gauges is far away from the plot" — the switch is the gauge card's title (T367: a tap opens
 *     the gauges as a list), above the reading and the plot it changes, not a screen below in the donor list;
 *   - "zoom and look at data better" — the zoom controls work, and a tap on the plot reads the value in core's words;
 *   - "not reporting today should say when last report was" — the quiet row says it.
 *
 * Whole strings only (AGENTS 33).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { fireGestureHandler, getByGestureTestId } from "react-native-gesture-handler/jest-utils";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { chartLabel, CONDITIONS_WORDS, donorLastReport, lastDataStamp, noGaugeSentence } from "@app/core";
import type { Panel, WaterSource, SectionId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { clearPanelCache } from "@app/ui";
import { ConditionsPanel } from "./ConditionsPanel";
import { LIGHT } from "./theme";


// (T1205) a reading is current by the clock: these fixtures read at 2026-09-04T06:00Z, so the clock is 06:05Z that day
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true }); vi.setSystemTime(Date.parse("2026-09-04T06:05:00Z")); });
afterEach(() => { vi.useRealTimers(); });

afterEach(cleanup);
/** (T920) the gauge legend sits in its own fold, closed by default: open it as a reader would (absent: nothing to open) */
const openGauges = () => {
  const fold = screen.queryByTestId("gauges-fold");
  if (fold) fireEvent.click(fold.querySelector("[role=button]")!);
};

beforeEach(clearPanelCache);

const SEC = 7 as SectionId;
const DAY = new Date(2026, 8, 4, 12);
const PANEL: Panel = { areaKm2: 50, members: [
  { station: "LEAD" as never, role: "up", areaKm2: 60, years: { discharge: 40, level: 40 }, regulated: false, sameRiver: true },
  { station: "DAM" as never, role: "down", areaKm2: 55, years: { discharge: 6, level: 6 }, regulated: true, sameRiver: true },
  { station: "QUIET" as never, role: "up", areaKm2: 300, years: { discharge: 30, level: 30 }, regulated: false, sameRiver: true },
] };
const ROUTES = [
  { station: "LEAD", name: "Lead Creek near Town", lat: 49, lon: -122, role: "up", path: [SEC] },
  { station: "DAM", name: "Dam Creek below the Dam", lat: 49.1, lon: -122.1, role: "down", path: [SEC] },
  { station: "QUIET", name: "Quiet River", lat: 49.2, lon: -122.2, role: "up", path: [SEC] },
];
const FIXTURE = makeFixtureSource();
const source = {
  panelsFor: async () => new Map([[SEC, PANEL]]),
  panelRoutes: async () => ROUTES,
  lakeStationsFor: async () => new Map(),
  gaugeForSection: async () => null,
  traceToGauge: async () => [],
  gaugeSeries: (_st: string, span: "72h" | "year", p?: never, m?: string) =>
    FIXTURE.gaugeSeries("08MH001" as never, span, p, m),
  gaugeParameters: async () => ["discharge", "level"],
  gaugeNow: async () => ({ fetchedAt: Date.now() - 5 * 60_000,
                           value: { discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below",
                                    at: "2026-09-04T06:00:00Z" } }),
} as unknown as WaterSource;
const feed = { index: async () => ({ stations: {
  LEAD: { percentile: 0.15, parameter: "discharge" as const, discharge: 0.15 },
  DAM: { percentile: 0.8, parameter: "discharge" as const, discharge: 0.8 },
  QUIET: { percentile: null, parameter: "discharge" as const, observedAt: "2026-08-30T10:00:00-08:00" },
} }) };

async function draw(src: WaterSource = source) {
  render(<GestureHandlerRootView>
    <ConditionsPanel source={src} section={SEC} palette={LIGHT} feed={feed} scroll={false} day={DAY} />
  </GestureHandlerRootView>);
  await waitFor(() => expect(screen.getByTestId("reading-figure")).toBeTruthy());
  expect(screen.getByTestId("gauge-title").textContent).toBe("Lead Creek near Town");
  openGauges();
}

/** (T367) the card's title is the switch: a press opens the gauges behind the estimate as a list */
const openList = () => {
  fireEvent.click(screen.getByTestId("gauge-pick"));
  return screen.getByTestId("gauge-list");
};
const title = () => screen.getByTestId("gauge-title").textContent;

const precedes = (a: Element, b: Element) =>
  (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

describe("the gauge switch sits by the plot", () => {
  it("runs switch → the gauge's reading → Flow | Level and 72 h | 1 week | Year on one row → the chart → its legend, all above the donor list", async () => {
    await draw();
    // the card, and its title the switch (the old kicker "AT LEAD CREEK NEAR TOWN" and the chip wrap are gone)
    expect(screen.getByTestId("gauge-card")).toBeTruthy();
    expect(screen.queryByText(CONDITIONS_WORDS.chartGauge)).toBeNull();
    // (T920 round 3, owner 2026-11-19: "level/flow selector is messy") the two toggles, the old segmented look, on ONE row
    // directly over the chart
    await waitFor(() => expect(screen.getByTestId("chart-legend")).toBeTruthy());
    const row = screen.getByTestId("chart-toggles");
    expect([...row.querySelectorAll("[role=radiogroup]")].map((g) => g.getAttribute("aria-label"))).toEqual(["Quantity", "Span"]);
    expect([...row.querySelectorAll("[role=radio]")].map((r) => r.textContent)).toEqual(["Flow", "Level", "72 h", "1 week", "Year"]);
    const order = [
      screen.getByTestId("gauge-pick"),
      screen.getByTestId("gauge-title"),
      screen.getByTestId("reading-figure"),
      row,
      screen.getByLabelText(chartLabel("72h")),
      screen.getByTestId("chart-legend"),
      screen.getByLabelText(CONDITIONS_WORDS.donorList),
    ];
    for (let i = 1; i < order.length; i++)
      expect(precedes(order[i - 1]!, order[i]!), `item ${i} after item ${i - 1}`).toBe(true);
    // the list is shut until the title is pressed; every donor is then offered, the quiet one too: it says what it
    // last said (see "charting a quiet gauge")
    expect(screen.queryByTestId("gauge-list")).toBeNull();
    expect(screen.getByTestId("gauge-pick").getAttribute("aria-expanded")).toBe("false");
    const list = openList();
    expect(screen.getByTestId("gauge-pick").getAttribute("aria-expanded")).toBe("true");
    expect(list.getAttribute("role")).toBe("radiogroup");
    expect(precedes(screen.getByTestId("gauge-title"), list)).toBe(true);
    expect(screen.getByRole("radio", { name: "Showing LEAD, Lead Creek near Town, 80% of the estimate" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Chart QUIET, Quiet River, not reporting" })).toBeTruthy();
  });

  it("charts the gauge picked there, and marks it", async () => {
    await draw();
    openList();
    fireEvent.click(screen.getByRole("radio", { name: "Chart DAM, Dam Creek below the Dam, 20% of the estimate" }));
    await waitFor(() => expect(title()).toBe("Dam Creek below the Dam"));
    // a pick closes the list; opened again, the picked gauge is the one marked
    expect(screen.queryByTestId("gauge-list")).toBeNull();
    openList();
    expect(screen.getByRole("radio", { name: "Showing DAM, Dam Creek below the Dam, 20% of the estimate" })
      .getAttribute("aria-checked")).toBe("true");
  });

  it("hides the silent gauge from the list and says when it last reported, in one line (owner 2026-10-22)", async () => {
    await draw();
    await waitFor(() => expect(screen.getByText("Dam Creek below the Dam")).toBeTruthy());
    expect(screen.queryByText("Not reporting today.")).toBeNull();
    // core's stamp for that instant, in the device's zone — the whole line, as drawn
    expect(screen.getByText(
      `Not reporting: Quiet River (last ${lastDataStamp("2026-08-30T10:00:00-08:00", DAY.getTime())})`)).toBeTruthy();
    expect(lastDataStamp("2026-08-30T10:00:00-08:00", DAY.getTime(), "America/Vancouver")).toBe("30 Aug, 11:00 PDT");
  });
});

/** The review's 08MH055: a quiet gauge with no file — no reading and no series to chart. */
const silent = {
  ...(source as unknown as Record<string, unknown>),
  gaugeNow: async (st: string) => (st === "QUIET" ? null : (source as unknown as {
    gaugeNow: (s: string) => Promise<unknown> }).gaugeNow(st)),
  gaugeSeries: (st: string, span: "72h" | "year", p?: never, m?: string) =>
    (st === "QUIET" ? Promise.resolve(null) : FIXTURE.gaugeSeries("08MH001" as never, span, p, m)),
} as unknown as WaterSource;

describe("charting a quiet gauge (review 2026-10-21)", () => {
  it("says the gauge is quiet and when it last reported, in the card — never the no-gauge refusal", async () => {
    await draw(silent);
    openList();
    fireEvent.click(screen.getByRole("radio", { name: "Chart QUIET, Quiet River, not reporting" }));
    await waitFor(() => expect(title()).toBe("Quiet River"));
    // the headline answered from three gauges; picking one to chart does not take that back
    expect(screen.queryByText(noGaugeSentence())).toBeNull();
    const said = screen.getAllByText(donorLastReport("2026-08-30T10:00:00-08:00"));
    // (T367) the quiet gauge's last report is in the card's foot, after its title and the chart's controls
    const foot = screen.getByTestId("gauge-card-foot");
    expect(said.some((el) => foot.contains(el)), "the last report sits in the card's foot").toBe(true);
    expect(precedes(screen.getByTestId("gauge-title"), foot)).toBe(true);
    expect(precedes(screen.getByLabelText(CONDITIONS_WORDS.controls.span), foot)).toBe(true);
  });
});

/** The plot's own element, for the browser's wheel. */
const plot = () => screen.getByLabelText(chartLabel("72h")).querySelector("svg")!;
const wheel = (deltaY: number) => {
  const e = new WheelEvent("wheel", { deltaY, bubbles: true, cancelable: true });
  plot().dispatchEvent(e);
  return e.defaultPrevented;
};

describe("the chart zooms and reads out", () => {
  const ready = async () => {
    await draw();
    await waitFor(() => expect(screen.getByRole("button", { name: CONDITIONS_WORDS.zoom.in })).toBeTruthy());
  };

  it("opens on the whole chart: zoom out and whole chart have nothing to do", async () => {
    await ready();
    expect(screen.getByRole("button", { name: CONDITIONS_WORDS.zoom.out }).getAttribute("aria-disabled"))
      .toBe("true");
    expect(screen.getByRole("button", { name: CONDITIONS_WORDS.zoom.fit }).getAttribute("aria-disabled"))
      .toBe("true");
    // the hint, whole, and no read-out yet
    expect(screen.getByTestId("chart-hint").textContent).toBe(CONDITIONS_WORDS.zoomHint.pointer);
    expect(screen.queryByText(/^\d{4}-\d\d-\d\d at \d\d:\d\d .+ · [\d.]+ m³\/s/)).toBeNull();
  });

  it("zooms in, then the whole chart puts it back", async () => {
    await ready();
    fireEvent.click(screen.getByRole("button", { name: CONDITIONS_WORDS.zoom.in }));
    await waitFor(() => expect(screen.getByRole("button", { name: CONDITIONS_WORDS.zoom.out })
      .getAttribute("aria-disabled")).not.toBe("true"));
    fireEvent.click(screen.getByRole("button", { name: CONDITIONS_WORDS.zoom.fit }));
    await waitFor(() => expect(screen.getByRole("button", { name: CONDITIONS_WORDS.zoom.out })
      .getAttribute("aria-disabled")).toBe("true"));
  });

  it("a tap on the plot reads the value there in core's words, the value first on its own row; a double-tap clears it", async () => {
    await ready();
    act(() => { fireGestureHandler(getByGestureTestId("chart-tap"), [{ x: 200, y: 80 }, { x: 200, y: 80 }]); });
    // (T1568, owner 2026-12-14: "Cant see number here") the read-out is its own row over the chart, in two lines: the value (and
    // the middle level) first, the date under it; neither shares a row with the zoom buttons, so neither can run under them
    const value = await waitFor(() => screen.getByTestId("chart-readout-value").textContent!);
    expect(value).toMatch(/^[\d.]+ m³\/s( forecast)?( · middle level [\d.]+)?$/);
    expect(screen.getByTestId("chart-readout-when").textContent).toMatch(/^\d{4}-\d\d-\d\d( at \d\d:\d\d .+)?$/);
    expect(screen.getByTestId("chart-readout").contains(screen.getByRole("toolbar"))).toBe(false);
    expect(screen.getByTestId("chart-readout-value").textContent).not.toBe(CONDITIONS_WORDS.zoomHint.pointer);
    // (T920, T1511) the hint sits on its own line under the chart and stays, so reading a value never moves the chart or the key
    expect(screen.getByTestId("chart-hint").textContent).toBe(CONDITIONS_WORDS.zoomHint.pointer);
    act(() => { fireGestureHandler(getByGestureTestId("chart-double-tap"), [{ x: 1, y: 1 }, { x: 1, y: 1 }]); });
    await waitFor(() => expect(screen.queryByTestId("chart-readout-value")).toBeNull());
    expect(screen.getByTestId("chart-readout").textContent).toBe("");
    expect(screen.getByTestId("chart-hint").textContent).toBe(CONDITIONS_WORDS.zoomHint.pointer);
  });

  it("a wheel the chart cannot use scrolls the page: out at the whole chart, in at the narrowest", async () => {
    await ready();
    expect(wheel(400), "zoom out at the whole chart: the page scrolls").toBe(false);
    // a trackpad pinch (ctrl+wheel) over the chart never zooms the PAGE, even with nothing left to zoom
    const pinch = new WheelEvent("wheel", { deltaY: 400, ctrlKey: true, bubbles: true, cancelable: true });
    plot().dispatchEvent(pinch);
    expect(pinch.defaultPrevented).toBe(true);
    expect(screen.getByRole("button", { name: CONDITIONS_WORDS.zoom.out }).getAttribute("aria-disabled"))
      .toBe("true");
    expect(wheel(-100), "zoom in: the chart takes it").toBe(true);
    await waitFor(() => expect(screen.getByRole("button", { name: CONDITIONS_WORDS.zoom.out })
      .getAttribute("aria-disabled")).not.toBe("true"));
    // in, and in, to the narrowest window; then one more notch in is the page's
    for (let i = 0; i < 40; i++) act(() => { wheel(-400); });
    expect(wheel(-400), "zoom in at the narrowest: the page scrolls").toBe(false);
    expect(wheel(100), "zoom out from the narrowest: the chart takes it").toBe(true);
  });

  it("(T985 #4) the date bar has a handle: a drag scrubs, the arrows step, a hold-then-drag scrubs the body; the axis strip pans", async () => {
    await ready();
    // (T1684) there before anything is read, for the keyboard: outside the image, out of the finger's way, at the newest reading
    const waiting = screen.getByTestId("chart-handle");
    expect(waiting.closest("[role=img]")).toBeNull();
    expect(getComputedStyle(waiting).pointerEvents).toBe("none");
    expect(screen.queryByTestId("chart-readout-value")).toBeNull();
    fireEvent.focus(waiting);
    expect(screen.getByTestId("chart-readout-value").textContent).not.toBe("");
    act(() => { fireGestureHandler(getByGestureTestId("chart-tap"), [{ x: 200, y: 80 }, { x: 200, y: 80 }]); });
    const handle = await screen.findByTestId("chart-handle");
    expect(handle.getAttribute("role")).toBe("slider");
    expect(handle.getAttribute("aria-label")).toBe(CONDITIONS_WORDS.scrub.handle);
    const said = () => screen.getByTestId("chart-handle").getAttribute("aria-valuetext");
    const first = said();
    expect(first).toMatch(/^\d{4}-\d\d-\d\d at \d\d:\d\d/);
    act(() => { fireGestureHandler(getByGestureTestId("chart-handle"), [{ translationX: 0 }, { translationX: 60 }]); });
    await waitFor(() => expect(said()).not.toBe(first));
    const dragged = said();
    fireEvent.keyDown(screen.getByTestId("chart-handle"), { key: "ArrowLeft" });
    await waitFor(() => expect(said()).not.toBe(dragged));
    const keyed = said();
    act(() => { fireGestureHandler(getByGestureTestId("chart-hold"), [{ x: 120, y: 80 }, { x: 140, y: 80 }]); });
    await waitFor(() => expect(said()).not.toBe(keyed));
    // the axis strip is there only while zoomed, and a drag on it pans (no one-finger pan on the body any more)
    expect(screen.queryByTestId("chart-axis")).toBeNull();
    act(() => { fireGestureHandler(getByGestureTestId("chart-pinch"),
      [{ scale: 1, focalX: 180 }, { scale: 1.5, focalX: 180 }, { scale: 3, focalX: 180 }]); });
    await screen.findByTestId("chart-axis");
    expect(screen.getByTestId("chart-axis").textContent).toBe(CONDITIONS_WORDS.scrub.axisHint);
    expect(() => getByGestureTestId("chart-pan")).toThrow();
    act(() => { fireGestureHandler(getByGestureTestId("chart-axis"), [{ translationX: 0 }, { translationX: -50 }]); });
  });

  it("a pinch zooms in", async () => {
    await ready();
    act(() => { fireGestureHandler(getByGestureTestId("chart-pinch"),
      [{ scale: 1, focalX: 180 }, { scale: 1.5, focalX: 180 }, { scale: 3, focalX: 180 }]); });
    await waitFor(() => expect(screen.getByRole("button", { name: CONDITIONS_WORDS.zoom.out })
      .getAttribute("aria-disabled")).not.toBe("true"));
  });
});

/**
 * (T920, owner 2026-11-19: "we also cant switch between year and recent view anymore") THE SPAN AND THE QUANTITY SWITCH
 * WHAT THE CHART DRAWS, not only the toggle's state: Year draws the year chart (its name, its axis, its line), 72 h draws
 * the recent chart again; Level draws the level chart in metres.
 */
describe("the chart's toggles change the chart", () => {
  const drawnChart = () => {
    const img = screen.getByTestId("gauge-card").querySelector("[role=img][aria-label]")!;
    const svg = img.querySelector("svg")!;
    return { name: img.getAttribute("aria-label"),
             axis: [...svg.querySelectorAll("text")].map((t) => t.textContent).join("|"),
             line: [...svg.querySelectorAll("path")].map((p) => p.getAttribute("d")).join("|"),
             unit: screen.getByTestId("chart-unit").textContent };
  };
  const radio = (group: string, name: string) =>
    [...screen.getByTestId(group).querySelectorAll("[role=radio]")].find((r) => r.textContent === name)!;

  it("Year draws the year chart; 72 h draws the recent chart again", async () => {
    await draw();
    await waitFor(() => expect(screen.getByLabelText(chartLabel("72h"))).toBeTruthy());
    const recent = drawnChart();
    expect(radio("chart-span", "72 h").getAttribute("aria-checked")).toBe("true");
    fireEvent.click(radio("chart-span", "Year"));
    await waitFor(() => expect(screen.getByLabelText(chartLabel("year"))).toBeTruthy());
    await waitFor(() => expect(drawnChart().line).not.toBe(recent.line));
    const year = drawnChart();
    expect(radio("chart-span", "Year").getAttribute("aria-checked")).toBe("true");
    expect(year.name).toBe(chartLabel("year"));
    expect(year.axis).not.toBe(recent.axis);
    fireEvent.click(radio("chart-span", "72 h"));
    await waitFor(() => expect(drawnChart()).toEqual(recent));
  });

  // (T1684) the Year chart's forecast began on its last day, not today; the owner's forecast is for 72 h and 1 week (T1206)
  it("Year offers no forecast switches; they are back on 1 week", async () => {
    await draw();
    await waitFor(() => expect(screen.getByTestId("chart-model-off")).toBeTruthy());
    const switches = () => document.querySelectorAll("[data-testid^=chart-model-]").length;
    const had = switches();
    expect(had).toBeGreaterThan(1);
    fireEvent.click(radio("chart-span", "Year"));
    await waitFor(() => expect(screen.getByLabelText(chartLabel("year"))).toBeTruthy());
    await waitFor(() => expect(switches()).toBe(0));
    fireEvent.click(radio("chart-span", "1 week"));
    await waitFor(() => expect(switches()).toBe(had));
    fireEvent.click(radio("chart-span", "72 h"));   // the choice is remembered: left as it was
  });

  it("Level draws the level chart, in metres; Flow draws the flow chart again", async () => {
    await draw();
    await waitFor(() => expect(screen.getByLabelText(chartLabel("72h"))).toBeTruthy());
    const flow = drawnChart();
    expect(flow.unit).toBe("m³/s");
    fireEvent.click(radio("chart-quantity", "Level"));
    await waitFor(() => expect(drawnChart().unit).toBe("m"));
    await waitFor(() => expect(drawnChart().line).not.toBe(flow.line));
    fireEvent.click(radio("chart-quantity", "Flow"));
    await waitFor(() => expect(drawnChart()).toEqual(flow));
  });
});

it("(T2001) Escape with the gauge list open closes the list; the next one is Back", async () => {
  const { useEscapeBack } = await import("./escapeBack");
  let backs = 0;
  const Page = () => { useEscapeBack(() => { backs++; return true; }, true); return null; };
  render(<Page />);
  await draw();
  openList();
  const escape = () => act(() => { fireEvent.keyDown(document.body, { key: "Escape" }); });
  escape();
  expect([screen.queryByTestId("gauge-list"), backs]).toEqual([null, 0]);
  escape();
  expect(backs).toBe(1);
});
