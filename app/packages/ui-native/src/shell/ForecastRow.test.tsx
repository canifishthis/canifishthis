/**
 * (T1189, owner 2026-11-28: "C: forecast row") THE CONDITIONS FOOT'S FORECAST ROW, drawn. Core's `forecastRowVM` words it (pinned in
 * core's forecastRow.test.ts); this pins what the SCREEN does with it: a sentence, one tile per day in its band's colour with its
 * flow's move from the day before as arrows (T1299: one a little, two a lot, a flat line the same; never the band), a pale dashed tile for a day few gauges forecast, an empty dashed tile (with its reason aloud) for a day none does, the key
 * in words, Level's "No forecast for level", Temp's bands, and every state shown (offline, loading, failed, in no group). A tap on a
 * tile is the one day pick, once.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { CHANGE_LEGEND, forecastRowVM, TEMP_LEGEND, type GroupForecastDay } from "@app/core";
import { LayoutWidthContext, type ForecastRowState, type Horizon } from "@app/ui";
import { ConditionsFoot } from "./ConditionsFoot";
import { ChangeKey, changeKeyOn } from "./ChangeKey";
import { CORNER_CLEAR } from "./InfoFoot";
import { ForecastRow, TemperatureRow } from "./ForecastRow";
import { hitArea } from "../regs/hit";
import { SAY_AFTER_MS } from "../regs/NetWaiting";
import { DARK, flowRampStops, LIGHT, rampColour, type Palette } from "../theme";

afterEach(() => { cleanup(); vi.useRealTimers(); });

const SAT = new Date(2026, 10, 28, 12);                       // Sat 28 Nov 2026: the days read Sun .. Sat
const VL = 0.05, LO = 0.15, NO = 0.5, HI = 0.8, VH = 0.95;
const BASIN = { id: "COW", name: "Cowichan" };
const day = (d: number, p: number | null, o: Partial<GroupForecastDay> = {}): GroupForecastDay =>
  ({ day: d, percentile: p, cover: d === 0 ? null : p === null ? 0 : 1, steadyPercentile: d === 0 ? p : null, elsewhere: false, unweighed: false, move: null, ...o });
const week = (ps: readonly (number | null)[], pale: readonly number[] = [], extra: Record<number, Partial<GroupForecastDay>> = {}) =>
  ps.map((p, d) => day(d, p, { ...(pale.includes(d) ? { cover: 0.3 } : {}), ...extra[d] }));
const ready = (days: GroupForecastDay[] | null, quantity: "discharge" | "level" = "discharge", on = 0 as const,
               name = "Cowichan"): ForecastRowState =>
  ({ state: "ready", basin: { ...BASIN, name }, vm: forecastRowVM(name, days, on, quantity, SAT) });

const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
const THEME_OF = new Map<Palette, string>([[LIGHT, "light"], [DARK, "dark"]]);
const show = (state: ForecastRowState, onPick: (d: Horizon) => void = () => {}, palette = LIGHT) =>
  render(<ForecastRow state={state} palette={palette} theme={THEME_OF.get(palette)!} onPick={onPick} />);
/** one tile's drawn box: the bordered block under the day's name */
const box = (d: number) => screen.getByTestId(`forecast-row-day-${d}`).children[1] as HTMLElement;
/** (T1299) a tile's one mark: its move's arrows (`icon-move…`), else none; the band is its colour, its label and the key's word */
const mark = (d: number) => within(box(d)).queryByTestId(/^icon-/)?.getAttribute("data-testid") ?? null;

