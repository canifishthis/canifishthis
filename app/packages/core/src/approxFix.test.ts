/** (T723 G5) the rough-fix sentence, whole, and where it does not appear. */
import { describe, expect, it } from "vitest";
import { lostPlaceLine, roughFixLine, roughFixZoom, roughPlaceLine, stillRound } from "./approxFix";

describe("roughFixLine", () => {
  it("says how rough, in metres or kilometres", () => {
    expect(roughFixLine(250)).toBe("Your phone placed you only to about 250 m, so this pin may not be where you are.");
    expect(roughFixLine(3240)).toBe("Your phone placed you only to about 3.2 km, so this pin may not be where you are.");
    expect(roughFixLine(14800)).toBe("Your phone placed you only to about 15 km, so this pin may not be where you are.");
  });
  it("is silent for a good fix, the bar itself, and an unknown accuracy", () => {
    expect([roughFixLine(5), roughFixLine(100), roughFixLine(undefined), roughFixLine(null)]).toEqual([null, null, null, null]);
  });
});

describe("(T1957) a rough place on the map", () => {
  it("says how far, and nothing for a good or unknown fix", () => {
    expect([roughPlaceLine(3000), roughPlaceLine(250), roughPlaceLine(100), roughPlaceLine(undefined)])
      .toEqual(["Your phone placed you only to about 3 km.", "Your phone placed you only to about 250 m.", null, null]);
  });
  it("the whole circle fits across a 320 px phone, whatever the accuracy and latitude", () => {
    for (const [lat, accuracy] of [[49, 150], [49, 3000], [59, 25_000]] as const) {
      const z = roughFixZoom({ lat, accuracy })!;
      const px = accuracy / (78271.51696 * Math.cos((lat * Math.PI) / 180) / 2 ** z);
      expect(px).toBeCloseTo(144, 6);
    }
    expect([roughFixZoom({ lat: 49, accuracy: 100 }), roughFixZoom({ lat: 49 })]).toEqual([null, null]);
  });
});

describe("(T2020) the phone loses its place", () => {
  it("the line says when it was last sure", () => {
    expect(lostPlaceLine(Date.UTC(2026, 11, 25, 21, 14))).toBe("Weak GPS signal. You were here at 2:14 p.m. PT.");
  });
  it("a rough reading says no more than the sure place while that lies within twice its accuracy", () => {
    const sure = { lat: 49.0965, lon: -121.9665 }, north = (km: number, accuracy?: number) => ({ lat: sure.lat + km / 111.32, lon: sure.lon, ...(accuracy ? { accuracy } : {}) });
    expect([stillRound(sure, north(5, 3000)), stillRound(sure, north(6.1, 3000)), stillRound(sure, north(0, 100)), stillRound(sure, north(0))])
      .toEqual([true, false, false, false]);
  });
});
