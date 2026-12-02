/**
 * (T636, owner 2026-11-11; T1283, owner 2026-11-28) THE RING, NAMED ONCE in the Conditions foot: a grey dot in the ring's colour, in the
 * words of the quantity NOT shown ("Gauge reports level only" under Flow, "… flow only" under Level), in the row's key-line slot (not a
 * card on the map: the map cannot keep its labels out from under one), only while the gauge dots are drawn, never under Temperature.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, render, screen } from "@testing-library/react";
import { forecastRowVM, LEVEL_RING_KEY, type GroupForecastDay } from "@app/core";
import { gaugeOnlyColours } from "@app/map/colours";
import { LayoutWidthContext } from "@app/ui";
import { ConditionsFoot } from "./shell/ConditionsFoot";
import { MapFoot } from "./shell/MapFoot";
import { LIGHT } from "./theme";

afterEach(cleanup);

const days: GroupForecastDay[] = Array.from({ length: 8 }, (_, d) =>
  ({ day: d, percentile: 0.8, cover: d === 0 ? null : 1, steadyPercentile: d === 0 ? 0.8 : null, elsewhere: false, unweighed: false, move: null }));
const col = (flowParam: string, gauges: boolean) => ({
  flowParam, horizon: 0, mm: { onConditions: true }, cond: { marks: [] }, regsLayer: "standard", setFlowParam: () => {}, pickDay: () => {},
  forecastRow: { state: "ready", basin: { id: "C", name: "Cowichan" }, vm: forecastRowVM("Cowichan", days, 0, flowParam === "level" ? "level" : "discharge", new Date(2026, 10, 28, 12)) },
  layers: { water: { drawn: "regulations" }, effective: { groups: {}, layers: { gauges } } },
}) as never;
const foot = (flowParam: string, gauges: boolean) => render(
  <LayoutWidthContext.Provider value={390}><ConditionsFoot col={col(flowParam, gauges)} palette={LIGHT} theme="light" /></LayoutWidthContext.Provider>);

describe("the Conditions foot names the ring once (T636), in its key line (T1283)", () => {
  it("under Flow: 'Ring: gauge reports level', in the key slot, the swatch a grey dot in the ring's colour", () => {
    foot("discharge", true);
    const note = screen.getByTestId("gauge-only-key");
    expect(note.textContent).toBe(LEVEL_RING_KEY);
    expect(screen.getByTestId("forecast-pale-slot").contains(note)).toBe(true);
    const { fill, ring } = gaugeOnlyColours("light");
    const st = getComputedStyle(screen.getByTestId("legend-ring"));
    expect([st.backgroundColor, st.borderTopColor].map((c) => c.replace(/\s/g, "")))
      .toEqual([fill, ring].map((h) => `rgb(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(",")})`));
  });
  it("under Level: the same line (T1313: the ring is 'reports level', whatever is shown)", () => {
    foot("level", true);
    expect(screen.getByTestId("gauge-only-key").textContent).toBe(LEVEL_RING_KEY);
  });
  it("(T1311) the forecast row says 'Tap a day' once, in the key slot, whether or not the ring's note is there", () => {
    foot("discharge", true);
    expect(screen.getByTestId("forecast-tap-hint").textContent).toBe("Tap a day");
    expect(screen.getByTestId("forecast-pale-slot").contains(screen.getByTestId("forecast-tap-hint"))).toBe(true);
    cleanup();
    foot("discharge", false);
    expect(screen.getAllByTestId("forecast-tap-hint")).toHaveLength(1);
  });
  it("not while the gauge dots are off, and not under Temperature", () => {
    foot("discharge", false);
    expect(screen.queryByTestId("gauge-only-key")).toBeNull();
    cleanup();
    foot("temperature", true);
    expect(screen.queryByTestId("gauge-only-key")).toBeNull();
  });
  it("the map's bottom-left corner holds no card: the map foot draws none of its own", () => {
    render(<MapFoot col={col("discharge", true)} tab="conditions" legend={false} info={false} palette={LIGHT} theme="light" mapDay={null} bottom={40} />);
    expect(screen.queryByTestId("gauge-only-key")).toBeNull();
  });
});
