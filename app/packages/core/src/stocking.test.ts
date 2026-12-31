import { describe, expect, it } from "vitest";
import { parseStockingFeed, STOCKING_FEED_FORMAT, STOCKING_WORDS, stockingFeedRefusal, stockedLakes, stockingOf, type StockingFeed } from "./index";

const LAKE = "wbk:1", LIKELY = "wbk:2";
const RAW = {
  format: STOCKING_FEED_FORMAT, minAppVersion: "0.0.0", checkedAt: "2026-12-24T15:05:00Z", newest: "2026-12-07",
  lakes: {
    [LAKE]: { rows: [
      ["2024-05-02", "KO", "Fry", 5000, 0.4, "2026-12-22"],
      ["2026-12-07", "RB", "Catchable 1yo", 500, 260, "2026-12-08"],
      ["2026-12-07", "RB", "Catchable 1yo", 345, 256, "2026-12-08"],
      ["2026-12-07", "EB", "Yearling", 1200, 14.6, "2026-12-08"],
      ["2026-09-01", "RB", "Yearling", 900, 20, "2026-12-22"],
    ] },
    [LIKELY]: { called: "Allen Meadows", rows: [["2020-03-01", "RB", "Yearling", 10, 9, "2026-12-22"]] },
  },
};
const feed = parseStockingFeed(RAW)!;
const TODAY = new Date(2026, 11, 24);
const of = (item: string | null, on = TODAY, f: StockingFeed | null = feed) => stockingOf(f, item, on);

describe("(T200) the stocked fish of a lake", () => {
  it("says the last day, and one line per kind and size: the trucks of one day are one stocking", () => {
    const s = of(LAKE)!;
    expect(s.last).toBe("Last stocked: Dec 7, 2026");
    expect(s.lastLines.map((l) => l.short)).toEqual(["845 rainbow trout, catchable size", "1,200 brook trout, small"]);
    expect(s.all.map((l) => [l.date, l.name, l.size, l.qty, l.each])).toEqual([
      ["Dec 7, 2026", "Rainbow trout", "Catchable size", "845 fish", "about 260 g each"],
      ["Dec 7, 2026", "Brook trout", "Small", "1,200 fish", "about 15 g each"],
      ["Sep 1, 2026", "Rainbow trout", "Small", "900 fish", "about 20 g each"],
      ["May 2, 2024", "Kokanee", "Very small", "5,000 fish", "under 1 g each"],
    ]);
  });

  it("the badge is the last stocking: how long ago, and the biggest size of that day", () => {
    expect(of(LAKE)!.badge).toEqual({ band: "season", size: "big",
      said: "Dec 7, 2026: 845 rainbow trout, catchable size; 1,200 brook trout, small" });
  });

  it("the calendar: seven years down, twelve months across, a mark only where something was stocked", () => {
    const { years, bands } = of(LAKE)!;
    expect(years.map((y) => y.year)).toEqual(["2026", "2025", "2024", "2023", "2022", "2021", "2020"]);
    expect(years.every((y) => y.marks.length === 12)).toBe(true);
    const marks = years.flatMap((y) => y.marks.flatMap((m, i) => (m ? [[y.year, i + 1, m.band, m.size]] : [])));
    expect(marks).toEqual([["2026", 9, "season", "small"], ["2026", 12, "season", "big"], ["2024", 5, "recent", "tiny"]]);
    expect(bands).toEqual(["season", "recent"]);   // the key explains only the colours on this page
  });

  it("a yearling as big as a catchable trout is one, and counts in one number with them; a common yearling is small", () => {
    const f = parseStockingFeed({ ...RAW, lakes: { [LAKE]: { rows: [
      ["2026-12-07", "RB", "Yearling", 300, 700, "2026-12-08"], ["2026-12-07", "RB", "Catchable 1yo", 200, 256, "2026-12-08"], ["2026-12-07", "RB", "Yearling", 40, 113, "2026-12-08"]] } } })!;
    const s = of(LAKE, TODAY, f)!;
    expect(s.lastLines.map((l) => l.short)).toEqual(["500 rainbow trout, catchable size", "40 rainbow trout, small"]);
    expect([s.badge.size, stockedLakes(f, TODAY)[0]!.size]).toEqual(["big", "big"]);
  });

  it("the weight of each fish follows the Units setting", () => {
    expect(stockingOf(feed, LAKE, TODAY, "imperial")!.all.map((l) => l.each)).toEqual(["about 9 oz each", "about 0.5 oz each", "about 0.7 oz each", "under 0.1 oz each"]);
  });

  it("a stocking ages with the day it is read on, and a new year starts a new row", () => {
    const s = of(LAKE, new Date(2027, 5, 1))!;
    expect(s.years.map((y) => y.year)).toEqual(["2027", "2026", "2025", "2024", "2023", "2022", "2021"]);
    expect(s.badge.band).toBe("year");
  });

  it("in a later year the calendar still goes back to the lake's oldest stocking, and the key names its colour", () => {
    const s = of(LIKELY, new Date(2027, 0, 5))!;
    expect(s.years.map((y) => y.year)).toEqual(["2027", "2026", "2025", "2024", "2023", "2022", "2021", "2020"]);
    expect([s.badge.band, s.bands]).toEqual(["decade", ["decade"]]);
  });

  it("a day to come is not a stocking yet", () => {
    expect(of(LAKE, new Date(2026, 11, 6))!.last).toBe("Last stocked: Sep 1, 2026");
    expect(of(LIKELY, new Date(2020, 1, 1))).toBeNull();
  });

  it("a likely lake says so; a proven one says nothing of it", () => {
    expect(of(LIKELY)!.note).toBe("This is most likely the lake GoFishBC calls Allen Meadows. It is not confirmed.");
    expect(of(LAKE)!.note).toBeNull();
  });

  it("names the source and how new it is, and says when it was checked once that is old", () => {
    const words = "Source: GoFishBC (Freshwater Fisheries Society of BC). Records to Dec 7, 2026. The fish may be gone now.";
    expect(of(LAKE)!.source).toBe(words);
    expect(of(LAKE, new Date(2027, 0, 20))!.source).toBe(`${words} Last checked on Dec 24, 2026.`);
    const evening = parseStockingFeed({ ...RAW, checkedAt: "2026-12-25T04:00:00Z" })!;   // 8 PM of the 24th in B.C.
    expect(of(LAKE, new Date(2027, 0, 20), evening)!.source).toBe(`${words} Last checked on Dec 24, 2026.`);
  });

  it("a lake the feed does not list, no feed and an unnamed water show nothing: never 'not stocked'", () => {
    expect(of("wbk:3")).toBeNull();
    expect(of("constructor")).toBeNull();
    expect(of(null)).toBeNull();
    expect(of(LAKE, TODAY, null)).toBeNull();
  });
});

