import { describe, expect, it } from "vitest";
import { visitSummary, type SummaryRecord } from "./visitSummary";
import { visitTitle, SPOT_PAGE_WORDS } from "./spotPageWords";

const AT = Date.UTC(2026, 10, 28, 14, 30);
const rec: SummaryRecord = {
  visitedAt: AT, flow: { discharge: 42, percentile: 0.2 }, flowBefore: 70,
  weather: { tempC: 6, windKph: 8, pressureHpa: 1012,
             window: { before: { cloudPct: 70, pressureHpa: 1009 }, at: { cloudPct: 80, pressureHpa: 1012 }, after: { cloudPct: 75, pressureHpa: 1013 } } },
  weekRain: [{ date: "a", precipMm: 9 }, { date: "b", precipMm: 4 }, { date: "c", precipMm: 5 }, { date: "d", precipMm: 2 }, { date: "e", precipMm: 0 }, { date: "f", precipMm: 1 }, { date: "g", precipMm: 9 }],
};

describe("visitSummary", () => {
  it("is the flow with its trend and the band's word, then four weather tiles", () => {
    const s = visitSummary(rec);
    expect(s.flow).toEqual({ head: "Flow 42 m³/s", trend: "falling", normal: "normal for late Nov", mark: 0.2, word: s.flow!.word });
    expect(s.flow!.word).toBeTruthy();
    expect(s.tiles.map((t) => [t.top, t.sub])).toEqual([["6°", "80% cloud"], ["10 mm", "3 days"], ["1012", "rising"], ["8", "km/h"]]);
    expect(s.tiles[1]!.said).toBe("Rain over the 3 days before: 10 mm");
  });

  it("(T2036) the air and the wind are the table's own hour, so the box and the table say the same; without one, the visit's reading", () => {
    const hour = { cloudPct: 80, pressureHpa: 1012, tempC: 9, windKph: 11 };
    const tiles = (at: typeof hour | null) => visitSummary({ ...rec, weather: { ...rec.weather!, window: { before: null, at, after: null } } }).tiles;
    expect([tiles(hour)[0]!.said, tiles(hour)[3]!.said, tiles(null)[0]!.said, tiles(null)[3]!.said])
      .toEqual(["Air 9°, 80% cloud", "Wind 11 km/h", "Air 6°", "Wind 8 km/h"]);
  });
  it("says what was not recorded and never fills it in", () => {
    const s = visitSummary({ visitedAt: AT, flow: null, flowBefore: null, weather: null, weekRain: null });
    expect(s.flow).toBeNull();
    expect(s.tiles.map((t) => [t.top, t.sub])).toEqual([["—", "not recorded"], ["—", "not recorded"], ["—", "not recorded"], ["—", "not recorded"]]);
    // one of the three days missing: the tile is not recorded, not a partial sum
    const partial = visitSummary({ ...rec, weekRain: [...rec.weekRain!.slice(0, 6), { date: "g", precipMm: null }] });
    expect(partial.tiles[1]!.top).toBe("—");
    // no yesterday: no trend, the figure stays
    expect(visitSummary({ ...rec, flowBefore: null }).flow!.trend).toBeNull();
  });
});

describe("the page's words", () => {
  it("title a visit on the B.C. clock", () => {
    expect(visitTitle(AT, AT)).toBe("Sat 28 Nov, 7:30");
  });
  it("say the spot's line and the menu's delete in whole", () => {
    const W = SPOT_PAGE_WORDS;
    expect(W.subtitle("Vedder River", "Steelhead", 3)).toBe("Vedder River · Steelhead · 3 visits");
    expect(W.subtitle(null, null, 1)).toBe("1 visit");
    expect(W.menu.deleteDetail(3)).toBe("With its 3 visits and photos");
    expect(W.menu.reportDetail).toBe("Sends only the spot's ID, never its place");
    expect(W.visit.subtitle("Vedder River", 3, 3)).toBe("Vedder River · visit 3 of 3");
    expect(W.visits(20)).toBe("Visits · 20");
    // (T2098)
    expect([W.today, W.rules, W.rulesLabel("Vedder River"), W.rulesLabel(null), W.addVisit, W.visitSaved])
      .toEqual([{ open: "Open today", noon: "Open today until noon", closed: "Closed today" }, "Rules", "Rules, Vedder River", "Rules", "Add a visit", "Visit saved"]);
  });
});

describe("(T1458) the tiles in the reader's units", () => {
  it("Imperial: air in °F, rain in inches, wind in mph; cloud and pressure as they are", () => {
    const s = visitSummary(rec, "imperial");
    expect(s.tiles.map((t) => [t.top, t.sub])).toEqual([["43°", "80% cloud"], ["0.39 in", "3 days"], ["1012", "rising"], ["5", "mph"]]);
    expect([s.tiles[1]!.said, s.tiles[3]!.said]).toEqual(["Rain over the 3 days before: 0.39 in", "Wind 5 mph"]);
    expect(s.flow!.head).toBe("Flow 42 m³/s");
  });
});
