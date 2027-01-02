/**
 * (T1189, owner 2026-11-28) THE FLOATING LINE AT THE FOOT OF THE RULES AND FACTS TABS (the Conditions map has its own card, T2198:
 * ConditionsFoot.test.tsx). Facts draws a segment only from its data being present; the line tells its own height; (T1431) the map's © stands in
 * the row over it, not in the line.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { INFO_PICKER, MAP_KEY } from "@app/core";
import { LayoutWidthContext } from "@app/ui";
import { InfoFoot } from "./shell/InfoFoot";
import { LIGHT } from "./theme";

afterEach(cleanup);
const at = (width: number, el: React.ReactElement) => <LayoutWidthContext.Provider value={width}>{el}</LayoutWidthContext.Provider>;

describe("the Info foot's line: a segment from its data", () => {
  const info = (runsOffered: boolean) => ({
    runsOffered, mm: { onConditions: false },
    // (T1189 lane ii) the Info foot reads the Depth segment's data and the chosen water colouring: a release with no lake file, Regulations
    depthSegment: { has: false, file: "none" }, layers: { effective: { water: "regulations", groups: {} } }, onChooseLayer: () => {},
    runs: { species: [], chosen: [], facts: null, loading: false, problem: null, pentad: 0, today: 0, year: 2026, playing: false,
            toggle: () => {}, only: () => {}, all: () => {}, setPentad: () => {}, setPlaying: () => {} },
  }) as never;
  it("only Runs is fed today: ONE segment is a label, not a radio that does nothing (PROPOSAL, until a second segment exists)", () => {
    render(at(390, <InfoFoot col={info(true)} palette={LIGHT} theme="light" />));
    expect(screen.queryAllByTestId(/^info-show-/)).toEqual([]);
    expect(screen.queryAllByRole("button").filter((b) => b.getAttribute("data-testid")?.startsWith("info-show"))).toEqual([]);
    const label = screen.getByTestId("info-show");
    expect([label.textContent, label.getAttribute("aria-label")]).toEqual(["Runs", INFO_PICKER.segments.runs.said]);
    expect(label.getAttribute("tabindex")).toBeNull();   // not focusable: nothing to press
  });
  it("with no run-timing source there is no segment, so no line at all", () => {
    render(at(390, <InfoFoot col={info(false)} palette={LIGHT} theme="light" />));
    expect(screen.queryByTestId("facts-map-card")).toBeNull();
  });
  it("(T300, T1674, T2125) the Runs key: the four states, on another day that day's words; far out it says that whole areas are coloured", () => {
    const open = (over: object) => { render(at(390, <InfoFoot col={{ ...(info(true) as object), ...over } as never} palette={LIGHT} theme="light" />)); fireEvent.click(screen.getByTestId("map-key-chip")); const t = [screen.getAllByTestId("legend-entry").slice(0, 4).map((e) => e.textContent), screen.getByTestId("map-key-card").textContent]; cleanup(); return t as [string[], string]; };
    const [now, text] = open({}), runs = { ...(info(true) as unknown as { runs: object }).runs, pentad: 40 };
    expect(now).toEqual(MAP_KEY.runs.rows.map((r) => r.label));
    expect([text.includes(MAP_KEY.runsMore.stopTap), text.includes(MAP_KEY.runsMore.areas)]).toEqual([true, false]);
    expect(open({ runs })[0]).toEqual(["Coming in from the sea on this day, or counted here", "Passing through", "A run here, not coming in on this day", "None recorded"]);
    expect(open({ fieldOn: true })[1]).toContain(MAP_KEY.runsMore.areas);
  });
});