describe("(T200) the lakes for the Facts map", () => {
  it("each lake by its last stocking, the newest first; a likely one is told apart; a lake with no rows is left out", () => {
    const more = { ...feed, lakes: { ...feed.lakes, "wbk:9": { rows: [] } } };
    expect(stockedLakes(more, TODAY).map(({ item, band, size, likely }) => [item, band, size, likely])).toEqual([
      [LAKE, "season", "big", false], [LIKELY, "decade", "small", true]]);
  });

  it("a day to come is no stocking yet: the lake goes by the one before it, and is left out when that is all it has", () => {
    const lakes = { "wbk:7": { rows: [["2027-05-01", "RB", "Fry", 9, 1, "2026-12-08"], ["2026-12-01", "RB", "Catchable 1yo", 9, 200, "2026-12-08"]] },
                    "wbk:8": { rows: [["2027-05-01", "RB", "Fry", 9, 1, "2026-12-08"]] } } as unknown as StockingFeed["lakes"];
    expect(stockedLakes({ ...feed, lakes }, TODAY).map(({ item, band, size }) => [item, band, size])).toEqual([["wbk:7", "season", "big"]]);
  });

  it("the size is that of the last stocking alone, not of a bigger one before it", () => {
    const lakes = { "wbk:7": { rows: [["2026-12-01", "RB", "Fry", 9, 1, "2026-12-08"], ["2026-10-01", "RB", "Catchable 1yo", 9, 200, "2026-12-08"]] } } as unknown as StockingFeed["lakes"];
    expect(stockedLakes({ ...feed, lakes }, TODAY).map((l) => [l.size, l.counted])).toEqual([["tiny", true]]);
  });

  it("the numbers far out count catchable size in the last 12 months, whatever came after it, and never a lake that is only likely", () => {
    const back = (days: number) => { const d = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() - days); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
    const lake = (...r: [number, string][]) => ({ rows: r.map(([ago, stage]) => [back(ago), "RB", stage, 9, 9, "2026-12-08"]) });
    const lakes = { fryAfterBig: lake([10, "Fry"], [300, "Catchable 2yo"]), day365: lake([365, "Catchable 1yo"]), day366: lake([366, "Catchable 1yo"]),
                    small: lake([10, "Yearling"], [20, "Fry"]), likely: { called: "X", ...lake([10, "Catchable 1yo"]) } } as unknown as StockingFeed["lakes"];
    expect(Object.fromEntries(stockedLakes({ ...feed, lakes }, TODAY).map((l) => [l.item, l.counted]))).toEqual({
      fryAfterBig: true, day365: true, day366: false, small: false, likely: false });
    // (T2125) the big mark's colour is the catchable fish's own time, not the later fry's
    expect(Object.fromEntries(stockedLakes({ ...feed, lakes }, TODAY).map((l) => [l.item, [l.band, l.bigBand]]))).toEqual({
      fryAfterBig: ["season", "year"], day365: ["year", "year"], day366: ["recent", null], small: ["season", null], likely: ["season", null] });
  });
});

