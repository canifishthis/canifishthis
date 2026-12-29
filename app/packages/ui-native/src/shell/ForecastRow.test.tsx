/**
 * (T1189, owner 2026-11-28: "C: forecast row") THE CONDITIONS FOOT'S FORECAST ROW, drawn. Core's `forecastRowVM` words it (pinned in
 * core's forecastRow.test.ts); this pins what the SCREEN does with it: a sentence, one tile per day in its band's colour with its
 * flow's move from the day before as arrows (T1299: one a little, two a lot, a flat line the same; never the band), a pale dashed tile for a day few gauges forecast, an empty dashed tile (with its reason aloud) for a day none does, the key
 * in words, Level's "No forecast for level", Temp's bands, and every state shown (offline, loading, failed, in no group). A tap on a
 * tile is the one day pick, once.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dimensions, PixelRatio } from "react-native";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { forecastRowVM, TEMP_LEGEND, type GroupForecastDay } from "@app/core";
import { LayoutWidthContext, type ForecastRowState, type Horizon } from "@app/ui";
import { ConditionsFoot } from "./ConditionsFoot";
import { ForecastRow, keySlotHeight, TemperatureRow } from "./ForecastRow";
import { hitArea } from "../regs/hit";
import { SAY_AFTER_MS } from "../regs/NetWaiting";
import { DARK, LIGHT } from "../theme";

afterEach(() => { cleanup(); vi.useRealTimers(); });

const SAT = new Date(2026, 10, 28, 12);                       // Sat 28 Nov 2026: the days read Sun .. Sat
const VL = 0.05, LO = 0.15, NO = 0.5, HI = 0.8, VH = 0.95;
const BASIN = { id: "COW", name: "Cowichan" };
const day = (d: number, p: number | null, o: Partial<GroupForecastDay> = {}): GroupForecastDay =>
  ({ day: d, percentile: p, cover: p === null ? 0 : 1, unweighed: false, move: null, ...o });
const week = (ps: readonly (number | null)[], pale: readonly number[] = [], extra: Record<number, Partial<GroupForecastDay>> = {}) =>
  ps.map((p, d) => day(d, p, { ...(pale.includes(d) ? { cover: 0.3 } : {}), ...extra[d] }));
const ready = (days: GroupForecastDay[] | null, quantity: "discharge" | "level" = "discharge", on = 0 as const,
               name = "Cowichan"): ForecastRowState =>
  ({ state: "ready", basin: { ...BASIN, name }, vm: forecastRowVM(name, days, on, quantity, SAT) });

const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
const show = (state: ForecastRowState, onPick: (d: Horizon) => void = () => {}, palette = LIGHT, gaugeNote: { label: string; fill: string; ring: string } | null = null) =>
  render(<ForecastRow state={state} palette={palette} onPick={onPick} gaugeNote={gaugeNote} />);
/** one tile's drawn box: the bordered block under the day's name */
const box = (d: number) => screen.getByTestId(`forecast-row-day-${d}`).children[1] as HTMLElement;
/** (T1299, T1401) a tile's one mark: its move's arrows (`move-…`: one arrow a little, two a lot, a flat line the same), else none; the band is its colour and its label */
const mark = (d: number) => within(box(d)).queryByTestId(/^move-/)?.getAttribute("data-testid") ?? null;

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

  it("(T1299, T1401) every tile wears its BAND's flat colour; its arrows are its FLOW's move, never its band", () => {
    // day 1 falls by half into High, day 3 rises a little into Very high, day 7 holds: the arrows follow the flow, not the bands
    show(ready(week([VH, HI, HI, VH, HI, VH, HI, NO], [], { 1: { move: 0.5 }, 3: { move: 1.2 }, 4: { move: 0.85 }, 7: { move: 1.02 } })));
    expect([0, 1, 3, 7].map((d) => [mark(d), getComputedStyle(box(d)).backgroundColor]))
      .toEqual([[null, rgb(LIGHT.band["much-above"])], ["move-downLot", rgb(LIGHT.band.above)],
                ["move-up", rgb(LIGHT.band["much-above"])], ["move-same", rgb(LIGHT.band.normal)]]);
    expect([2, 4, 5].map(mark)).toEqual([null, "move-down", null]);     // no move known: no arrow
    // "a lot" is two arrows, "a little" one, "the same" a flat line (T1401: arrows, never chevrons)
    expect([1, 3, 7].map((d) => within(box(d)).queryAllByTestId(/^icon-/).map((e) => e.getAttribute("data-testid"))))
      .toEqual([["icon-moveDown", "icon-moveDown"], ["icon-moveUp"], ["icon-moveSame"]]);
    expect(screen.getByTestId("forecast-row-day-4").getAttribute("aria-label")).toBe("Wed: high, flow down a little from the day before");
    expect(screen.getByTestId("forecast-row-day-5").getAttribute("aria-label")).toBe("Thu: very high");
  });

  it("(T1401) the arrows' key and the band key are not under the tiles: they live in the one Key card", () => {
    show(ready(week([HI, HI, VH], [], { 1: { move: 1.6 } })));
    expect([screen.queryByTestId("forecast-move-key"), screen.queryByTestId("forecast-move-slot"), screen.queryByTestId("forecast-key")]).toEqual([null, null, null]);
  });

  it("(T1401, \"A: 5 flat colours\") percentiles 10, 25, 75 and 90 cut the bands: a tile is its band's colour, never a mix of two", () => {
    for (const [p, band] of [[0.09, "much-below"], [0.1, "below"], [0.24, "below"], [0.25, "normal"], [0.3, "normal"], [0.74, "normal"],
                             [0.75, "above"], [0.89, "above"], [0.9, "much-above"]] as const) {
      show(ready(week([p, p, p, p, p, p, p, p])));
      expect([p, getComputedStyle(box(1)).backgroundColor]).toEqual([p, rgb(LIGHT.band[band])]);
      cleanup();
    }
    show(ready(week([0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3])));
    expect(screen.getByTestId("forecast-row-day-1").getAttribute("aria-label")).toBe("Sun: normal");
  });

  it("a steady week reads as one plain sentence", () => {
    show(ready(week([VH, VH, VH, VH, HI, HI, HI, HI])));
    expect(screen.getByTestId("forecast-row-sentence").textContent).toBe("Cowichan: very high now, high from Wed");
  });

  it("no band key under the tiles (T1401: it is the Key card's); no pale line when no day is pale", () => {
    show(ready(WEEK));
    expect(screen.queryByTestId("forecast-key")).toBeNull();
    expect(screen.queryByTestId("forecast-pale-key")).toBeNull();
  });

  it("(T1299) no band draws an arrow, in the dark theme too: with no move each tile is its band's colour and nothing else", () => {
    for (const palette of [LIGHT, DARK]) {
      show(ready(week([VL, LO, NO, HI, VH, VL, LO, NO])), () => {}, palette);
      expect([0, 1, 2, 3, 4].map(mark)).toEqual([null, null, null, null, null]);
      cleanup();
    }
  });
});

