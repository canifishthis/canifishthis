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
import { KeyRoomContext } from "./FootLine";
import { useMapRoom } from "./useMapRoom";
import { SidePanelContext } from "../sidePanel";

const phone = (width: number) => vi.spyOn(Dimensions, "get").mockReturnValue({ width, height: 800, scale: 1, fontScale: 1 });
beforeEach(() => { phone(390); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const days: GroupForecastDay[] = Array.from({ length: 8 }, (_, d) => ({ day: d, percentile: 0.8, cover: 1, unweighed: false, move: null }));
const LINE = { dir: "up", text: "3 rivers rise a lot, most Fri", short: "3 rivers rise a lot", up: new Set([2]), down: new Set([5]) };
const col = (o: { line?: typeof LINE | null; only?: boolean; setOnly?: (on: boolean) => void; clarity?: unknown; day?: number; pick?: (d: unknown) => void; from?: string | null; layers?: object; row?: unknown } = {}) => ({
  dayAhead: o.day ?? 0, pickDay: o.pick ?? (() => {}), mm: { onConditions: true }, regsLayer: "standard",
  over: { line: o.line ?? null, only: o.only ?? false, setOnly: o.setOnly ?? (() => {}), clarity: o.clarity ?? "none" },
  forecastFrom: o.from === undefined ? null : { use: o.from, models: ["RIFFLE", "CLEVER"], pick: () => {}, place: { basin: "C" }, source: {}, feed: { choices: () => new Promise(() => {}), index: () => new Promise(() => {}) } },
  forecastRow: o.row === undefined ? { state: "ready", basin: { id: "C", name: "Cowichan" }, vm: forecastRowVM("Cowichan", days, 0, "discharge", bcToday()) } : o.row,
  layers: { water: { drawn: "regulations" }, effective: { groups: {}, layers: { gauges: true, ...o.layers } } },
}) as never;
const draw = (c = col(), window = 390) => render(<LayoutWidthContext.Provider value={window}><ConditionsFoot col={c} palette={LIGHT} theme="light" /></LayoutWidthContext.Provider>);
const text = (id: string) => screen.getByTestId(id).textContent;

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
  it("a day on which many rivers rise or drop a lot wears an arrow", () => {
    draw(col({ line: LINE }));
    expect([0, 2, 5].map((d) => screen.getByTestId(`conditions-day-${d}`).querySelectorAll("svg").length)).toEqual([0, 1, 1]);
    // and says so to a reader who can't see it
    expect([0, 2, 5].map((d) => /many rivers (rise|drop) a lot$/.exec(screen.getByTestId(`conditions-day-${d}`).getAttribute("aria-label")!)?.[1] ?? null)).toEqual([null, "rise", "drop"]);
  });
  it("no gauge data and a failed read are said, never as days", () => {
    draw(col({ row: { state: "ready", basin: { id: "C", name: "Cowichan" }, vm: forecastRowVM("Cowichan", null, 0, "discharge", bcToday()) } }));
    expect([text("conditions-offline"), screen.queryByTestId("conditions-days")]).toEqual(["Cowichan: no live gauge data", null]);
    cleanup();
    const again = vi.fn();
    draw(col({ row: { state: "failed", error: new Error("x"), again } }));
    fireEvent.click(screen.getByText("Try again"));
    expect([again.mock.calls.length, screen.queryByTestId("conditions-days")]).toEqual([1, null]);
  });
  it("a map whose data is no proven pair has no colour, so no card", () => {
    draw(col({ row: null }));
    expect(screen.queryByTestId("conditions-card")).toBeNull();
  });
});

