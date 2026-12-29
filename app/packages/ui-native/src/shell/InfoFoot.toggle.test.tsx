/**
 * (T1301 A, owner 2026-11-29: "when switching from depth to runs the toggle should stay in same place"; T1534 A, owner 2026-12-11 "A: docked
 * bar") THE PICKER DOES NOT MOVE ON A SWITCH: it is a bar docked at the foot's bottom (the foot's last child), and the Runs card stands over
 * it, so nothing under the bar can change its place. Pinned: the bar is last on Runs and Depth alike, painted, with the key chip first.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DEPTH_PAST_SHORE } from "@app/core";
import { resolveTheme } from "@app/map";
import { LayoutWidthContext } from "@app/ui";
import { InfoFoot } from "./InfoFoot";
import { SidePanelContext } from "../sidePanel";
import { LIGHT } from "../theme";

afterEach(cleanup);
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

  it("(T2144) an empty Stocked map says so and offers the nearest lake; nothing of it with a lake in view, or on Runs", () => {
    // MUTATION: the line drawn whatever is in view; the button without its press
    const showNearest = vi.fn();
    const draw = (picked: "runs" | "stocked", noStocked: boolean) => {
      render(at(<InfoFoot col={{ ...(info("runs") as object), infoStocked: picked === "stocked", stocking: { data: null, state: "ready" }, stockedSegment: "ready", noStocked, showNearest } as never} palette={LIGHT} theme="light" />));
      const said = screen.queryByTestId("info-stocked-none")?.textContent ?? null;
      if (said) fireEvent.click(screen.getByTestId("info-stocked-nearest"));
      cleanup();
      return said;
    };
    expect([draw("stocked", true), draw("stocked", false), draw("runs", true)]).toEqual(["No stocked lakes on this screen.Show the nearest", null, null]);
    expect(showNearest).toHaveBeenCalledTimes(1);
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

  it("(T1534 A) the bar is the foot's last child on Runs and Depth alike, so a switch never moves it; the Runs card stands over it", () => {
    for (const p of ["runs", "depth"] as const) {
      const { container } = render(at(<InfoFoot col={info(p)} palette={LIGHT} theme="light" />));
      const ids = [...container.querySelectorAll("[data-testid=info-foot-body], [data-testid=foot-line]")].map((e) => e.getAttribute("data-testid"));
      expect(ids).toEqual(["info-foot-body", "foot-line"]);
      expect((container.lastElementChild as HTMLElement).getAttribute("data-testid")).toBe("foot-line");
      expect(getComputedStyle(screen.getByTestId("foot-line")).backgroundColor).not.toBe("");
      // under Depth nothing stands over the bar: no paint, the map shows through
      if (p === "depth") expect(["", "transparent", `rgba(${[0, 0, 0, 0].join(", ")})`]).toContain(getComputedStyle(screen.getByTestId("info-foot-body")).backgroundColor);
      cleanup();
    }
  });

  it("(T1534 A) the open key stands over the Runs card in the foot, the bar still last: opening it never moves the bar", () => {
    const { container } = render(at(<InfoFoot col={info("runs")} palette={LIGHT} theme="light" />));
    fireEvent.click(screen.getByTestId("map-key-chip"));
    const ids = [...container.querySelectorAll("[data-testid=foot-over], [data-testid=info-foot-body], [data-testid=foot-line]")].map((e) => e.getAttribute("data-testid"));
    expect(ids).toEqual(["foot-over", "info-foot-body", "foot-line"]);
    expect(screen.getByTestId("map-key-card").closest("[data-testid=foot-over]")).not.toBeNull();
  });

  it("(T2004) beside the map: an open key takes the place of the runs and gives it back; Depth, with no days or runs, shows its key at once", () => {
    const side = (p: "runs" | "depth", col = {}) => render(at(
      <SidePanelContext.Provider value={true}><InfoFoot col={{ ...(info(p) as object), ...col } as never} palette={LIGHT} theme="light" /></SidePanelContext.Provider>));
    const seen = () => ["map-key-chip", "map-key-card", "info-foot-runs", "info-depth-fault"].filter((id) => screen.queryByTestId(id) !== null);
    side("runs");
    expect(seen()).toEqual(["map-key-chip", "info-foot-runs"]);
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect(seen()).toEqual(["map-key-chip", "map-key-card"]);
    expect(screen.getByTestId("side-panel").contains(screen.getByTestId("foot-line"))).toBe(false);
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect(seen()).toEqual(["map-key-chip", "info-foot-runs"]);
    cleanup();
    side("depth");
    expect(seen()).toEqual(["map-key-card"]);
    cleanup();
    // a file that could not be read is said, not hidden behind the key
    side("depth", { depthSegment: { has: false, file: "failed", sheets: 0 } });
    expect(seen()).toEqual(["map-key-chip", "info-depth-fault"]);
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect(seen()).toEqual(["map-key-chip", "map-key-card", "info-depth-fault"]);
  });
});