describe("pale days: few of the water's gauges forecast them", () => {
  it("a pale tile is its band's colour washed toward the card, with a dashed edge; the sentence does not read it and says so", () => {
    show(ready(week([HI, HI, LO, LO, NO, NO, NO, NO], [2, 3, 4, 5, 6, 7])));
    expect(screen.getByTestId("forecast-row-sentence").textContent).toBe("Cowichan: high until the end of Sun, forecast unsure");
    const sure = getComputedStyle(box(1)), pale = getComputedStyle(box(2));
    expect([sure.borderStyle, pale.borderStyle]).toEqual(["solid", "dashed"]);
    expect(pale.backgroundColor).not.toBe(sure.backgroundColor);
    expect(pale.backgroundColor).not.toBe(rgb(LIGHT.band.below));          // washed, not the band's own colour
    expect(screen.getByTestId("forecast-row-day-2").getAttribute("aria-label")).toBe("Mon: low, forecast unsure");
    expect(screen.getByTestId("forecast-pale-key").textContent).toBe("Pale days mean the forecast is unsure");
  });

  it("a water whose every forecast day is pale reads 'forecast unsure' in the sentence (Harrison's shape)", () => {
    show(ready(week([HI, LO, NO, LO, NO, LO, NO, LO], [1, 2, 3, 4, 5, 6, 7]), "discharge", 0, "Harrison River"));
    expect(screen.getByTestId("forecast-row-sentence").textContent).toBe("Harrison River: high now, forecast unsure");
  });
});