describe("a sure week", () => {
  const WEEK = week([VH, HI, HI, VH, HI, VH, HI, NO]);

  it("is one sentence over eight tiles named by weekday (Now + 7), the lit one pressed", () => {
    show(ready(WEEK));
    // a week that swings through four bands reads "up and down", never a per-day claim
    expect(screen.getByTestId("forecast-row-sentence").textContent).toBe("Cowichan: very high now, then goes up and down between normal and very high");
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((d) => (screen.getByTestId(`forecast-row-day-${d}`).children[0] as HTMLElement).textContent))
      .toEqual(["Now", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
    expect(screen.getByTestId("forecast-row-day-0").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("forecast-row-day-1").getAttribute("aria-pressed")).toBe("false");
  });

  it("(T1299) every tile wears the MAP's colour for its percentile; its arrows are its FLOW's move, never its band", () => {
    // day 1 falls by half into High, day 3 rises a little into Very high, day 7 holds: the arrows follow the flow, not the bands
    show(ready(week([VH, HI, HI, VH, HI, VH, HI, NO], [], { 1: { move: 0.5 }, 3: { move: 1.2 }, 4: { move: 0.85 }, 7: { move: 1.02 } })));
    const stops = flowRampStops("light");
    expect([0, 1, 3, 7].map((d) => [mark(d), getComputedStyle(box(d)).backgroundColor]))
      .toEqual([[null, rgb(rampColour(stops, VH))], ["icon-moveDownLot", rgb(rampColour(stops, HI))],
                ["icon-moveUp", rgb(rampColour(stops, VH))], ["icon-moveSame", rgb(rampColour(stops, NO))]]);
    expect([2, 4, 5].map(mark)).toEqual([null, "icon-moveDown", null]);     // no move known: no arrow
    expect(screen.getByTestId("forecast-row-day-4").getAttribute("aria-label")).toBe("Wed: high, flow down a little from the day before");
    expect(screen.getByTestId("forecast-row-day-5").getAttribute("aria-label")).toBe("Thu: very high");
  });

  it("(T1299) the arrows' key: its own line under the bands, in words, when some day has a move", () => {
    show(ready(week([HI, HI, VH], [], { 1: { move: 1.6 } })));
    const key = screen.getByTestId("forecast-move-key");
    expect(key.textContent).toBe("From the day before:a littlea lotsame");
    expect([...key.querySelectorAll("[data-testid^='icon-']")].map((e) => e.getAttribute("data-testid")))
      .toEqual(["icon-moveUp", "icon-moveDown", "icon-moveUpLot", "icon-moveDownLot", "icon-moveSame"]);
    cleanup();
    // no move anywhere (an older feed): the line's room is held so the row keeps its height, but it says nothing
    show(ready(week([HI, HI, VH])));
    expect(screen.getByTestId("forecast-move-slot").textContent).toBe("");
    expect(screen.queryByTestId("forecast-move-key")).toBeNull();
    cleanup();
    // Level never has arrows, so no arrow line at all
    show(ready(week([HI, null]), "level"));
    expect(screen.queryByTestId("forecast-move-slot")).toBeNull();
  });

  it("(second review A) a river at the 30th percentile: the tile is the map's colour there (between the p25 and p50 stops), not the Normal swatch", () => {
    show(ready(week([0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3])));
    const stops = flowRampStops("light");
    const tile = getComputedStyle(box(1)).backgroundColor;
    expect(tile).toBe(rgb(rampColour(stops, 0.3)));
    expect(tile).not.toBe(rgb(LIGHT.band.normal));
    expect(screen.getByTestId("forecast-row-day-1").getAttribute("aria-label")).toBe("Sun: normal");
  });

  it("a steady week reads as one plain sentence", () => {
    show(ready(week([VH, VH, VH, VH, HI, HI, HI, HI])));
    expect(screen.getByTestId("forecast-row-sentence").textContent).toBe("Cowichan: very high now, high from Wed");
  });

  it("the key is the five bands in words, high to low, and no pale line when no day is pale", () => {
    show(ready(WEEK));
    expect(screen.getByTestId("forecast-key").textContent).toBe("Very highHighNormalLowVery low");
    expect(screen.queryByTestId("forecast-key-note")).toBeNull();                       // owner 2026-11-28: the colour note is gone
    expect(screen.queryByTestId("forecast-pale-key")).toBeNull();
  });

  it("(T1299) no band draws an arrow, in the dark theme too: with no move each tile is its band's colour and nothing else", () => {
    for (const palette of [LIGHT, DARK]) {
      show(ready(week([VL, LO, NO, HI, VH, VL, LO, NO])), () => {}, palette);
      expect([0, 1, 2, 3, 4].map(mark)).toEqual([null, null, null, null, null]);
      expect(screen.getByTestId("forecast-key").querySelectorAll("[data-testid^='icon-']").length).toBe(0);
      cleanup();
    }
  });
});

describe("pale days: few of the water's gauges forecast them", () => {
  it("a pale tile is its band's colour washed toward the card, with a dashed edge; the sentence does not read it and says so", () => {
    show(ready(week([HI, HI, LO, LO, NO, NO, NO, NO], [2, 3, 4, 5, 6, 7])));
    expect(screen.getByTestId("forecast-row-sentence").textContent).toBe("Cowichan: high until the end of Sun");
    const sure = getComputedStyle(box(1)), pale = getComputedStyle(box(2));
    expect([sure.borderStyle, pale.borderStyle]).toEqual(["solid", "dashed"]);
    expect(pale.backgroundColor).not.toBe(sure.backgroundColor);
    expect(pale.backgroundColor).not.toBe(rgb(LIGHT.band.below));          // washed, not the band's own colour
    expect(screen.getByTestId("forecast-row-day-2").getAttribute("aria-label")).toBe("Mon: low, forecast from few gauges");
    expect(screen.getByTestId("forecast-pale-key").textContent).toBe("Pale days: forecast from few gauges");
  });

  it("a water whose every forecast day is pale reads 'forecast from few gauges' in the sentence (Harrison's shape)", () => {
    show(ready(week([HI, LO, NO, LO, NO, LO, NO, LO], [1, 2, 3, 4, 5, 6, 7]), "discharge", 0, "Harrison River"));
    expect(screen.getByTestId("forecast-row-sentence").textContent).toBe("Harrison River: high now, forecast from few gauges");
  });
});

describe("a day no gauge forecasts is an empty dashed tile, and its reason is the tile's spoken name", () => {
  it("the three reasons are three distinct labels (none, only other gauges, only short-record gauges)", () => {
    show(ready(week([HI, HI, null, null, null, HI, HI, HI], [], { 2: { elsewhere: false }, 3: { elsewhere: true }, 4: { unweighed: true } })));
    expect([2, 3, 4].map((d) => screen.getByTestId(`forecast-row-day-${d}`).getAttribute("aria-label"))).toEqual([
      "Mon: no gauge forecasts this day", "Tue: only other gauges forecast this day", "Wed: only gauges with too short a record forecast this day"]);
    expect([2, 3, 4].map((d) => [mark(d), getComputedStyle(box(d)).borderStyle, box(d).textContent])).toEqual([[null, "dashed", "–"], [null, "dashed", "–"], [null, "dashed", "–"]]);
  });

  it("no gauge reads now: the sentence says so, the Now tile is empty and says why", () => {
    show(ready(week([null, HI, HI, HI, HI, HI, HI, HI])));
    expect(screen.getByTestId("forecast-row-sentence").textContent).toBe("Cowichan: no reading now");
    expect([mark(0), screen.getByTestId("forecast-row-day-0").getAttribute("aria-label")]).toEqual([null, "Now: no reading now, showing"]);
  });
});

describe("Level and Temperature", () => {
  it("Level has no forecast: Now keeps its tile and the row says 'No forecast for level' in place of the other days", () => {
    show(ready(week([HI, null, null, null, null, null, null, null]), "level"));
    expect(screen.getByTestId("forecast-row-note").textContent).toBe("No forecast for level");
    expect(screen.getByTestId("forecast-row-sentence").textContent).toBe("Cowichan: high now, no forecast");
    expect([0, 1, 2].map((d) => screen.queryByTestId(`forecast-row-day-${d}`) !== null)).toEqual([true, false, false]);
    expect(screen.getByTestId("forecast-key")).toBeTruthy();
  });

  it("Temperature shows its title, 'No forecast for temperature' and its three bands in the publisher's words", () => {
    render(<TemperatureRow palette={LIGHT} />);
    expect(screen.getByTestId("temperature-row").textContent).toContain("Water temperature now");
    expect(screen.getByTestId("temperature-row-note").textContent).toBe("No forecast for temperature");
    for (const b of TEMP_LEGEND) expect(screen.getByText(b.label)).toBeTruthy();
    expect(screen.queryByTestId("forecast-row-day-0")).toBeNull();
  });
});

describe("every state is a shown state", () => {
  it("the gauge feed is not here (offline): said apart from 'no reading now', no tiles, no key", () => {
    show(ready(null));
    expect(screen.getByTestId("forecast-row-sentence").textContent).toBe("Cowichan: no gauge feed to read");
    expect([screen.queryByTestId("forecast-row-day-0"), screen.queryByTestId("forecast-key")]).toEqual([null, null]);
  });

  it("in no watershed: the place's own line", () => {
    show({ state: "none", line: "No watershed here." });
    expect(screen.getByTestId("forecast-row-none").textContent).toBe("No watershed here.");
  });

  it("loading says so once the line is known slow, never a blank", () => {
    vi.useFakeTimers();
    show({ state: "loading" });
    expect(screen.queryByTestId("forecast-row-loading")).toBeNull();
    act(() => { vi.advanceTimersByTime(SAY_AFTER_MS + 10); });
    expect(screen.getByTestId("forecast-row-loading").textContent).toMatch(/Watershed days/);
  });

  it("failed is said at once, as the failure it is", () => {
    show({ state: "failed", error: new Error("the gauge feed could not be read") });
    expect(screen.getByTestId("forecast-row-failed").textContent).toMatch(/Watershed days/);
  });
});

const cellOf = () => screen.getByTestId("forecast-row-change");

describe("a tap on a tile is the one day pick", () => {
  it("calls the pick once with that day (Now included), through the foot as the Shell hands it", () => {
    const pick = vi.fn();
    const col = { flowParam: "discharge", horizon: 0, mm: { onConditions: true }, cond: { marks: [] }, regsLayer: "standard", setFlowParam: () => {},
                  forecastRow: ready(week([HI, HI, HI, HI, HI, HI, HI, HI])), pickDay: pick,
                  layers: { water: { drawn: "regulations" }, effective: { groups: {}, layers: { gauges: true } } } } as never;
    render(<LayoutWidthContext.Provider value={390}><ConditionsFoot col={col} palette={LIGHT} theme="light" /></LayoutWidthContext.Provider>);
    fireEvent.click(screen.getByTestId("forecast-row-day-3"));
    expect(pick.mock.calls).toEqual([[3]]);
    fireEvent.click(screen.getByTestId("forecast-row-day-0"));
    expect(pick.mock.calls).toEqual([[3], [0]]);
  });

  it("every cell reaches a 44 x 44 press (hitSlop) and has a spoken name; each is as wide as its word and the rest is shared equally", () => {
    show(ready(week([HI, HI, HI, HI, HI, HI, HI, HI])));
    const cells = [...[0, 1, 2, 3, 4, 5, 6, 7].map((d) => screen.getByTestId(`forecast-row-day-${d}`)), cellOf()];
    for (const [i, t] of cells.entries()) {
      const area = hitArea(t.getAttribute("data-hitslop")!)!;
      expect([i, area.w >= 44, area.h >= 44, (t.getAttribute("aria-label") ?? "").length > 0]).toEqual([i, true, true, true]);
      // every cell is as wide as its word (basis auto, never cut) and shares the room left equally (grow 1)
      const st = getComputedStyle(t);
      expect([i, st.flexGrow, st.flexBasis]).toEqual([i, "1", "auto"]);
    }
    const group = screen.getByTestId("forecast-row-days");
    // the row scrolls only when large text needs more than it has (pinned in tools/forecast-row-layout.test.ts at normal text: it does not)
    expect([group.children[0]!.children.length, getComputedStyle(group).overflowX]).toEqual([9, "auto"]);
    // the sentence is read once: the header says it, the group carries no second label
    expect(group.getAttribute("aria-label")).toBeNull();
    // the whole word "Change" is in its cell, on one line
    expect((cellOf().children[0] as HTMLElement).textContent).toBe("Change");
  });
});

describe("the row keeps one size while the map moves (T1283)", () => {
  /** the sentence's reserved height and the pale line's slot: pinned as styles (jsdom has no layout) */
  const room = () => [getComputedStyle(screen.getByTestId("forecast-row-sentence")).minHeight,
                      getComputedStyle(screen.getByTestId("forecast-pale-slot")).minHeight];

  it("the sentence reserves two lines (2 x 19 px) and the key line keeps its 40 px slot (two caption lines), with a pale day and without", () => {
    show(ready(week([HI, HI, HI, HI, HI, HI, HI, HI])));
    expect(room()).toEqual(["38px", "40px"]);
    expect(screen.queryByTestId("forecast-pale-key")).toBeNull();
    cleanup();
    show(ready(week([HI, HI, LO, LO, NO, NO, NO, NO], [2, 3, 4, 5, 6, 7])));
    expect(room()).toEqual(["38px", "40px"]);
    expect(screen.getByTestId("forecast-pale-key").textContent).toBe("Pale days: forecast from few gauges");
  });

  it("a one-line sentence and a long one are drawn in the same reserved room", () => {
    show(ready(week([HI, HI, HI, HI, HI, HI, HI, HI])));
    const short = room();
    cleanup();
    show(ready(week([VL, LO, VH, LO, VH, LO, NO, null]), "discharge", 0, "Squamish River"));
    expect(screen.getByTestId("forecast-row-sentence").textContent!.length).toBeGreaterThan(60);
    expect(room()).toEqual(short);
  });
});

describe("Change is the row's last cell (T1284)", () => {
  const WEEK = week([HI, HI, HI, HI, HI, HI, HI, HI]);
  it("comes after Sat, is named Change, and a tap is the one day pick with 'change'", () => {
    const pick = vi.fn();
    show(ready(WEEK), pick);
    const days = cellOf().parentElement!.children;
    expect([days.length, days[days.length - 1]]).toEqual([9, cellOf()]);
    expect((cellOf().children[0] as HTMLElement).textContent).toBe("Change");
    expect(cellOf().getAttribute("aria-label")).toBe("Expected change over the next 10 days");
    expect(within(cellOf()).getByTestId("icon-change")).toBeTruthy();                  // ONE symbol, not a colour strip
    fireEvent.click(cellOf());
    expect(pick.mock.calls).toEqual([["change"]]);
  });

  it("lit when Change is the horizon, and then no day is lit", () => {
    show(ready(WEEK, "discharge", "change" as never));
    expect([cellOf().getAttribute("aria-pressed"), cellOf().getAttribute("aria-label")]).toEqual(["true", "Expected change over the next 10 days, showing"]);
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((d) => screen.getByTestId(`forecast-row-day-${d}`).getAttribute("aria-pressed"))).toEqual(Array(8).fill("false"));
  });

  it("is not offered under Level, or where no day ahead can be read (it would do nothing)", () => {
    show(ready(week([HI, null, null, null, null, null, null, null]), "level"));
    expect(screen.queryByTestId("forecast-row-change")).toBeNull();
    cleanup();
    show(ready(week([HI, null, null, null, null, null, null, null])));
    expect(screen.queryByTestId("forecast-row-change")).toBeNull();
  });

  it("the foot never carries the change key: it is on the map, so the foot is the same with Change on or off", () => {
    const col = (horizon: Horizon) => ({ flowParam: "discharge", horizon, mm: { onConditions: true }, cond: { marks: [] }, regsLayer: "standard", setFlowParam: () => {},
      forecastRow: ready(WEEK, "discharge", horizon as never), pickDay: () => {},
      layers: { water: { drawn: "regulations" }, effective: { groups: {}, layers: { gauges: true } } } } as never);
    const heightOf = (horizon: Horizon) => { const r = render(<LayoutWidthContext.Provider value={390}><ConditionsFoot col={col(horizon)} palette={LIGHT} theme="light" /></LayoutWidthContext.Provider>);
      const t = [screen.queryByTestId("change-key"), screen.getByTestId("forecast-row").innerHTML.replace(/aria-pressed="\w+"|style="[^"]*"/g, "").length]; r.unmount(); return t; };
    expect(heightOf(0)[0]).toBeNull();
    expect(heightOf("change")[0]).toBeNull();
  });
});

describe("the change key, on the map like the Runs key (T1284)", () => {
  it("is a small card of three swatches and their words, named aloud, taking no touch, over the corner furniture like the Runs key", () => {
    render(<ChangeKey theme="light" palette={LIGHT} bottom={120} />);
    const key = screen.getByTestId("change-key");
    expect(key.textContent).toBe(`${CHANGE_LEGEND.high}${CHANGE_LEGEND.mid}${CHANGE_LEGEND.low}`);
    // (owner 2026-11-28: the "Expected change" heading took way too much space) no heading: three words, nothing longer
    expect(key.textContent).toBe("RisingSteadyFalling");
    expect(key.getAttribute("aria-label")).toBe(CHANGE_LEGEND.describe);
    const st = getComputedStyle(key);
    expect([st.pointerEvents, st.position, st.right, parseFloat(st.bottom)]).toEqual(["none", "absolute", "8px", 120 + CORNER_CLEAR]);
  });
  it("is drawn by the map foot only on the Conditions tab, while Change is on, under Flow", () => {
    expect([["conditions", "change", "discharge"], ["conditions", 0, "discharge"], ["conditions", 3, "discharge"], ["conditions", "change", "level"],
            ["conditions", "change", "temperature"], ["map", "change", "discharge"]]
      .map(([t, h, q]) => changeKeyOn(t as string, h as Horizon, q as string))).toEqual([true, false, false, false, false, false]);
  });
});
