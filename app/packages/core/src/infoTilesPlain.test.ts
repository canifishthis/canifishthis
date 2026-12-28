/**
 * (T1401, owner 2026-12-04 "A: plain names, tight boxes") The Facts tiles' plain words: the Secchi depth as a band
 * ("cloudy" under 2 m, "fairly clear" 2 to 5 m, "clear" over 5 m), what each road class means, the camping line, and the
 * ESTIMATE tag word. Each finished string is pinned whole (AGENTS 33).
 */
import { describe, expect, it } from "vitest";
import { INFO_CARD_WORDS } from "./infoWords";
import { infoTiles, type InfoWater } from "./infoCard";
import type { WaterFactsOf } from "./waterFacts";

const facts = (over: Partial<WaterFactsOf>): WaterFactsOf =>
  ({ species: [], reach: null, falls: [], dams: [], rapids: [], stream: null, stream_lakes: [], lake: null, access: null,
     access_osm: null, falls_osm: [], fishways: [], access_points: [], park_near: null, ...over });
const lake = (secchi: number | null, year: number | null): InfoWater => ({
  kind: "lake", areaHa: null,
  facts: facts({ lake: { max_depth: null, max_depth_source: null, max_depth_year: null, mean_depth: null, mean_depth_year: null,
                         secchi, secchi_year: year, shoal_pct: null, shoal_year: null, elevation: null, shoreline: null,
                         survey_report: null } as never }),
});
const clear = (m: number, y: number | null = 1987) => infoTiles(lake(m, y))!.tiles[0]!;
const road = (r: "2wd" | "4wd" | "trail_or_boat"): InfoWater => ({
  kind: "lake", areaHa: null,
  facts: facts({ access: { launches: 0, launch_type: null, road: r, camp_sites: 0, park_camping: null, dock: null } as never }),
});

describe("the Facts tiles' plain words", () => {
  it("the labels are plain names, not questions", () => {
    expect(INFO_CARD_WORDS.tiles).toMatchObject({ deep: "Deepest", big: "Size", clear: "See down to", launch: "Boat launch",
      road: "Road", camping: "Camping", august: "Water in August", seaRun: "Salmon go up", seaRunSteelhead: "Steelhead go up" });
  });
  it("clarity: a band, then its year (the depth itself is in the one unit, T1397)", () => {
    expect([1.5, 2, 3.3, 5, 5.1, 9].map((m) => clear(m).sub)).toEqual([
      "cloudy · 1987", "fairly clear · 1987", "fairly clear · 1987", "fairly clear · 1987", "clear · 1987", "clear · 1987"]);
    expect(clear(4, null).sub).toBe("fairly clear");
    expect([1.5, 3.3, 9].map((m) => infoTiles(lake(m, 1987), "imperial")!.tiles[0]!.answer)).toEqual(["5 ft", "11 ft", "30 ft"]);
    expect([1.5, 3.3, 9].map((m) => clear(m).answer)).toEqual(["1.5 m", "3.3 m", "9 m"]);
  });
  it("each road class says what it means", () => {
    expect((["2wd", "4wd", "trail_or_boat"] as const).map((r) => infoTiles(road(r))!.tiles[0]!).map((t) => [t.question, t.answer, t.sub])).toEqual([
      ["Road", "2WD", "a normal car is fine"], ["Road", "4WD", "you need a 4WD truck"],
      // (T1846) the record is about one recreation site, never the whole water
      ["Recreation site", "Trail or boat", "a road may reach the water in other places"]]);
  });
  it("the estimate tag word, in the tag and the screen reader's line", () => {
    expect(INFO_CARD_WORDS.modelled).toBe("Estimate");
    expect(INFO_CARD_WORDS.tileLabel("Water in August", "17 °C", "at the mouth", true)).toBe("Water in August. 17 °C. At the mouth. Estimate.");
  });
});
