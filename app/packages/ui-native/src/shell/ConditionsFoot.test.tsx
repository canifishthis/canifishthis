/**
 * (T2198) THE CONDITIONS MAP'S CARD: the days, the colours from low to high and what the drops say, how many rivers change a lot, and whose forecast
 * it is. What is not known is not said: no word of clarity without its file, and no line where no change is known.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useLayoutEffect } from "react";
import { Dimensions } from "react-native";
import { bcToday, dayChip, forecastRowVM, LEVEL_RING_KEY, type GroupForecastDay } from "@app/core";
import { gaugeOnlyColours } from "@app/map/colours";
import { LayoutWidthContext } from "@app/ui";
import { hitArea } from "../regs/hit";
import { LIGHT } from "../theme";
import { ConditionsFoot } from "./ConditionsFoot";
import { KeyRoomContext } from "./mapRoom";
import { useMapRoom } from "./useMapRoom";
import { SidePanelContext } from "../sidePanel";

const phone = (width: number) => vi.spyOn(Dimensions, "get").mockReturnValue({ width, height: 800, scale: 1, fontScale: 1 });
beforeEach(() => { phone(390); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const days: GroupForecastDay[] = Array.from({ length: 8 }, (_, d) => ({ day: d, percentile: 0.8, cover: 1, unweighed: false, move: null }));
const LINE = { dir: "up", text: "3 rivers rise a lot, most Fri", short: "3 rivers rise a lot", up: new Set([2]), down: new Set([5]) };
const col = (o: { line?: typeof LINE | null; room?: typeof LINE | null; only?: boolean; setOnly?: (on: boolean) => void; clarity?: unknown; day?: number; pick?: (d: unknown) => void; from?: string | null; layers?: object; row?: unknown; choice?: unknown; basin?: unknown } = {}) => ({
  dayAhead: o.day ?? 0, pickDay: o.pick ?? (() => {}), mm: { onConditions: true }, regsLayer: "standard",
  over: { line: o.line ?? null, room: o.room ?? o.line ?? null, only: o.only ?? false, setOnly: o.setOnly ?? (() => {}), clarity: o.clarity ?? "none" },
  viewBasin: o.basin, forecastFrom: o.choice ? o.choice : o.from === undefined ? null : { use: o.from, models: ["RIFFLE", "CLEVER"], pick: () => {}, place: { basin: "C" }, source: {}, feed: { choices: () => new Promise(() => {}), index: () => new Promise(() => {}) } },
  forecastRow: o.row === undefined ? { state: "ready", basin: { id: "C", name: "Cowichan" }, vm: forecastRowVM("Cowichan", days, 0, "discharge", bcToday()) } : o.row,
  layers: { water: { drawn: "regulations" }, effective: { groups: {}, layers: { gauges: true, ...o.layers } } },
}) as never;
const draw = (c = col(), window = 390) => render(<LayoutWidthContext.Provider value={window}><ConditionsFoot col={c} palette={LIGHT} theme="light" /></LayoutWidthContext.Provider>);
const text = (id: string) => screen.getByTestId(id).textContent;

// MUTATION PIN (T2215): the text's size was asked only on a phone's width, so a tablet turned past 1280 drew "The map key hit a problem" for the card
it("the card stays when the window passes the desktop's width, and back", () => {
  const at = (window: number) => <LayoutWidthContext.Provider value={window}><ConditionsFoot col={col({ line: LINE })} palette={LIGHT} theme="light" /></LayoutWidthContext.Provider>;
  const { rerender } = render(at(800));
  for (const window of [1340, 800, 390, 1280]) {
    phone(window); rerender(at(window));
    expect([window, screen.getAllByTestId(/^conditions-day-/).length, text("conditions-big")]).toEqual([window, 8, LINE.text]);
  }
});

describe("the days", () => {
  it("eight of them, the one shown checked, a press is the one pick", () => {
    const pick = vi.fn();
    draw(col({ day: 3, pick }));
    const cells = [0, 1, 2, 3, 4, 5, 6, 7].map((d) => screen.getByTestId(`conditions-day-${d}`));
    expect(cells.map((c, d) => [c.textContent, c.getAttribute("aria-checked")])).toEqual(cells.map((_, d) => [dayChip(bcToday(), d), String(d === 3)]));
    expect(screen.getByTestId("conditions-days").getAttribute("role")).toBe("radiogroup");
    fireEvent.click(cells[5]!); fireEvent.click(cells[0]!);
    expect(pick.mock.calls).toEqual([[5], [0]]);
    expect(cells.every((c) => (c.getAttribute("aria-label") ?? "").length > 2)).toBe(true);
  });
  // (T2212) the website at 200%: eight in one row had the words over each other
  it("two rows of four on a window too narrow for one row of eight, still one group of eight", () => {
    const rows = () => { const day = getComputedStyle(screen.getByTestId("conditions-day-4")); return [getComputedStyle(screen.getByTestId("conditions-days")).flexWrap, day.flexBasis, day.borderLeftWidth]; };
    phone(195); draw(col(), 195);
    expect([rows(), screen.getAllByTestId(/^conditions-day-/).length]).toEqual([["wrap", "25%", "0px"], 8]);
    cleanup(); phone(320); draw(col(), 320);
    expect(rows()).toEqual(["nowrap", "auto", "1px"]);
  });
  it("a day on which many rivers rise or drop a lot wears an arrow", () => {
    draw(col({ line: LINE }));
    expect([0, 2, 5].map((d) => screen.getByTestId(`conditions-day-${d}`).querySelectorAll("svg").length)).toEqual([0, 1, 1]);
    // and says so to a reader who can't see it
    expect([0, 2, 5].map((d) => /many rivers (rise|drop) a lot$/.exec(screen.getByTestId(`conditions-day-${d}`).getAttribute("aria-label")!)?.[1] ?? null)).toEqual([null, "rise", "drop"]);
  });
  it("(T2207) a day whose forecast is unsure wears a ?, and one line says what it means; with none there is no line", () => {
    const row = (cover: (d: number) => number) => ({ state: "ready", basin: { id: "C", name: "Cowichan" }, vm: forecastRowVM("Cowichan", days.map((x) => ({ ...x, cover: cover(x.day) })), 0, "discharge", bcToday()) });
    draw(col({ line: LINE, row: row((d) => (d === 2 || d === 3 ? 0.2 : 1)) }));
    const cell = (d: number) => screen.getByTestId(`conditions-day-${d}`);
    expect([0, 1, 2, 3, 4].map((d) => cell(d).textContent!.endsWith("?"))).toEqual([false, false, true, true, false]);
    expect([cell(2).querySelectorAll("svg").length, /forecast unsure, many rivers rise a lot$/.test(cell(2).getAttribute("aria-label")!)]).toEqual([1, true]);   // beside the arrow, and spoken
    expect(text("conditions-unsure")).toBe("?Forecast unsure");
    cleanup();
    draw(col({ row: row(() => 1) }));
    expect(screen.queryByTestId("conditions-unsure")).toBeNull();
  });
  it("no gauge data and a failed read are said, never as days", () => {
    const again = vi.fn(), ask = vi.fn();
    draw(col({ row: { state: "ready", basin: { id: "C", name: "Cowichan" }, vm: forecastRowVM("Cowichan", null, 0, "discharge", bcToday()), again: ask } }));
    expect([text("conditions-offline"), screen.queryByTestId("conditions-days")]).toEqual(["⚠Could not load the river readingsTry again", null]);
    fireEvent.click(screen.getByText("Try again"));   // (T2211)
    expect(ask).toHaveBeenCalledTimes(1);
    cleanup();
    draw(col({ row: { state: "failed", error: new Error("x"), again } }));
    fireEvent.click(screen.getByText("Try again"));
    expect([again.mock.calls.length, screen.queryByTestId("conditions-days")]).toEqual([1, null]);
  });
  it("(T2211) readings that hang are said after five seconds, with Try again; until they are in the grey is not called No estimate", () => {
    vi.useFakeTimers();
    try {
      const again = vi.fn();
      draw(col({ row: { state: "loading", stuck: () => again } }));
      expect([screen.queryByTestId("still-loading"), text("map-key-row")]).toEqual([null, "LowNormalHighKey"]);
      act(() => { vi.advanceTimersByTime(5_000); });
      expect([text("still-loading"), !!screen.getByTestId("conditions-days")]).toEqual(["Still loadingTry again", true]);
      fireEvent.click(screen.getByTestId("still-loading-again"));
      expect(again).toHaveBeenCalledTimes(1);
      fireEvent.click(screen.getByTestId("map-key-chip"));
      expect(text("map-key-card")).not.toContain("No estimate");
    } finally { vi.useRealTimers(); }
  });
  it("a map whose data is no proven pair has no colour, so no card", () => {
    draw(col({ row: null }));
    expect(screen.queryByTestId("conditions-card")).toBeNull();
  });
});

describe("the key", () => {
  it("with no clarity file there is no word of clarity; a day ahead says what grey means there", () => {
    draw();
    expect(text("map-key-row")).toBe("LowNormalHighNo estimateKey");
    cleanup();
    draw(col({ day: 2 }));
    expect(text("map-key-row")).toBe("LowNormalHighNo forecastKey");
  });
  it("with it, the three drops and the dash; past its last day, when it ends", () => {
    draw(col({ clarity: "shown" }));
    expect(text("map-key-row")).toBe("LowNormalHighKey");
    expect(text("conditions-clarity")).toBe("ClearStainedDirtyNot known");
    cleanup();
    draw(col({ clarity: { ends: "Mon" }, day: 6 }));
    expect(text("map-key-row")).toBe("LowNormalHighNo forecastKey");
    expect([screen.queryByTestId("conditions-clarity"), text("conditions-card")!.includes("Clarity forecast ends Mon")]).toEqual([null, true]);
    expect(screen.getByTestId("map-key-chip").getAttribute("aria-label")).toBe("Map key. Clarity forecast ends Mon");
  });
  it("opens the whole key over its button, and shuts it", () => {
    draw(col({ clarity: "shown" }));
    const key = screen.getByTestId("map-key-chip");
    expect([key.getAttribute("aria-expanded"), key.getAttribute("aria-label")]).toEqual(["false", "Map key"]);
    fireEvent.click(key);
    const open = screen.getByTestId("map-key-card");
    for (const said of ["Flow, compared with past years on this date", "A big change is coming. The colour is the flow it will reach.", "Gauge on this river", "No gauge, estimated from other rivers", "How clear the water is: not known"])
      expect(open.textContent).toContain(said);
    expect(key.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(key);
    expect(screen.queryByTestId("map-key-card")).toBeNull();
  });
  it("(T2211) names water that is not fishable and the gauge's dot, and its pale grey has an edge", () => {
    draw();
    fireEvent.click(screen.getByTestId("map-key-chip"));
    const entries = screen.getAllByTestId("legend-entry"), at = (w: string) => entries.find((e) => e.textContent === w)!;
    expect([!!at("Gauge"), !!at("Not fishable"), at("No estimate").querySelector("[data-testid=legend-outline]")?.getAttribute("stroke")]).toEqual([true, true, LIGHT.ink]);
    cleanup();
    draw(col({ layers: { gauges: false } }));
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect(screen.getAllByTestId("legend-entry").map((e) => e.textContent)).not.toContain("Gauge");
  });
  it("(T636) the gauges' ring only while the dots are drawn, in their colour; the warm colours only while the temperatures are on", () => {
    draw();
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect(text("map-key-card")).toContain(LEVEL_RING_KEY);
    expect(text("map-key-card")).not.toContain("°C");
    const ring = gaugeOnlyColours("light").ring, want = `rgb(${[1, 3, 5].map((i) => parseInt(ring.slice(i, i + 2), 16)).join(", ")})`;
    expect([...screen.getByTestId("map-key-card").querySelectorAll<HTMLElement>("*")].some((e) => getComputedStyle(e).borderTopColor === want && getComputedStyle(e).borderTopWidth === "2.5px")).toBe(true);
    cleanup();
    draw(col({ layers: { gauges: false, temperature: true } }));
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect(text("map-key-card")).not.toContain(LEVEL_RING_KEY);
    expect(text("map-key-card")).toMatch(/18.*°C/);
    cleanup();
    draw(col({ day: 2, layers: { gauges: false, temperature: true } }));   // none is drawn on a day ahead
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect(text("map-key-card")).not.toContain("°C");
  });
});

describe("the last line", () => {
  // MUTATION PIN (T2211): on a day without the line the card was a row lower, and the day buttons moved under the finger
  it("(T2211) its room stays on a day without it, unseen and unsaid; so does the drops' while only some rivers are in colour", () => {
    draw(col({ room: LINE, clarity: "held" }));
    const room = screen.getByTestId("conditions-big-room");
    expect([room.textContent, room.getAttribute("aria-hidden"), room.style.opacity, screen.queryByTestId("conditions-big")]).toEqual([LINE.text, "true", "0", null]);
    const drops = screen.getByText("Stained").parentElement!.parentElement!;
    expect([drops.getAttribute("aria-hidden"), drops.style.opacity, screen.queryByTestId("conditions-clarity")]).toEqual(["true", "0", null]);
    cleanup();
    draw(col({ room: LINE, line: LINE }));
    expect([!!screen.getByTestId("conditions-big-room"), !!screen.getByTestId("conditions-big")]).toEqual([true, true]);
    cleanup();
    draw(col({ clarity: { ends: "Sat" } }));          // past the clarity's last day its line stands in the drops' room
    expect(screen.getByText("Stained").parentElement!.parentElement!.style.opacity).toBe("0");
  });
  it("(T2211) while only those rivers are in colour the grey is the other rivers, on the bar and in the key", () => {
    draw(col({ room: LINE, line: LINE, only: true }));
    expect(text("map-key-row")).toBe("LowNormalHighOther riversKey");
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect([text("map-key-card")!.includes("Other rivers"), text("map-key-card")!.includes("No estimate")]).toEqual([true, false]);
  });
  it("is not there when no change is known and no forecast can be picked", () => {
    draw();
    expect([screen.queryByTestId("conditions-big"), screen.queryByTestId("conditions-from")]).toEqual([null, null]);
  });
  it("says how many rivers change a lot; a press leaves only those, the next one all", () => {
    const setOnly = vi.fn();
    draw(col({ line: LINE, setOnly }));
    const big = screen.getByTestId("conditions-big");
    expect([big.textContent, big.getAttribute("aria-pressed")]).toEqual([LINE.text, "false"]);
    fireEvent.click(big);
    cleanup();
    draw(col({ line: LINE, only: true, setOnly }));
    expect(screen.getByTestId("conditions-big").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByTestId("conditions-big"));
    expect(setOnly.mock.calls).toEqual([[true], [false]]);
  });
  it("names the forecast, and its list and the key are never open together", () => {
    draw(col({ from: null }));
    const from = screen.getByTestId("conditions-from"), key = screen.getByTestId("map-key-chip"), open = () => [from, key].map((e) => e.getAttribute("aria-expanded"));
    expect([from.textContent, from.getAttribute("aria-label")]).toEqual(["ForecastB.C. blend", "Forecast from B.C. blend"]);
    fireEvent.click(key); expect(open()).toEqual(["false", "true"]);
    fireEvent.click(from); expect(open()).toEqual(["true", "false"]);
    fireEvent.click(key); expect(open()).toEqual(["false", "true"]);
  });
  // MUTATION PIN (T2213, map-9): zoomed out to all of B.C. the list compared the forecasts of one small area and named none
  it("its list names the one area its days are of", async () => {
    const choice = { use: null, models: ["CLEVER"], pick: () => {}, place: { basin: "C" }, feed: { choices: async () => null, index: async () => null }, source: { standingClasses: async () => ({ basins: new Map() }) } };
    draw(col({ choice, basin: { id: "C", name: "Cowichan" } }));
    fireEvent.click(screen.getByTestId("conditions-from"));
    expect((await screen.findByTestId("forecast-from-where")).textContent).toBe("Cowichan watershed");
    expect(screen.getByTestId("forecast-from-list").getAttribute("aria-label")).toBe("Forecast from, Cowichan watershed");
  });
  it("on a small phone, or with large text, the words that only name a control go and the spoken names stay", () => {
    phone(320);
    draw(col({ line: LINE, from: null }), 320);
    expect([text("conditions-big"), text("conditions-from"), text("map-key-row")]).toEqual([LINE.short, "B.C. blend", "LowNormalHighKey"]);
    expect(screen.getByTestId("conditions-big").getAttribute("aria-label")).toBe(LINE.text);
  });
});

describe("the card", () => {
  it("(T904) 1280 px: 400 wide with its own border; 1279: as wide as the map", () => {
    const style = (w: number) => { cleanup(); draw(col(), w); const c = screen.getByTestId("conditions-card"); return [getComputedStyle(c.parentElement!).width, getComputedStyle(c).borderTopWidth]; };
    expect(style(1280)).toEqual(["400px", "1.5px"]);
    expect(style(1279)[0]).not.toBe("400px");
  });
  it("every control reaches a 44 x 44 press", () => {
    draw(col({ line: LINE, from: null }));
    for (const e of screen.getByTestId("conditions-card").querySelectorAll("[data-hitslop]")) {
      const area = hitArea(e.getAttribute("data-hitslop")!)!;
      expect([e.getAttribute("data-testid"), area.w >= 44, area.h >= 44]).toEqual([e.getAttribute("data-testid"), true, true]);
    }
  });
});

it("(T2004) beside the map what is opened takes the place of the days, over the key's row; over the map the days stay under it", () => {
  const seen = (side: boolean) => {
    render(<LayoutWidthContext.Provider value={390}><SidePanelContext.Provider value={side}><ConditionsFoot col={col()} palette={LIGHT} theme="light" /></SidePanelContext.Provider></LayoutWidthContext.Provider>);
    fireEvent.click(screen.getByTestId("map-key-chip"));
    const over = !!(screen.getByTestId("map-key-card").compareDocumentPosition(screen.getByTestId("map-key-row")) & Node.DOCUMENT_POSITION_FOLLOWING), days = screen.queryByTestId("conditions-days") !== null;
    cleanup();
    return [over, days];
  };
  expect([seen(true), seen(false)]).toEqual([[true, false], [true, true]]);
});

/**
 * THE CARD IN THE SHELL'S OWN ROOM, LAID OUT AS AN IPHONE DOES IT: every drawing that moves a height is laid out, and tells what it measured afterwards, one
 * drawing after the other, the opened part and the foot in one go. (Pressing Key closed the app there, 2027-01-02: "Maximum update depth exceeded".)
 */