describe("(T200) reading the feed", () => {
  const rows = (...r: unknown[]) => ({ ...RAW, lakes: { [LAKE]: { rows: r } } });
  const good = RAW.lakes[LAKE]!.rows[1]!;
  it("a row it cannot read is dropped and counted: an unknown kind or stage, no such day, no fish", () => {
    const f = parseStockingFeed(rows(good, good, good, ["2025-12-07", "XX", "Fry", 5, 1, "2026-12-08"], ["2025-12-07", "RB", "Egg", 5, 1, "2026-12-08"],
                                     ["2025-12-07", "RB", "Fry", 0, 1, "2026-12-08"]))!;
    expect([f.unread, f.lakes[LAKE]!.rows.length]).toEqual([3, 3]);
  });
  it.each([["a later day", ["2026-12-20", "LT", "Fry", 5, 1, "2026-12-21"]], ["the same day", ["2026-12-07", "LT", "Fry", 5, 1, "2026-12-08"]],
           ["no such day", ["2026-02-31", "RB", "Fry", 5, 1, "2026-12-08"]], ["not a row", null]])(
    "an unreadable row that may be the newest (%s) takes its lake out: an older stocking is never called the last", (_why, row) => {
      const f = parseStockingFeed(rows(good, good, row))!;
      expect([f.unread, f.lakes]).toEqual([1, {}]);
    });
  it.each([
    [null, "not an object"], [{ ...RAW, format: "stocking-feed/9" }, "format stocking-feed/9"], [{ ...RAW, checkedAt: "soon" }, "no dates"],
    [{ ...RAW, lakes: [] }, "no lakes"], [{ ...RAW, lakes: { [LAKE]: {} } }, "wbk:1 has no rows"],
    [rows(good, ["x"], ["y"]), "2 of 3 rows unreadable"],
  ])("refuses another shape and says why (%#)", (x, why) => {
    expect(parseStockingFeed(x)).toBeNull();
    expect(stockingFeedRefusal(x)).toBe(`not a readable stocking-feed/1 feed (${why})`);
  });
});

it("(T200) the words of the picture (proposals)", () => {
  const { size, sizeShort, scale, band, title, biggest, all, mapKey, mapLikely, mapCount, mapFar } = STOCKING_WORDS;
  expect({ title, size, sizeShort, scale, band, biggest, all, mapKey, mapLikely, mapCount, mapFar }).toEqual({
    mapKey: "Last stocked:", mapLikely: "Most likely this lake, not confirmed",
    mapCount: "Number of lakes stocked with fish of catchable size in the last 12 months. Tap to zoom in.", mapFar: "Zoom in to see all stocked lakes.",
    title: "Stocked fish",
    size: { big: "Catchable size when stocked", small: "Small when stocked", tiny: "Very small when stocked" },
    sizeShort: { big: "Catchable size", small: "Small", tiny: "Very small" },
    scale: ["Now", "4 months", "1 year", "3 years", "10 years"],
    band: { season: "Last 4 months", year: "4–12 months ago", recent: "1–3 years ago", decade: "3–10 years ago", old: "Over 10 years ago" },
    biggest: "The fish shows the biggest size stocked.", all: "Show dates and numbers",
  });
  // (T2123, owner 2026-12-28)
  expect([STOCKING_WORDS.hide, STOCKING_WORDS.showAll(54)]).toEqual(["Hide dates and numbers", "Show all 54"]);
});
