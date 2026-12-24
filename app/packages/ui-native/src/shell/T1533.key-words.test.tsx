/**
 * (T1533, owner 2026-12-11 "info in the map keys still are broken for facts and conditions") EVERY MAP KEY OPENS AND ITS WORDS TAKE THEIR
 * OWN WIDTH. The cause on the phone: `LegendRow`'s words had `flex: 1` (a zero basis). The key card is as wide as its rows, so Yoga
 * measured those words at width 0: a word per line, and a card shorter than its rows (the Facts and Conditions keys; the Rules key's
 * rows are `LegendRows`, never zero-based). The depth ramp's 13 numbers had the same zero-based cells and ran together ("120150200+m").
 * Pinned: on every tab and mode with a key, the chip opens the one card, its words are whole, and no word in it has a zero flex basis.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@app/map", async (orig) => ({ ...(await orig<Record<string, unknown>>()), Map: () => null }));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { forecastRowVM, type GroupForecastDay } from "@app/core";
import { LayoutWidthContext } from "@app/ui";
import { ConditionsFoot } from "./ConditionsFoot";
import { InfoFoot } from "./InfoFoot";
import { LIGHT } from "../theme";

afterEach(cleanup);

const at = (el: React.ReactElement) => <LayoutWidthContext.Provider value={360}>{el}</LayoutWidthContext.Provider>;

const info = (picked: "runs" | "depth", pentad = 0) => ({
  runsOffered: true, infoDepth: picked === "depth", chooseInfo: () => {}, mm: { onConditions: false },
  depthSegment: { has: true, file: "ready", sheets: 0 }, layers: { effective: { water: "regulations", groups: {} } }, onChooseLayer: () => {},
  runs: { species: [], chosen: [], facts: null, loading: false, problem: null, pentad, today: 0, year: 2026, playing: false,
          toggle: () => {}, only: () => {}, all: () => {}, setPentad: () => {}, setPlaying: () => {} },
}) as never;

const days: GroupForecastDay[] = Array.from({ length: 8 }, (_, d) =>
  ({ day: d, percentile: 0.8, cover: d === 0 ? null : 1, steadyPercentile: d === 0 ? 0.8 : null, elsewhere: false, unweighed: false, move: d === 2 ? 1.2 : null }));
const conditions = (flowParam: string, horizon: unknown = 0) => ({
  flowParam, horizon, pickedHorizon: horizon, mm: { onConditions: true }, cond: { marks: [] }, regsLayer: "standard", setFlowParam: () => {}, pickDay: () => {},
  forecastRow: { state: "ready", basin: { id: "C", name: "Cowichan" }, vm: forecastRowVM("Cowichan", days, 0, "discharge", new Date(2026, 10, 28, 12)) },
  layers: { water: { drawn: "regulations" }, effective: { groups: {}, layers: { gauges: true } } },
}) as never;

/** the key card, opened by its chip: every word in it (a Text drawn by react-native-web is a div with `dir="auto"`) */
function openKey(): { card: HTMLElement; words: HTMLElement[] } {
  expect(screen.queryByTestId("map-key-card")).toBeNull();
  fireEvent.click(screen.getByTestId("map-key-chip"));
  const card = screen.getByTestId("map-key-card");
  return { card, words: [...card.querySelectorAll<HTMLElement>("[dir=auto]")].filter((e) => (e.textContent ?? "").trim() !== "") };
}
/** a word drawn at a zero flex basis is measured at width 0 inside a card as wide as its rows (Yoga): the bug */
const zeroBased = (e: HTMLElement) => /^0(%|px)?$/.test(e.style.flexBasis) || /^\d+(\.\d+)? \d+(\.\d+)? 0(%|px)?$/.test(e.style.flex);

describe("every map key opens, and its words take their own width (T1533)", () => {
  const cases: [string, () => void, RegExp][] = [
    ["Facts, Runs", () => render(at(<InfoFoot col={info("runs")} palette={LIGHT} theme="light" />)), /^Coming in from the sea now, or counted here/],
    ["Facts, Runs on another day (T1674)", () => render(at(<InfoFoot col={info("runs", 40)} palette={LIGHT} theme="light" />)), /^Coming in from the sea on this day, or counted here/],
    ["Facts, Depth", () => render(at(<InfoFoot col={info("depth")} palette={LIGHT} theme="light" />)), /Depth chart goes past the dotted shore line/],
    ["Conditions, Flow", () => render(at(<ConditionsFoot col={conditions("discharge")} palette={LIGHT} theme="light" />)), /^Very high/],
    ["Conditions, Temp", () => render(at(<ConditionsFoot col={conditions("temperature")} palette={LIGHT} theme="light" />)), /°C/],
    ["Conditions, Change", () => render(at(<ConditionsFoot col={conditions("discharge", "change")} palette={LIGHT} theme="light" />)), /^RisingSteadyFalling/],
  ];
  for (const [what, draw, says] of cases) {
    it(`${what}: the chip opens the one card, its words whole, none zero-based`, () => {
      draw();
      const { card, words } = openKey();
      expect(screen.getAllByTestId("map-key-card")).toHaveLength(1);
      expect(card.textContent).toMatch(says);
      expect(words.length).toBeGreaterThan(2);
      expect(words.filter(zeroBased).map((e) => e.textContent)).toEqual([]);
    });
  }

  it("Facts, Depth: the ramp's numbers are all there, in order, each with its own room (two lines, never run together)", () => {
    render(at(<InfoFoot col={info("depth")} palette={LIGHT} theme="light" />));
    openKey();
    const row = screen.getByTestId("legend-depth-band-m");
    expect(row.textContent).toBe("02510152030456090120150200+m");
    const nums = [...row.querySelectorAll<HTMLElement>("[dir=auto]")];
    expect(nums.map((e) => [e.textContent, e.style.position, e.style.width])).toEqual(
      ["0", "2", "5", "10", "15", "20", "30", "45", "60", "90", "120", "150", "200+", "m"].map((t) => [t, "absolute", "200%"]));
    // every other number on the second line, the unit too
    expect(nums.map((e) => e.style.top)).toEqual([...Array.from({ length: 13 }, (_, i) => (i % 2 ? "13px" : "0px")), "13px"]);
  });
});