describe("a day no gauge forecasts is an empty dashed tile, and its reason is the tile's spoken name", () => {
  it("the two reasons are two distinct labels (none, only short-record gauges)", () => {
    show(ready(week([HI, HI, null, null, null, HI, HI, HI], [], { 4: { unweighed: true } })));
    expect([2, 3, 4].map((d) => screen.getByTestId(`forecast-row-day-${d}`).getAttribute("aria-label"))).toEqual([
      "Mon: no gauge forecasts this day", "Tue: no gauge forecasts this day", "Wed: only gauges with too few years of data forecast this day"]);
    expect([2, 3, 4].map((d) => [mark(d), getComputedStyle(box(d)).borderStyle, box(d).textContent])).toEqual([[null, "dashed", "–"], [null, "dashed", "–"], [null, "dashed", "–"]]);
  });

  it("no gauge reads now: the Now tile is empty and says why, and the sentence says the days (T1863)", () => {
    show(ready(week([null, HI, HI, HI, HI, HI, HI, HI])));
    expect(screen.getByTestId("forecast-row-sentence").textContent).toBe("Cowichan: high from Sun");
    expect([mark(0), screen.getByTestId("forecast-row-day-0").getAttribute("aria-label")]).toEqual([null, "Now: no reading now, showing"]);
  });
});

describe("(T1933) a watershed with no flow forecast keeps the map's days", () => {
  // MUTATION: `inPlace = vm.note` -> only Now has a tile, and no day of the map can be picked
  it("each day is an empty tile that can be tapped, and the note stands under them", () => {
    const picked: unknown[] = [];
    show(ready(week([null, null, null, null, null, null, null, null], [], {}), "discharge", 0, "Tahsis"), (d) => picked.push(d));
    expect(screen.getByTestId("forecast-row-sentence").textContent).toBe("Tahsis: no reading now");
    expect([1, 2, 3, 4, 5, 6, 7].map((d) => box(d).textContent)).toEqual(Array(7).fill("–"));
    fireEvent.click(screen.getByTestId("forecast-row-day-3"));
    expect(picked).toEqual([3]);
    expect(screen.queryByTestId("forecast-row-note-cell")).toBeNull();
    expect(screen.getByTestId("forecast-pale-slot").textContent).toBe("Tap a dayNo forecast for flow");
  });
});

describe("(T1499) the Now box and the note's box are one box line", () => {
  // jsdom has no layout engine, so this pins what makes the layout one line: the same frame and name slot above the box, the box growing to
  // the cell, and the row stretching both cells (a per-state offset would show here as a different number)
  it("the note's cell wears the Now tile's frame and name slot, and both boxes grow to their cell", () => {
    show(ready(week([HI, null, null, null, null, null, null, null]), "level"));
    const now = screen.getByTestId("forecast-row-day-0");
    const cell = screen.getByTestId("forecast-row-note-cell");
    const [nowBox, noteBox] = [now.children[1] as HTMLElement, cell.children[1] as HTMLElement];
    const px = (el: HTMLElement, k: "borderTopWidth") => parseFloat(getComputedStyle(el)[k]);
    expect(px(cell, "borderTopWidth")).toBe(px(now, "borderTopWidth"));
    // the slot is the tile's own name line (same style, so it scales with the text) and the same 2 px gap
    const [nowName, slot] = [now.children[0] as HTMLElement, cell.children[0] as HTMLElement];
    expect([getComputedStyle(slot).fontSize, getComputedStyle(slot).lineHeight]).toEqual([getComputedStyle(nowName).fontSize, getComputedStyle(nowName).lineHeight]);
    expect(getComputedStyle(cell).rowGap || getComputedStyle(cell).gap).toBe(getComputedStyle(now).rowGap || getComputedStyle(now).gap);
    expect([getComputedStyle(nowBox).flexGrow, getComputedStyle(noteBox).flexGrow]).toEqual(["1", "1"]);
    expect([getComputedStyle(nowBox).minHeight, getComputedStyle(noteBox).minHeight]).toEqual(["34px", "34px"]);
    expect(getComputedStyle(screen.getByTestId("forecast-row-days").children[0] as HTMLElement).alignItems).toBe("stretch");
  });
});

