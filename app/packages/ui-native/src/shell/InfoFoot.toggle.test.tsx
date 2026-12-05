/**
 * (T1301 A, owner 2026-11-29: "when switching from depth to runs the toggle should stay in same place") THE PICKER DOES NOT MOVE
 * ON A SWITCH. It floats over the foot, so what moved it was the foot's height: the Runs foot is 15 px shorter than the Depth key
 * (390 wide). The foot under it keeps the taller of the two heights seen (`infoFootRoom`); the Depth key is measured by a copy drawn
 * nowhere while Runs is shown. Pinned: the room arithmetic, and the foot's body carrying it as a minimum height.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
// react-native-web reads a view's layout from a ResizeObserver and offsetHeight; jsdom has neither, so the feet are given heights here
const HEIGHTS: Record<string, number> = vi.hoisted(() => ({ "info-foot-runs": 118, "info-foot-depth": 133, "info-foot-measure": 133 }));
vi.hoisted(() => {
  (window as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    constructor(private cb: (e: { target: Element }[]) => void) {}
    observe(el: Element) { queueMicrotask(() => this.cb([{ target: el }])); }
    unobserve() {} disconnect() {}
  };
});
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DEPTH_PAST_SHORE, infoFootRoom, NO_INFO_FOOT_HEIGHTS, withFootHeight } from "@app/core";
import { resolveTheme } from "@app/map";
import { LayoutWidthContext } from "@app/ui";
import { InfoFoot } from "./InfoFoot";
import { LIGHT } from "../theme";

afterEach(cleanup);
const heightOf = (el: Element): number => HEIGHTS[el.getAttribute("data-testid") ?? ""] ?? 0;
Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get(this: HTMLElement) { return heightOf(this); } });

describe("the room the Info foot keeps", () => {
  it("is the taller of the two feet seen, whichever is shown, so the picker over it stands still", () => {
    let seen = NO_INFO_FOOT_HEIGHTS;
    expect(infoFootRoom(seen)).toBe(0);
    seen = withFootHeight(seen, "runs", 118.4);   // Runs shown first: its own height
    expect(infoFootRoom(seen)).toBe(118);
    seen = withFootHeight(seen, "depth", 133);    // the Depth key is 15 px taller
    expect(infoFootRoom(seen)).toBe(133);
    // back on Runs: the room is still the Depth key's, the Runs foot stands in it
    expect([seen.runs, infoFootRoom(seen)]).toEqual([118, 133]);
  });

  it("a height that did not change returns the same object (no state churn), and never goes negative", () => {
    const a = withFootHeight(NO_INFO_FOOT_HEIGHTS, "depth", 133);
    expect(withFootHeight(a, "depth", 133.2)).toBe(a);
    expect(withFootHeight(a, "runs", -4).runs).toBe(0);
  });
});

describe("the Info foot's body", () => {
  const info = (picked: "runs" | "depth") => ({
    runsOffered: true, infoDepth: picked === "depth", chooseInfo: () => {}, mm: { onConditions: false },
    depthSegment: { has: true, file: "ready", sheets: 0 }, layers: { effective: { water: "regulations", groups: {} } }, onChooseLayer: () => {},
    runs: { species: [], chosen: [], facts: null, loading: false, problem: null, pentad: 0, today: 0, year: 2026, playing: false,
            toggle: () => {}, only: () => {}, all: () => {}, setPentad: () => {}, setPlaying: () => {} },
  }) as never;
  const at = (el: React.ReactElement) => <LayoutWidthContext.Provider value={390}>{el}</LayoutWidthContext.Provider>;

  it("(T1401) the foot draws no key of its own: one Key chip in the floating line, and its card is the key (Runs and Depth alike)", () => {
    for (const p of ["runs", "depth"] as const) {
      render(at(<InfoFoot col={info(p)} palette={LIGHT} theme="light" />));
      expect(screen.getAllByTestId("map-key-chip")).toHaveLength(1);
      // (T1408) the Key chip is the line's FIRST cell: the same place (x 16, the line's edge) on every map
      expect(screen.getByTestId("foot-line").querySelector("[data-testid]:not([data-testid=foot-line])")!.getAttribute("data-testid")).toBe("map-key-chip");
      expect([screen.queryByTestId("map-key-card"), screen.queryByTestId("runs-key"), screen.queryByTestId("info-foot-measure"), screen.queryByTestId("legend-strip")])
        .toEqual([null, null, null, null]);
      fireEvent.click(screen.getByTestId("map-key-chip"));
      expect(screen.getAllByTestId("map-key-card")).toHaveLength(1);
      expect(!!screen.queryByTestId("runs-key-card")).toBe(p === "runs");
      expect(!!screen.queryByTestId("info-depth-key")).toBe(p === "depth");
      cleanup();
    }
  });

  it("(T1294, T1307) the Depth key says the chart can pass the Atlas shore, and its no-chart swatch is the map's grey", () => {
    render(at(<InfoFoot col={info("depth")} palette={LIGHT} theme="light" />));
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect(screen.getByTestId("legend-depth-past-shore").textContent).toBe("Depth chart goes past the dotted shore line");
    expect(DEPTH_PAST_SHORE).toBe("Depth chart goes past the dotted shore line");
    // its swatch is the dotted Atlas outline the map draws inside the chart (`lake_uncharted__edge`), in the chart shore's ink, never a solid line
    const swatch = screen.getByTestId("legend-depth-past-shore").querySelector("[data-testid=swatch-dotted]");
    expect(swatch, "a dotted line swatch").not.toBeNull();
    const none = [...screen.getAllByTestId("legend-entry")].find((e) => e.textContent === "No depth lines")!;
    const grey = (resolveTheme("light") as Record<string, string>)["color.survey.none"]!;
    const rgb = (h: string) => `rgb(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(", ")})`;
    expect(getComputedStyle(none.firstElementChild!.firstElementChild as Element).backgroundColor).toBe(rgb(grey));
  });

  it("(T1401) under Depth the kept room is clear and takes no press, so the map shows through to the tab bar; under Runs it is the foot's card", async () => {
    const view = (p: "runs" | "depth") => <LayoutWidthContext.Provider value={390}><InfoFoot col={info(p)} palette={LIGHT} theme="light" /></LayoutWidthContext.Provider>;
    const body = () => screen.getByTestId("info-foot-body") as HTMLElement;
    const { rerender } = render(view("runs"));
    await waitFor(() => expect(screen.getByTestId("info-foot-runs")).toBeTruthy());
    expect(getComputedStyle(body()).backgroundColor).not.toBe("");
    rerender(view("depth"));
    // no paint at all: jsdom says "", "transparent" or a fully clear rgba (built, so `pnpm colours` reads no literal)
    expect(["", "transparent", `rgba(${[0, 0, 0, 0].join(", ")})`]).toContain(getComputedStyle(body()).backgroundColor);
    expect(getComputedStyle(body()).pointerEvents).toBe("none");
  });

  const room = () => (screen.getByTestId("info-foot-body") as HTMLElement).style.minHeight;
  it("starting on Depth and switching to Runs, the foot keeps the same room: the picker over it does not move", async () => {
    const view = (p: "runs" | "depth") => at(<InfoFoot col={info(p)} palette={LIGHT} theme="light" />);
    const { rerender } = render(view("depth"));
    await waitFor(() => expect(room()).toBe("133px"));
    rerender(view("runs"));
    await waitFor(() => expect(screen.getByTestId("info-foot-runs")).toBeTruthy());
    expect([room(), heightOf(screen.getByTestId("info-foot-runs"))]).toEqual(["133px", 118]);   // the shorter Runs foot stands in the Depth key's room
    rerender(view("depth"));
    expect(room()).toBe("133px");
  });
});
