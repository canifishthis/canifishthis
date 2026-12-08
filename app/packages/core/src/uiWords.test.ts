import { describe, expect, it } from "vitest";
import { MAP_CREDIT_LINE_WORDS, WEB_CREDIT_LINE_WORDS, mapCreditLine, SPLASH_WORDS, splashLineFor } from "./uiWords";

describe("the splash line (T244, owner 2026-10-29)", () => {
  it("is short, and no line promises fish", () => {
    expect(SPLASH_WORDS.lines.filter((l) => [...l].length > 30)).toEqual([]);
    expect(SPLASH_WORDS.lines.filter((l) => /biting|catch|fish are|bite/i.test(l))).toEqual([]);
  });
  it("one line per seed, wrapping, and a bad seed gives the first", () => {
    const n = SPLASH_WORDS.lines.length;
    expect([splashLineFor(0), splashLineFor(n), splashLineFor(-1), splashLineFor(Number.NaN)])
      .toEqual([SPLASH_WORDS.lines[0], SPLASH_WORDS.lines[0], SPLASH_WORDS.lines[1], SPLASH_WORDS.lines[0]]);
  });
});

describe("the map's printed credit line (T1435, owner 2026-12-06)", () => {
  it("says, whole, who is credited: Mapbox and OpenStreetMap, Maxar on satellite, and the Province", () => {
    expect(mapCreditLine(false)).toBe("© Mapbox © OpenStreetMap · Province of BC");
    expect(mapCreditLine(true)).toBe("© Mapbox © OpenStreetMap © Maxar · Province of BC");
    expect(Object.keys(MAP_CREDIT_LINE_WORDS)).toEqual(["streets", "satellite"]);
  });
});

describe("the web map's printed credit words (T1462, owner 2026-12-07 pick C)", () => {
  it("says, whole, OpenStreetMap contributors and the Province, with no Mapbox on the web", () => {
    expect(WEB_CREDIT_LINE_WORDS).toBe("© OpenStreetMap contributors · Province of BC");
  });
});