describe("the key", () => {
  it("with no clarity file there is no word of clarity; a day ahead says what grey means there", () => {
    draw();
    expect(text("conditions-key")).toBe("LowNormalHighNo estimateKey");
    cleanup();
    draw(col({ day: 2 }));
    expect(text("conditions-key")).toBe("LowNormalHighNo forecastKey");
  });
  it("with it, the three drops and the dash; past its last day, when it ends", () => {
    draw(col({ clarity: "shown" }));
    expect(text("conditions-key")).toBe("LowNormalHighClearStainedDirtyNot knownKey");
    cleanup();
    draw(col({ clarity: { ends: "Mon" }, day: 6 }));
    expect(text("conditions-key")).toBe("LowNormalHighNo forecastClarity forecast ends MonKey");
    expect(screen.getByTestId("conditions-key").getAttribute("aria-label")).toBe("Map key. Clarity forecast ends Mon");
  });
  it("opens the whole key in the card, and shuts it", () => {
    draw(col({ clarity: "shown" }));
    const key = screen.getByTestId("conditions-key");
    expect([key.getAttribute("aria-expanded"), key.getAttribute("aria-label")]).toEqual(["false", "Map key"]);
    fireEvent.click(key);
    const open = screen.getByTestId("conditions-opened");
    for (const said of ["Flow, compared with past years on this date", "A big change is coming. The colour is the flow it will reach.", "Gauge on this river", "No gauge, estimated from other rivers", "How clear the water is: not known"])
      expect(open.textContent).toContain(said);
    expect([key.getAttribute("aria-expanded"), screen.getByTestId("conditions-card").contains(open)]).toEqual(["true", true]);
    fireEvent.click(key);
    expect(screen.queryByTestId("conditions-opened")).toBeNull();
  });
  it("(T636) the gauges' ring only while the dots are drawn, in their colour; the warm colours only while the temperatures are on", () => {
    draw();
    fireEvent.click(screen.getByTestId("conditions-key"));
    expect(text("conditions-opened")).toContain(LEVEL_RING_KEY);
    expect(text("conditions-opened")).not.toContain("°C");
    const ring = gaugeOnlyColours("light").ring, want = `rgb(${[1, 3, 5].map((i) => parseInt(ring.slice(i, i + 2), 16)).join(", ")})`;
    expect([...screen.getByTestId("conditions-opened").querySelectorAll<HTMLElement>("*")].some((e) => getComputedStyle(e).borderTopColor === want && getComputedStyle(e).borderTopWidth === "2.5px")).toBe(true);
    cleanup();
    draw(col({ layers: { gauges: false, temperature: true } }));
    fireEvent.click(screen.getByTestId("conditions-key"));
    expect(text("conditions-opened")).not.toContain(LEVEL_RING_KEY);
    expect(text("conditions-opened")).toMatch(/18.*°C/);
    cleanup();
    draw(col({ dayAhead: 2, layers: { gauges: false, temperature: true } }));   // none is drawn on a day ahead
    fireEvent.click(screen.getByTestId("conditions-key"));
    expect(text("conditions-opened")).not.toContain("°C");
  });
});

describe("the last line", () => {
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
    const from = screen.getByTestId("conditions-from"), key = screen.getByTestId("conditions-key"), open = () => [from, key].map((e) => e.getAttribute("aria-expanded"));
    expect([from.textContent, from.getAttribute("aria-label")]).toEqual(["ForecastB.C. blend", "Forecast from B.C. blend"]);
    fireEvent.click(key); expect(open()).toEqual(["false", "true"]);
    fireEvent.click(from); expect(open()).toEqual(["true", "false"]);
    fireEvent.click(key); expect(open()).toEqual(["false", "true"]);
  });
  it("on a small phone, or with large text, the words that only name a control go and the spoken names stay", () => {
    phone(320);
    draw(col({ line: LINE, from: null }), 320);
    expect([text("conditions-big"), text("conditions-from"), text("conditions-key")]).toEqual([LINE.short, "B.C. blend", "LowNormalHighNo estimate"]);
    expect(screen.getByTestId("conditions-big").getAttribute("aria-label")).toBe(LINE.text);
  });
});