describe("the open key and the map's room", () => {
  const SHUT = 226, WHOLE = 640;
  let room: ReturnType<typeof useMapRoom>, told: number[] = [], last = 0;
  const drawn = () => {
    const open = screen.queryByTestId("map-popup"), now = open ? Math.min(WHOLE, parseFloat(open.style.maxHeight)) + 1 : 0;
    if (now !== last) told.push(last = now);
  };
  const Roomed = () => {
    room = useMapRoom({ tabsRail: false, tab: "conditions", side: false, pageOpen: false, barBottom: 60 });
    useLayoutEffect(drawn);
    return <KeyRoomContext.Provider value={room.keyRoom}><ConditionsFoot col={col()} palette={LIGHT} theme="light" /></KeyRoomContext.Provider>;
  };
  /** what was told until nothing moved any more; 40 and more is for ever */
  const layOut = () => {
    const seen: number[] = [];
    drawn();   // a press draws the card alone, not the shell around it
    while (told.length && seen.length < 40) {
      const now = told.shift()!;
      seen.push(now);
      act(() => {
        const part = screen.queryByTestId("map-popup-room") as unknown as { __reactLayoutHandler: (e: object) => void } | null;
        if (now) part?.__reactLayoutHandler({ nativeEvent: { layout: { x: 0, y: 0, width: 360, height: now } } });
        room.onFoot({ width: 390, height: SHUT + now });
      });
    }
    return seen;
  };
  it("the key's height settles at once, never to and fro, and shut it leaves no room taken", () => {
    told = []; last = 0;
    render(<LayoutWidthContext.Provider value={390}><Roomed /></LayoutWidthContext.Provider>);
    act(() => { room.onArea({ width: 390, height: 700 }); room.onFoot({ width: 390, height: SHUT }); });
    for (let i = 0; i < 2; i++) {
      fireEvent.click(screen.getByTestId("map-key-chip"));
      const seen = layOut();
      expect([seen.length <= 3, seen.at(-1)! > 200, room.keyOpen], seen.join()).toEqual([true, true, true]);
      fireEvent.click(screen.getByTestId("map-key-chip"));
      expect([layOut(), room.keyOpen]).toEqual([[0], false]);
    }
  });
  it("what the card covers of the map is told apart from the key, so opening the key never changes which rivers it counts", () => {
    told = []; last = 0;
    render(<LayoutWidthContext.Provider value={390}><Roomed /></LayoutWidthContext.Provider>);
    act(() => { room.onArea({ width: 390, height: 700 }); room.onFoot({ width: 390, height: SHUT }); });
    act(() => (screen.getByTestId("conditions-card") as unknown as { __reactLayoutHandler: (e: object) => void }).__reactLayoutHandler({ nativeEvent: { layout: { x: 0, y: 0, width: 360, height: SHUT - 10 } } }));
    const cover = room.footCover;
    fireEvent.click(screen.getByTestId("map-key-chip"));
    layOut();
    expect([cover, room.footCover]).toEqual([SHUT, SHUT]);
  });
});
