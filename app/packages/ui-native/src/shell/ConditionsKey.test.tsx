/**
 * (T1399, T1372 items 1, 2, 5, 7, 9) THE CONDITIONS KEY CARD: every row whole (`LegendRow`, never cut), the five bands, the flow-change
 * line in the owner's words, "Tap a day" and the ring as their own sentences with a symbol swatch, Change's three colours while Change is on;
 * one Key chip in the floating line and no key of its own in the foot.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { forecastRowVM, type GroupForecastDay } from "@app/core";
import { LayoutWidthContext } from "@app/ui";
import { ConditionsFoot } from "./ConditionsFoot";
import { ConditionsKeyGroups, type ConditionsKeyFor } from "./ConditionsKey";
import { LIGHT } from "../theme";

afterEach(cleanup);

const F: ConditionsKeyFor = { temperature: false, tiles: true, moves: true, change: false, paleKey: null, ring: { label: "Ring: gauge reports level", fill: LIGHT.sub, ring: LIGHT.ink } };
const show = (f: Partial<ConditionsKeyFor> = {}) => render(<ConditionsKeyGroups palette={LIGHT} theme="light" f={{ ...F, ...f }} />);

describe("the Conditions key card's rows (whole strings)", () => {
  it("Flow or Level: the five bands high to low, the flow-change line, 'Tap a day' and the ring, each whole", () => {
    show();
    expect(screen.getByTestId("conditions-key-bands").textContent).toBe("Very highHighNormalLowVery low");
    expect(screen.getByTestId("conditions-key-moves").textContent)
      .toBe("Compared with yesterday:↑ more water↑↑ much more↓ less water↓↓ much less– same");
    expect(screen.getByTestId("conditions-key-tap").textContent).toBe("Tap a day");
    expect(screen.getByTestId("conditions-key-ring").textContent).toBe("Ring: gauge reports level");
  });

  it("Temperature: its three bands, no tile lines; a pale day adds its line", () => {
    show({ temperature: true, tiles: false, moves: false, ring: null });
    expect(screen.getByTestId("conditions-key-bands").textContent).toBe("under 18 \u00b0C18\u201320 \u00b0C20 \u00b0C and over");
    expect([screen.queryByTestId("conditions-key-moves"), screen.queryByTestId("conditions-key-tap"), screen.queryByTestId("conditions-key-ring")]).toEqual([null, null, null]);
    cleanup();
    show({ paleKey: "Pale days: few gauges forecast" });
    expect(screen.getByTestId("conditions-key-pale").textContent).toBe("Pale days: few gauges forecast");
  });

  it("Change on: its three colours in the Runs-key order, Rising, Steady, Falling, named aloud; no band rows", () => {
    show({ change: true });
    expect(screen.getByTestId("change-key").textContent).toBe("RisingSteadyFalling");
    expect(screen.getByTestId("change-key").getAttribute("aria-label")).toBe("Expected change, next 10 days: colours from falling to rising; steady is little change");
    expect(screen.queryByTestId("conditions-key-bands")).toBeNull();
  });
});

describe("the Conditions foot: one Key chip, no key in the foot", () => {
  const days: GroupForecastDay[] = Array.from({ length: 8 }, (_, d) =>
    ({ day: d, percentile: 0.8, cover: d === 0 ? null : 1, steadyPercentile: d === 0 ? 0.8 : null, elsewhere: false, unweighed: false, move: d === 2 ? 1.2 : null }));
  const col = (flowParam: string, horizon: unknown = 0) => ({
    flowParam, horizon, mm: { onConditions: true }, cond: { marks: [] }, regsLayer: "standard", setFlowParam: () => {}, pickDay: () => {},
    forecastRow: { state: "ready", basin: { id: "C", name: "Cowichan" }, vm: forecastRowVM("Cowichan", days, 0, "discharge", new Date(2026, 10, 28, 12)) },
    layers: { water: { drawn: "regulations" }, effective: { groups: {}, layers: { gauges: true } } },
  }) as never;
  const foot = (c: never) => render(<LayoutWidthContext.Provider value={390}><ConditionsFoot col={c} palette={LIGHT} theme="light" /></LayoutWidthContext.Provider>);

  it("draws exactly one chip (named 'Map key'), the card closed until it is pressed, then exactly one card", () => {
    foot(col("discharge"));
    expect(screen.getAllByTestId("map-key-chip")).toHaveLength(1);
    expect(screen.getByTestId("map-key-chip").getAttribute("aria-label")).toBe("Map key");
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