describe("the card", () => {
  it("(T904) 1280 px: 400 wide with its own border; 1279: as wide as the map", () => {
    const style = (w: number) => { cleanup(); draw(col(), w); const s = getComputedStyle(screen.getByTestId("conditions-card")); return [s.width, s.borderTopWidth]; };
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

describe("what the card covers of the map", () => {
  it("is its height with nothing open, measured apart from the key, so opening the key never changes which rivers it counts", () => {
    draw(col({ line: LINE }));
    fireEvent.click(screen.getByTestId("conditions-key"));
    const shut = screen.getByTestId("conditions-shut");
    expect([shut.contains(screen.getByTestId("conditions-days")), shut.contains(screen.getByTestId("conditions-big")), shut.contains(screen.getByTestId("conditions-opened"))]).toEqual([true, true, false]);
  });
});

it("(T2004) beside the map what is opened stands under the row that shuts it; over the map, above the days", () => {
  const first = (side: boolean) => {
    render(<LayoutWidthContext.Provider value={390}><SidePanelContext.Provider value={side}><ConditionsFoot col={col()} palette={LIGHT} theme="light" /></SidePanelContext.Provider></LayoutWidthContext.Provider>);
    fireEvent.click(screen.getByTestId("conditions-key"));
    const under = !!(screen.getByTestId("conditions-key").compareDocumentPosition(screen.getByTestId("conditions-opened")) & Node.DOCUMENT_POSITION_FOLLOWING);
    cleanup();
    return under;
  };
  expect([first(true), first(false)]).toEqual([true, false]);
});

/**
 * THE CARD IN THE SHELL'S OWN ROOM, LAID OUT AS AN IPHONE DOES IT: every drawing that moves a height is laid out, and tells what it measured afterwards, one
 * drawing after the other, the opened part and the foot in one go. (Pressing Key closed the app there, 2027-01-02: "Maximum update depth exceeded".)
 */
describe("the open key and the map's room", () => {
  const SHUT = 226, WHOLE = 640;
  let room: ReturnType<typeof useMapRoom>, told: number[] = [], last = 0;
  const drawn = () => {
    const open = screen.queryByTestId("conditions-opened"), now = open ? Math.min(WHOLE, parseFloat(open.style.maxHeight)) + 1 : 0;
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
        const part = screen.queryByTestId("conditions-opened")?.parentElement as unknown as { __reactLayoutHandler: (e: object) => void } | undefined;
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
      fireEvent.click(screen.getByTestId("conditions-key"));
      const seen = layOut();
      expect([seen.length <= 3, seen.at(-1)! > 200, room.keyOpen], seen.join()).toEqual([true, true, true]);
      fireEvent.click(screen.getByTestId("conditions-key"));
      expect([layOut(), room.keyOpen]).toEqual([[0], false]);
    }
  });
  it("with no room for four lines of it (large text and a notice on the map), the key takes the place of the days; shut, they are back", () => {
    told = []; last = 0;
    render(<LayoutWidthContext.Provider value={390}><Roomed /></LayoutWidthContext.Provider>);
    const body = () => act(() => (screen.getByTestId("conditions-shut") as unknown as { __reactLayoutHandler: (e: object) => void })
      .__reactLayoutHandler({ nativeEvent: { layout: { x: 0, y: 0, width: 360, height: SHUT - 20 } } }));
    const shown = () => ["conditions-days", "conditions-key", "conditions-opened"].map((id) => screen.queryByTestId(id) !== null);
    for (const [height, over] of [[700, [true, true, true]], [420, [false, true, true]]] as const) {
      act(() => { room.onArea({ width: 390, height }); room.onFoot({ width: 390, height: SHUT }); });
      body();
      fireEvent.click(screen.getByTestId("conditions-key"));
      expect([height, shown()]).toEqual([height, over]);
      const cover = room.footCover;
      body();   // the folded rest tells no height: what the card covers of the map stays what it was
      expect(room.footCover).toBe(cover);
      fireEvent.click(screen.getByTestId("conditions-key"));
      expect(shown()).toEqual([true, true, false]);
    }
  });
});
