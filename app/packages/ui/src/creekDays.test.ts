import { describe, expect, it } from "vitest";
import type { DonorRow } from "@app/data";
import { bestGauge } from "./creekDays";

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
  it("none at all: none", () => expect(bestGauge([], HERE)).toBeNull());
});
