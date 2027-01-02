import { describe, expect, it } from "vitest";
import type { DonorRow, PanelAnswer } from "@app/data";
import { bestGauge, daysDoubt, rowsShown, type CreekDay } from "./creekDays";

const HERE = { lat: 49.8, lon: -123.2 };
const donor = { station: "FAR", percentile: 0.5, weight: 1, role: "up", route: { name: "A far river", lat: 50.2, lon: -123.2 } } as unknown as DonorRow;
const near = { station: "08GA022", name: "Squamish River Near Brackendale", percentile: 0.8, lat: 49.85, lon: -123.2 };

describe("the best gauge for a stretch with none of its own", () => {
  it("one on this very river and nearer comes before the one the estimate rests on", () => {
    expect(bestGauge([donor], HERE, [near])).toEqual({ station: "08GA022", name: near.name, percentile: 0.8, far: null });
    expect(bestGauge([], HERE, [near])?.station).toBe("08GA022");
  });
  it("one on this river but further off does not, and with no place of our own nothing is called near", () => {
    expect(bestGauge([donor], HERE, [{ ...near, lat: 52 }])?.station).toBe("FAR");
    expect(bestGauge([donor], null, [near])?.station).toBe("FAR");
  });
  it("(T2213) one on this river that can't say high or low is still the one to check", () => {
    expect(bestGauge([donor], HERE, [{ ...near, percentile: null }])).toMatchObject({ station: "08GA022", percentile: null });
  });
  it("none at all: none", () => expect(bestGauge([], HERE)).toBeNull());
});

describe("(T2207) the days of a water with no gauge", () => {
  const day = (standing: CreekDay["standing"], k: number): CreekDay => ({ day: `2027-01-0${k + 2}`, standing, could: [], rises: false, step: null });
  const shown = (s: readonly CreekDay["standing"][]) => rowsShown(s.map(day)).map((d) => d.standing);
  // MUTATION PIN: a fixed four rows. The lower Squamish ended at "High" on the day before the map's "very high"
  it("go on to the last day the map colours, and never stop before the third", () => {
    expect(shown(["normal", "normal", "above", "above", "much-above", "much-above", null, null])).toEqual(["normal", "normal", "above", "above", "much-above", "much-above"]);
    expect(shown(["normal", "normal", "above", "above", null, null, null, null])).toEqual(["normal", "normal", "above", "above"]);
    expect(shown(["normal", null, null, null, null, null, null, null])).toEqual(["normal", null, null, null]);
    expect(shown(["normal", "normal", null, "above", null, "above", null, null])).toEqual(["normal", "normal", null, "above", null, "above"]);
  });
  const answer = (rows: readonly object[], ok = true) => ({ answer: ok ? { ok: true, value: {} } : { ok: false, why: "no-station" }, rows }) as unknown as PanelAnswer;
  it("say that the app is not sure where gauges with such a forecast make half of a day's answer or more", () => {
    const sure = answer([{ weight: 1 }]), FAR = "The app is not sure of this forecast. It starts far from today's reading.";
    expect(daysDoubt([sure, answer([{ weight: 0.5, far: true }, { weight: 0.5 }])])).toBe(FAR);
    expect(daysDoubt([sure, answer([{ weight: 0.4, far: true }, { weight: 0.6 }])])).toBeNull();
    expect(daysDoubt([sure, answer([{ weight: 1, apart: true }])])).toBe("The app is not sure of this forecast.");
    expect(daysDoubt([sure, answer([{ weight: 1, far: true }], false)])).toBeNull();
  });
});
