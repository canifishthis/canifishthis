/**
 * (T1189, owner 2026-11-28) THE FLOATING LINE AT THE FOOT OF EACH MAP TAB. One component (`FootLine`) holds the picker: Conditions
 * Flow | Level | Temp (the map's one quantity: the Layers sheet's Show is the same state), Info Runs (a segment is drawn only from its data
 * being present); on a phone it keeps the cell for the map's © and tells its own height, which is what stands the © level with it.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { INFO_PICKER, CONDITIONS_PICKER } from "@app/core";
import { LayoutWidthContext } from "@app/ui";
import { ConditionsFoot } from "./shell/ConditionsFoot";
import { InfoFoot } from "./shell/InfoFoot";
import { FootLine } from "./shell/FootLine";
import { LIGHT } from "./theme";

afterEach(cleanup);
const at = (width: number, el: React.ReactElement) => <LayoutWidthContext.Provider value={width}>{el}</LayoutWidthContext.Provider>;

const cond = (flowParam: string, set: (q: string) => void = () => {}) => ({
  flowParam, horizon: 0, mm: { onConditions: true }, cond: { marks: [] }, regsLayer: "standard", setFlowParam: set,
  forecastRow: { state: "none", line: "in no watershed" }, pickDay: () => {},
  layers: { water: { drawn: "regulations" }, effective: { groups: {}, layers: { gauges: true } } },
}) as never;

describe("the Conditions foot's line: Flow | Level | Temp | Change (T1399)", () => {
  it("four cells in the one order, the shown quantity chosen, a press sets the map's quantity and nothing else", () => {
    const set: string[] = [];
    render(at(390, <ConditionsFoot col={cond("level", (q) => set.push(q))} palette={LIGHT} theme="light" />));
    const cells = CONDITIONS_PICKER.options.map((o) => screen.getByTestId(`conditions-show-${o.key}`));
    expect(cells.map((c) => [c.textContent, c.getAttribute("aria-checked")])).toEqual([["Flow", "false"], ["Level", "true"], ["Temp", "false"], ["Change", "false"]]);
    expect(screen.getByTestId("conditions-show").getAttribute("role")).toBe("radiogroup");
    fireEvent.click(cells[2]!);
    fireEvent.click(cells[0]!);
    expect(set).toEqual(["temperature", "discharge"]);
  });

  it("(T1304, T1399) Change is the fourth segment: it lights alone on the Change horizon, and a tap on Flow is the way back to Now", () => {
    const set: string[] = [], days: unknown[] = [];
    const col = { ...cond("discharge", (q) => set.push(q)) as object, pickedHorizon: "change", pickDay: (d: unknown) => days.push(d) } as never;
    render(at(390, <ConditionsFoot col={col} palette={LIGHT} theme="light" />));
    const lit = () => CONDITIONS_PICKER.options.filter((o) => screen.getByTestId(`conditions-show-${o.key}`).getAttribute("aria-checked") === "true").map((o) => o.key);
    expect(lit()).toEqual(["change"]);
    fireEvent.click(screen.getByTestId("conditions-show-discharge"));
    expect([set, days]).toEqual([[], [0]]);                                  // Flow is already the quantity: only the day goes back to Now
    cleanup();
    render(at(390, <ConditionsFoot col={{ ...cond("level", (q) => set.push(q)) as object, pickedHorizon: 3, pickDay: (d: unknown) => days.push(d) } as never} palette={LIGHT} theme="light" />));
    fireEvent.click(screen.getByTestId("conditions-show-change"));
    expect([set, days]).toEqual([["discharge"], [0, "change"]]);              // one tap sets Flow and the Change horizon together
  });

  // (T1189 lane iii, owner 2026-11-28 "C: forecast row") the owner's pick replaced the flow ramp with the forecast row: it stands under the line
  it("the forecast row stands under the line (the flow ramp it replaced is gone)", () => {
    render(at(390, <ConditionsFoot col={cond("discharge")} palette={LIGHT} theme="light" />));
    const line = screen.getByTestId("foot-line"), row = screen.getByTestId("forecast-row-none");
    expect(line.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByTestId("legend-ramp")).toBeNull();
  });
});

describe("the Info foot's line: a segment from its data", () => {
  const info = (runsOffered: boolean) => ({
    runsOffered, mm: { onConditions: false },
    // (T1189 lane ii) the Info foot reads the Depth segment's data and the chosen water colouring: a release with no lake file, Regulations
    depthSegment: { has: false, file: "none" }, layers: { effective: { water: "regulations" } }, onChooseLayer: () => {},
    runs: { species: [], chosen: [], facts: null, loading: false, problem: null, pentad: 0, today: 0, year: 2026, playing: false,
            toggle: () => {}, only: () => {}, all: () => {}, setPentad: () => {}, setPlaying: () => {} },
  }) as never;
  it("only Runs is fed today: ONE segment is a label, not a radio that does nothing (PROPOSAL, until a second segment exists)", () => {
    render(at(390, <InfoFoot col={info(true)} palette={LIGHT} theme="light" bottom={0} />));
    expect(screen.queryAllByRole("radio")).toEqual([]);
    expect(screen.queryAllByRole("button").filter((b) => b.getAttribute("data-testid")?.startsWith("info-show"))).toEqual([]);
    const label = screen.getByTestId("info-show");
    expect([label.textContent, label.getAttribute("aria-label")]).toEqual(["Runs", INFO_PICKER.segments.runs.said]);
    expect(label.getAttribute("tabindex")).toBeNull();   // not focusable: nothing to press
  });
  it("with no run-timing source there is no segment, so no line at all", () => {
    render(at(390, <InfoFoot col={info(false)} palette={LIGHT} theme="light" bottom={0} />));
    expect(screen.queryByTestId("foot-line")).toBeNull();
  });
});

describe("FootLine", () => {
  it("a phone keeps the © cell (its 14 px edge and 44 px press) at the right; a desktop keeps the corner for the © and the edge", () => {
    for (const [phone, right] of [[true, "58px"], [false, "14px"]] as const) {
      render(<FootLine phone={phone}><span>cell</span></FootLine>);
      expect([screen.getByTestId("foot-line").style.paddingLeft, screen.getByTestId("foot-line").style.paddingRight]).toEqual(["14px", right]);
      cleanup();
    }
  });
  it("tells its height when laid out and 0 when it goes, so the © never keeps a gone line's lift", () => {
    const told: number[] = [];
    const { unmount } = render(<FootLine phone onHeight={(h) => told.push(h)}><span>cell</span></FootLine>);
    unmount();
    expect(told.at(-1)).toBe(0);
  });
});