describe("Level and Temperature", () => {
  it("Level has no forecast: Now keeps its tile and the row says 'No forecast for level' in place of the other days", () => {
    show(ready(week([HI, null, null, null, null, null, null, null]), "level"));
    expect(screen.getByTestId("forecast-row-note").textContent).toBe("No forecast for level");
    expect(screen.getByTestId("forecast-row-sentence").textContent).toBe("Cowichan: high now, no forecast");
    expect([0, 1, 2].map((d) => screen.queryByTestId(`forecast-row-day-${d}`) !== null)).toEqual([true, false, false]);
  });

  it("Temperature shows its title, 'No forecast for temperature' and its three bands in the publisher's words", () => {
    render(<TemperatureRow palette={LIGHT} />);
    expect(screen.getByTestId("temperature-row").textContent).toContain("Water temperature now");
    expect(screen.getByTestId("temperature-row-note").textContent).toBe("No forecast for temperature");
    for (const b of TEMP_LEGEND.metric) expect(screen.getByText(b.label)).toBeTruthy();
    expect(screen.queryByTestId("forecast-row-day-0")).toBeNull();
  });
  it("(T2123, owner 2026-12-28) while the Key is open its card says the three colours, so the bar does not say them again", () => {
    render(<TemperatureRow palette={LIGHT} keyOpen />);
    expect(screen.getByTestId("temperature-row").textContent).toBe("Water temperature nowNo forecast for temperature");
  });
});

describe("every state is a shown state", () => {
  it("the gauge feed is not here (offline): said apart from 'no reading now', no tiles", () => {
    show(ready(null));
    expect(screen.getByTestId("forecast-row-sentence").textContent).toBe("Cowichan: no live gauge data");
    expect(screen.queryByTestId("forecast-row-day-0")).toBeNull();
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
    const cells = [0, 1, 2, 3, 4, 5, 6, 7].map((d) => screen.getByTestId(`forecast-row-day-${d}`));
    for (const [i, t] of cells.entries()) {
      const area = hitArea(t.getAttribute("data-hitslop")!)!;
      expect([i, area.w >= 44, area.h >= 44, (t.getAttribute("aria-label") ?? "").length > 0]).toEqual([i, true, true, true]);
      // every cell is as wide as its word (basis auto, never cut) and shares the room left equally (grow 1)
      const st = getComputedStyle(t);
      expect([i, st.flexGrow, st.flexBasis]).toEqual([i, "1", "auto"]);
    }
    const group = screen.getByTestId("forecast-row-days");
    // the row scrolls only when large text needs more than it has (pinned in tools/forecast-row-layout.test.ts at normal text: it does not)
    expect([group.children[0]!.children.length, getComputedStyle(group).overflowX]).toEqual([8, "auto"]);
    // the sentence is read once: the header says it, the group carries no second label
    expect(group.getAttribute("aria-label")).toBeNull();
    // (T1401) the day names are 12 px: nothing under 12 px for words (owner 2026-11-30)
    expect(getComputedStyle(screen.getByTestId("forecast-row-day-1").children[0] as HTMLElement).fontSize).toBe("12px");
  });
});

