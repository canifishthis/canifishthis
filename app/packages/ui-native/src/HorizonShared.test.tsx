/**
 * ONE HORIZON, TWO CONTROLS (owner 2026-10-20; T1189, owner 2026-11-28: the map's own chips went, the foot's day tiles took
 * their place as the Conditions map's control for the day).
 *
 * What stops the two controls disagreeing is that there is one state (`useHorizon`, held by the Shell) and both draw
 * from it and call its `pick`. This mounts the foot's forecast row and the panel header the way the Shell wires them and drives
 * each: tapping a day's tile moves the panel and the map's colouring; choosing Now in the panel lights the Now tile again.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { Text, View } from "react-native";
import { forecastRowVM } from "@app/core";
import { flowHorizon, horizonChips, useHorizon, useHorizonPick, useMapModes, type FlowParam,
         type PanelAnswer } from "@app/ui";
import { DonorPanel } from "./DonorPanel";
import { HorizonPicker } from "./HorizonPicker";
import { ForecastRow } from "./shell/ForecastRow";
import { LIGHT } from "./theme";

afterEach(cleanup);

const ANSWER: PanelAnswer = {
  answer: { ok: true, value: { percentile: 0.15, plusMinus: 12, trust: "close", spread: 6,
                               donors: 1 } },
  rows: [], areaKm2: 50, routesReady: false,
};
const GROUPS = {};
const SAT = new Date(2026, 10, 28, 12);
const DAYS = Array.from({ length: 8 }, (_, d) => ({ day: d, percentile: 0.8, cover: d === 0 ? null : 1,
                                                   steadyPercentile: d === 0 ? 0.8 : null, elsewhere: false, unweighed: false }));

/** The Shell's wiring, and nothing else: one `useHorizon`, two controls, the map modes. */
function Wired() {
  const hz = useHorizon();
  const mm = useMapModes({ tab: "conditions", flowParam: "discharge", horizon: hz.horizon,
                           zoomedOut: false, paired: true, statusOk: true, water: "regulations",
                           groups: GROUPS, basemap: "map", imageryUp: true });
  const vm = forecastRowVM("Cowichan", DAYS, hz.horizon, "discharge", SAT);
  return (
    <View>
      <View testID="map">
        <ForecastRow state={{ state: "ready", basin: { id: "COW", name: "Cowichan" }, vm }} palette={LIGHT} onPick={hz.pick} />
        {/* What the map is painted for: the horizon the standings are asked at. */}
        <Text testID="painted">{`painted at +${mm.standingHorizon}`}</Text>
      </View>
      <View testID="panel">
        <DonorPanel palette={LIGHT} value={ANSWER} day={new Date(2026, 8, 4, 12)}
                    horizon={hz.horizon} onHorizon={hz.pick} />
      </View>
    </View>
  );
}

const map = () => within(screen.getByTestId("map"));
const panel = () => within(screen.getByTestId("panel"));
const lit = () => screen.getAllByRole("button").filter((b) => b.getAttribute("aria-pressed") === "true" && b.getAttribute("data-testid")?.startsWith("forecast-row-day-"))
  .map((b) => b.getAttribute("data-testid"));

describe("the foot's day tiles and the panel's header share one state", () => {
  it("opens on now, both controls saying so", () => {
    render(<Wired />);
    expect(lit()).toEqual(["forecast-row-day-0"]);
    expect(panel().getByLabelText("Conditions now, showing")).toBeTruthy();
    expect(screen.getByText("painted at +0")).toBeTruthy();
    expect(panel().getByText("ESTIMATE FOR THIS SPOT")).toBeTruthy();
  });

  it("tapping the +5 tile repaints the map and moves the panel with it", () => {
    render(<Wired />);
    fireEvent.click(screen.getByTestId("forecast-row-day-5"));
    expect(lit()).toEqual(["forecast-row-day-5"]);
    expect(panel().getByLabelText("Forecast 5 days ahead, showing")).toBeTruthy();
    expect(screen.getByText("painted at +5")).toBeTruthy();
    expect(panel().getByText("FORECAST · 5 DAYS AHEAD")).toBeTruthy();
  });

  it("choosing Now in the panel lights the Now tile again", () => {
    render(<Wired />);
    fireEvent.click(screen.getByTestId("forecast-row-day-3"));
    expect(panel().getByLabelText("Forecast 3 days ahead, showing")).toBeTruthy();
    fireEvent.click(panel().getByLabelText("Conditions now"));
    expect(lit()).toEqual(["forecast-row-day-0"]);
    expect(map().getByTestId("forecast-row-day-0").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("painted at +0")).toBeTruthy();
  });
});

/** The Shell's wiring with the Show choice: one quantity state, the chips for it, `useHorizonPick`. */
function WiredShow({ start }: { start: FlowParam }) {
  const hz = useHorizon();
  const [q, setQ] = useState<FlowParam>(start);
  const pick = useHorizonPick(hz.pick, q, setQ);
  const chips = horizonChips(hz.horizon, q);
  return (
    <View testID="map">
      <HorizonPicker palette={LIGHT} testID="picker" chips={chips} onPick={pick} />
      <Text testID="shown">{`${q} at ${String(flowHorizon(hz.horizon, q))}`}</Text>
    </View>
  );
}

describe("the Change chip under Level (T130)", () => {
  it("is drawn greyed with \"Flow only\", and a tap moves the map to Flow and Change", () => {
    render(<WiredShow start="level" />);
    const chip = map().getByLabelText("Expected change over the next 10 days. Flow only: a tap shows Flow");
    expect(within(chip).getAllByText(/./).map((t) => t.textContent)).toEqual(["Change", "Flow only"]);
    expect(screen.getByTestId("shown").textContent).toBe("level at 0");
    fireEvent.click(chip);
    expect(screen.getByTestId("shown").textContent).toBe("discharge at change");
    expect(map().getByLabelText("Expected change over the next 10 days, showing")).toBeTruthy();
    expect(map().queryByText("Flow only")).toBeNull();
  });
});
