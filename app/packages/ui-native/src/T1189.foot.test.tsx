/**
 * (T1189, owner 2026-11-28) THE FLOATING LINE AT THE FOOT OF THE RULES AND FACTS TABS (the Conditions map has its own card, T2192:
 * ConditionsFoot.test.tsx). Facts draws a segment only from its data being present; the line tells its own height; (T1431) the map's © stands in
 * the row over it, not in the line.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, render, screen } from "@testing-library/react";
import { INFO_PICKER } from "@app/core";
import { LayoutWidthContext } from "@app/ui";
import { InfoFoot } from "./shell/InfoFoot";
import { FootLine } from "./shell/FootLine";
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
    expect(screen.queryAllByRole("radio")).toEqual([]);
    expect(screen.queryAllByRole("button").filter((b) => b.getAttribute("data-testid")?.startsWith("info-show"))).toEqual([]);
    const label = screen.getByTestId("info-show");
    expect([label.textContent, label.getAttribute("aria-label")]).toEqual(["Runs", INFO_PICKER.segments.runs.said]);
    expect(label.getAttribute("tabindex")).toBeNull();   // not focusable: nothing to press
  });
  it("with no run-timing source there is no segment, so no line at all", () => {
    render(at(390, <InfoFoot col={info(false)} palette={LIGHT} theme="light" />));
    expect(screen.queryByTestId("foot-line")).toBeNull();
  });
});

describe("FootLine", () => {
  it("(T1431, T1534 A) (T2007) keeps no room for a ©: from edge to edge, the © stands in the row over the foot", () => {
    render(<FootLine palette={LIGHT}><span>cell</span></FootLine>);
    expect([screen.getByTestId("foot-line").style.paddingLeft, screen.getByTestId("foot-line").style.paddingRight]).toEqual(["", ""]);
  });
  it("tells its height when laid out and 0 when it goes, so the map never keeps a gone line's height", () => {
    const told: number[] = [];
    const { unmount } = render(<FootLine palette={LIGHT} onHeight={(h) => told.push(h)}><span>cell</span></FootLine>);
    unmount();
    expect(told.at(-1)).toBe(0);
  });
});