describe("the row keeps one size while the map moves (T1283)", () => {
  // a 390 px phone (the row is 362 wide): wide enough for the hint and the pale line on one line at normal text
  beforeEach(() => { vi.spyOn(Dimensions, "get").mockReturnValue({ width: 390, height: 800, scale: 1, fontScale: 1 }); });
  afterEach(() => { vi.restoreAllMocks(); });

  /** the sentence's reserved height and the pale line's slot: pinned as styles (jsdom has no layout) */
  const room = () => [getComputedStyle(screen.getByTestId("forecast-row-sentence")).minHeight,
                      getComputedStyle(screen.getByTestId("forecast-pale-slot")).minHeight];

  it("the sentence reserves two lines (2 x 19 px) and the key line keeps its one-line 20 px slot (T1408: the white space under Tap a day), with a pale day and without", () => {
    show(ready(week([HI, HI, HI, HI, HI, HI, HI, HI])));
    expect(room()).toEqual(["38px", "20px"]);
    expect(screen.queryByTestId("forecast-pale-key")).toBeNull();
    cleanup();
    show(ready(week([HI, HI, LO, LO, NO, NO, NO, NO], [2, 3, 4, 5, 6, 7])));
    expect(room()).toEqual(["38px", "20px"]);
    expect(screen.getByTestId("forecast-pale-key").textContent).toBe("Pale days mean the forecast is unsure");
  });

  it("the key line's slot: one line where the hint and the pale line fit (291 px at 1x + 4), two on a narrower row, a larger text size or with the ring note", () => {
    expect([[1, 332], [1, 292], [1, 295], [1, 294], [1.15, 332], [1.15, 362], [1.3, 362], [1.3, 600]].map(([f, w]) => keySlotHeight(f!, w!)))
      .toEqual([20, 40, 20, 40, 42, 21, 48, 24]);
    expect([keySlotHeight(1, 600, true), keySlotHeight(1.3, 600, true)]).toEqual([40, 48]);
  });

  it("the ring note in the slot (hint + pale line + ring line do not fit one line) reserves two lines at 1x on any row, with and without a pale day", () => {
    const note = { label: "Ring: gauge reports level", fill: LIGHT.faint, ring: LIGHT.ink };
    show(ready(week([HI, HI, HI, HI, HI, HI, HI, HI])), () => {}, LIGHT, note);
    expect([getComputedStyle(screen.getByTestId("forecast-pale-slot")).minHeight, screen.getByTestId("gauge-only-key").textContent]).toEqual(["40px", note.label]);
    cleanup();
    show(ready(week([HI, HI, LO, LO, NO, NO, NO, NO], [2, 3, 4, 5, 6, 7])), () => {}, LIGHT, note);
    expect(getComputedStyle(screen.getByTestId("forecast-pale-slot")).minHeight).toBe("40px");
  });

  it("the slot follows the OS text size through textScale (PixelRatio.getFontScale), on web and native alike", () => {
    const spy = vi.spyOn(PixelRatio, "getFontScale");
    try {
      // the window is 390 wide (above): the row is 362, so at 1x one line, at 1.3x (378 + 4 > 362) two lines of 24 px
      const at = (f: number) => { spy.mockReturnValue(f); show(ready(week([HI, HI, HI, HI, HI, HI, HI, HI]))); const h = getComputedStyle(screen.getByTestId("forecast-pale-slot")).minHeight; cleanup(); return h; };
      expect([at(1), at(1.15), at(1.3)]).toEqual(["20px", "21px", "48px"]);
    } finally { spy.mockRestore(); }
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

describe("Change is the picker's fourth segment, not the row's last cell (T1401, T1284)", () => {
  const WEEK = week([HI, HI, HI, HI, HI, HI, HI, HI]);
  it("(T2103) under Change there is one sentence and its line, and no row of days in Flow's colours", () => {
    show(ready(WEEK, "discharge", "change" as never));
    expect(screen.queryByTestId("forecast-row-change")).toBeNull();
    expect(screen.queryAllByTestId(/^forecast-row-day/)).toEqual([]);
    expect(screen.getByTestId("forecast-row").textContent).toMatch(/: no forecastIn the next 10 days\. To see each day, tap Flow\.$/);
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
