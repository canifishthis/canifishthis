/**
 * THE INFO MAP'S FOOT (T2197; `info/FactsMapCard.tsx`): one card with the tabs on the key's row, at the foot, and what the picked one needs over them; one Key button
 * whose press opens the whole key over the card; a fault said, and the map that can still be drawn kept.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { DEPTH_PAST_SHORE, MAP_KEY } from "@app/core";
import { resolveTheme } from "@app/map";
import { LayoutWidthContext } from "@app/ui";
import { InfoFoot } from "./InfoFoot";
import { LIGHT } from "../theme";

afterEach(cleanup);
describe("the Info foot's body", () => {
  const info = (picked: "runs" | "depth") => ({
    runsOffered: true, stocking: { feed: null, loading: false, lost: false, again: () => {} }, infoDepth: picked === "depth", chooseInfo: () => {}, mm: { onConditions: false },
    depthSegment: { has: true, file: "ready", sheets: 0 }, layers: { effective: { water: "regulations", groups: {} } }, onChooseLayer: () => {},
    runs: { species: [], chosen: [], facts: null, loading: false, problem: null, pentad: 0, today: 0, year: 2026,
            toggle: () => {}, only: () => {}, all: () => {}, setPentad: () => {} },
  }) as never;
  const at = (el: React.ReactElement) => <LayoutWidthContext.Provider value={390}>{el}</LayoutWidthContext.Provider>;

  it("one Key button, and the key of what is on opens over the card (Runs and Depth alike), the tabs where they were", () => {
    for (const p of ["runs", "depth"] as const) {
      render(at(<InfoFoot col={info(p)} palette={LIGHT} theme="light" />));
      const order = () => [...screen.getByTestId("facts-map-card").querySelectorAll("[data-testid]")].map((e) => e.getAttribute("data-testid")!).filter((id) => ["facts-run-chart", "info-show", "map-key-row"].includes(id));
      const rows = [...(p === "runs" ? ["facts-run-chart"] : []), "info-show", "map-key-row"];   // the tabs stand on the key's row, at the foot
      const head = () => within(screen.getByTestId("map-key-card")).getAllByRole("heading")[0]!.textContent;
      expect([screen.getAllByTestId("map-key-chip").length, screen.queryByTestId("map-key-card"), order()]).toEqual([1, null, rows]);
      fireEvent.click(screen.getByTestId("map-key-chip"));
      expect([screen.getAllByTestId("map-key-card").length, head(), order()]).toEqual([1, MAP_KEY.groups[p === "runs" ? "waters" : "charts"], rows]);
      cleanup();
    }
  });

  it("(T2144) an empty Stocked map says so and offers the nearest lake; nothing of it with a lake in view, or on Runs", () => {
    // MUTATION: the line drawn whatever is in view; the button without its press
    const showNearest = vi.fn();
    const draw = (picked: "runs" | "stocked", noStocked: boolean) => {
      render(at(<InfoFoot col={{ ...(info("runs") as object), infoStocked: picked === "stocked", noStocked, showNearest } as never} palette={LIGHT} theme="light" />));
      const said = screen.queryByTestId("info-stocked-none")?.textContent ?? null;
      if (said) fireEvent.click(screen.getByTestId("info-stocked-nearest"));
      cleanup();
      return said;
    };
    expect([draw("stocked", true), draw("stocked", false), draw("runs", true)]).toEqual(["No stocked lakes on this screen.Show the nearest", null, null]);
    expect(showNearest).toHaveBeenCalledTimes(1);
  });

  it("(T2211) the stocked fish that could not be read are said, with Try again, and the Stocked button stays; no key of a map that draws none", () => {
    const again = vi.fn(), lost = { feed: null, loading: false, lost: true, again };
    render(at(<InfoFoot col={{ ...(info("runs") as object), hasStocked: true, infoStocked: true, stocking: lost } as never} palette={LIGHT} theme="light" />));
    expect([screen.getByTestId("info-stocked-fault").textContent, !!screen.getByTestId("info-show-stocked"), screen.queryByTestId("map-key-chip")]).toEqual(["The app could not load the stocked fish", true, null]);
    fireEvent.click(screen.getByTestId("info-stocked-again"));
    expect(again).toHaveBeenCalledTimes(1);
    cleanup();
    render(at(<InfoFoot col={{ ...(info("runs") as object), hasStocked: true, stocking: lost } as never} palette={LIGHT} theme="light" />));   // on Runs nothing of it
    expect(screen.queryByTestId("info-stocked-fault")).toBeNull();
  });

  it("(T1294, T1307) the Depth key says the chart can pass the Atlas shore, and its no-chart swatch is the map's grey", () => {
    render(at(<InfoFoot col={info("depth")} palette={LIGHT} theme="light" />));
    fireEvent.click(screen.getByTestId("map-key-chip"));
    const entry = (words: string) => screen.getAllByTestId("legend-entry").find((e) => e.textContent === words)!;
    expect(DEPTH_PAST_SHORE).toBe("Depth chart goes past the dotted shore line");
    // its swatch is the dotted Atlas outline the map draws inside the chart (`lake_uncharted__edge`), in the chart shore's ink, never a solid line
    const line = entry(DEPTH_PAST_SHORE).querySelector("path")!;
    expect([line.getAttribute("stroke"), line.getAttribute("stroke-dasharray")]).toEqual([LIGHT.chartShore, "2 3"]);
    expect(entry("No depth lines").querySelector("rect")!.getAttribute("fill")).toBe((resolveTheme("light") as Record<string, string>)["color.survey.none"]);
  });

  it("a file that could not be read is said; the runs, which need no such file, stay", () => {
    // MUTATION: every fault shuts the card -> a depth file that fails takes the runs with it
    const draw = (col: object) => {
      render(at(<InfoFoot col={{ ...(info("runs") as object), ...col } as never} palette={LIGHT} theme="light" />));
      const got = ["info-depth-fault", "facts-run-chart", "info-show", "map-key-chip"].filter((id) => screen.queryByTestId(id) !== null);
      cleanup();
      return got;
    };
    expect(draw({ depthSegment: { has: false, file: "failed", sheets: 0 } })).toEqual(["info-depth-fault", "facts-run-chart", "info-show", "map-key-chip"]);
    expect(draw({ infoStocked: true, hasStocked: true, stockedState: "failed" })).toEqual(["info-depth-fault", "info-show"]);
  });

  it("no Play and no day steps: twelve months, each a press, today's marked", () => {
    const setPentad = vi.fn(), col = info("runs") as unknown as { runs: object };
    render(at(<InfoFoot col={{ ...col, runs: { ...col.runs, pentad: 58, today: 58, setPentad } } as never} palette={LIGHT} theme="light" />));
    const months = screen.getByTestId("facts-run-chart").querySelectorAll("[role=radio]");
    expect([months.length, [...months].filter((m) => m.getAttribute("aria-checked") === "true").map((m) => m.getAttribute("aria-label")), screen.queryByText(/play/i)]).toEqual([12, ["October, Now"], null]);
    fireEvent.click(months[0]!); fireEvent.click(months[9]!);
    expect(setPentad.mock.calls).toEqual([[3], [58]]);
    // a month shows five of its days on the map: they are named while they are not today's
    expect(screen.queryByText("Jan 16–20")).toBeNull();
    cleanup();
    render(at(<InfoFoot col={{ ...col, runs: { ...col.runs, pentad: 3, today: 58, setPentad } } as never} palette={LIGHT} theme="light" />));
    expect(screen.getByTestId("facts-run-days").textContent).toBe("Jan 16–20");
  });
});
