/**
 * (T636, owner 2026-11-11; T1283, owner 2026-11-28; T1399) THE RING, NAMED ONCE, in the Conditions key card (the one Key chip opens it): a
 * ring in the gauge colour with "Ring: gauge reports level", only while the gauge dots are drawn, never under Temperature.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

/** (T1399) the key is the card the one Key chip opens (the Rules tab's pattern): open it */
const openKey = () => fireEvent.click(screen.getByTestId("map-key-chip"));

describe("the Conditions key card names the ring once (T636), in its own row (T1283, T1399)", () => {
  it("under Flow: 'Ring: gauge reports level', a row of the key card, the swatch the ring's colour; the foot's key slot has none", () => {
    foot("discharge", true);
    expect(screen.queryByTestId("conditions-key-ring")).toBeNull();   // closed: the card is the chip's
    openKey();
    const note = screen.getByTestId("conditions-key-ring");
    expect(note.textContent).toBe(LEVEL_RING_KEY);
    expect(screen.getByTestId("map-key-card").contains(note)).toBe(true);
    expect(screen.queryByTestId("gauge-only-key")).toBeNull();
    const { ring } = gaugeOnlyColours("light");
    const st = getComputedStyle(screen.getByTestId("swatch-ring"));
    expect(st.borderTopColor.replace(/\s/g, "")).toBe(`rgb(${[1, 3, 5].map((i) => parseInt(ring.slice(i, i + 2), 16)).join(",")})`);
  });
  it("under Level: the same line (T1313: the ring is 'reports level', whatever is shown)", () => {
    foot("level", true);
    openKey();
    expect(screen.getByTestId("conditions-key-ring").textContent).toBe(LEVEL_RING_KEY);
  });
  it("(T1311, T1399) the card says 'Tap a day' once, its own sentence with its symbol as the row's swatch", () => {
    foot("discharge", true);
    openKey();
    expect(screen.getByTestId("conditions-key-tap").textContent).toBe("Tap a day");
    expect(screen.getByTestId("conditions-key-tap").querySelector('[data-testid="swatch-square"]')).not.toBeNull();
  });
  it("not while the gauge dots are off, and not under Temperature", () => {
    foot("discharge", false);
    openKey();
    expect(screen.queryByTestId("conditions-key-ring")).toBeNull();
    cleanup();
    foot("temperature", true);
    openKey();
    expect(screen.queryByTestId("conditions-key-ring")).toBeNull();
  });
  it("the map's bottom-left corner holds no card: the map foot draws none of its own", () => {
    render(<MapFoot col={col("discharge", true)} tab="conditions" legend={false} info={false} palette={LIGHT} theme="light" mapDay={null} bottom={40} />);
    expect(screen.queryByTestId("gauge-only-key")).toBeNull();
  });
});
