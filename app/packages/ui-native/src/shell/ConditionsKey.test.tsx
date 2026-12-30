/**
 * (T1401, T1372 items 1, 2, 5, 7, 9) THE CONDITIONS KEY CARD: every row whole (`LegendRow`, never cut), the five bands, the flow-change
 * line in the owner's words, "Tap a day" and the ring as their own sentences with a symbol swatch, Change's three colours while Change is on;
 * one Key chip in the floating line and no key of its own in the foot.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { forecastRowVM, TEMP_STEPS, type GroupForecastDay } from "@app/core";
import { LayoutWidthContext } from "@app/ui";
import { ConditionsFoot } from "./ConditionsFoot";
import { ConditionsKeyGroups, type ConditionsKeyFor } from "./ConditionsKey";
import { LIGHT, onSatellite, satelliteKeyEdge } from "../theme";

afterEach(cleanup);

const F: ConditionsKeyFor = { temperature: false, moves: true, change: false, ring: { label: "Ring: gauge reports level", fill: LIGHT.sub, ring: LIGHT.ink } };
const show = (f: Partial<ConditionsKeyFor> = {}) => render(<ConditionsKeyGroups palette={LIGHT} theme="light" f={{ ...F, ...f }} />);

describe("the Conditions key card's rows (whole strings)", () => {
  it("Flow or Level: the five bands high to low, the flow-change line and the ring, each whole; the tiles' own lines stay under them", () => {
    show();
    expect(screen.getByTestId("conditions-key-bands").textContent).toBe("Very highHighNormalLowVery low");
    expect(screen.getByTestId("conditions-key-moves").textContent)
      .toBe("Compared with yesterday:↑ more water↑↑ much more↓ less water↓↓ much less– same");
    expect(screen.getByTestId("conditions-key").textContent).not.toMatch(/Tap a day|Pale days/);
    expect(screen.getByTestId("conditions-key-ring").textContent).toBe("Ring: gauge reports level");
  });

  it("Temperature: its six steps, no flow-change line, no ring", () => {
    show({ temperature: true, moves: false, ring: null });
    expect(screen.getByTestId("conditions-key-bands").textContent).toBe("under 5 °C5–10 °C10–15 °C15–18 °C18–20 °C20 °C and over");
    expect([screen.queryByTestId("conditions-key-moves"), screen.queryByTestId("conditions-key-ring")]).toEqual([null, null]);
  });

  it("(T2151) over satellite the steps are the satellite set, and a pale one has the satellite key's outline", () => {
    const sat = onSatellite(LIGHT, "light"), t = { temperature: true, moves: false, ring: null };
    expect(TEMP_STEPS.filter(([s]) => sat.temp[s] === LIGHT.temp[s])).toEqual([]);
    render(<ConditionsKeyGroups palette={sat} theme="light" f={{ ...F, ...t, sat: true }} />);
    expect(screen.getAllByTestId("legend-outline")).toHaveLength(TEMP_STEPS.filter(([s]) => satelliteKeyEdge(sat, sat.temp[s])).length);
    cleanup();
    show(t);
    expect(screen.queryAllByTestId("legend-outline")).toEqual([]);
  });

  it("Change on: its three colours in the Runs-key order, Rising, Steady, Falling, named aloud; no band rows", () => {
    show({ change: true });
    expect(screen.getByTestId("change-key").textContent).toBe("RisingSteadyFalling");
    expect(screen.getByTestId("change-key").getAttribute("aria-label")).toBe("Expected change, next 10 days: colours from falling to rising; steady is little change");
    expect(screen.queryByTestId("conditions-key-bands")).toBeNull();
  });

  it("(T2001) the map's grey is named under every quantity", () => {
    // (T2151) under Temperature nothing is estimated: a grey river has no reading of its own
    for (const [f, words] of [[{}, "No estimate"], [{ temperature: true, moves: false, ring: null }, "No water temperature here"], [{ change: true }, "No estimate"]] as const) {
      show(f);
      expect(screen.getByTestId("conditions-key-none").textContent).toBe(words);
      cleanup();
    }
  });
});

describe("the Conditions foot: one Key chip, no key in the foot", () => {
  const days: GroupForecastDay[] = Array.from({ length: 8 }, (_, d) =>
    ({ day: d, percentile: 0.8, cover: 1, unweighed: false, move: d === 2 ? 1.2 : null }));
  const col = (flowParam: string, horizon: unknown = 0) => ({
    flowParam, horizon, mm: { onConditions: true }, cond: { marks: [] }, regsLayer: "standard", setFlowParam: () => {}, pickDay: () => {},
    forecastRow: { state: "ready", basin: { id: "C", name: "Cowichan" }, vm: forecastRowVM("Cowichan", days, 0, "discharge", new Date(2026, 10, 28, 12)) },
    layers: { water: { drawn: "regulations" }, effective: { groups: {}, layers: { gauges: true } } },
  }) as never;
  const foot = (c: never) => render(<LayoutWidthContext.Provider value={390}><ConditionsFoot col={c} palette={LIGHT} theme="light" /></LayoutWidthContext.Provider>);

  it("draws exactly one chip (named 'Key'), the card closed until it is pressed, then exactly one card", () => {
    foot(col("discharge"));
    expect(screen.getAllByTestId("map-key-chip")).toHaveLength(1);
    // (T1408) the Key chip is the line's FIRST cell: the same place (x 16, the line's edge) on every map
    expect(screen.getByTestId("foot-line").querySelector("[data-testid]:not([data-testid=foot-line])")!.getAttribute("data-testid")).toBe("map-key-chip");
    expect(screen.getByTestId("map-key-chip").getAttribute("aria-label")).toBe("Key");
    expect(screen.queryByTestId("map-key-card")).toBeNull();
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect(screen.getAllByTestId("map-key-card")).toHaveLength(1);
    expect(screen.getByTestId("map-key-card").getAttribute("aria-label")).toBe("Map key");
  });

  it("Change on: the card holds Change's three colours; the floating ChangeKey card is gone", () => {
    foot(col("discharge", "change"));
    fireEvent.click(screen.getByTestId("map-key-chip"));
    expect(within(screen.getByTestId("map-key-card")).getByTestId("change-key").textContent).toBe("RisingSteadyFalling");
  });
});
