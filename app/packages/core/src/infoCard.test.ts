/**
 * (T1332 stage C) The Info card's tiles, fish list and "More about" fold, each finished string pinned whole (AGENTS 33).
 * The waters are literals shaped as the release holds them (the looks page's Brewster Lake, Mosquito Lake, Englishman
 * River, Cowichan River, Anderson Creek: 0.10.0 water facts), never read from a release.
 */
import { describe, expect, it } from "vitest";
import { OPEN, type SheetKey } from "./regs/sheetKey";
import type { SheetVM } from "./regs/model";
import { factsFishKey, fishSeen, withFishSheets, infoNoun, infoTiles, moreAbout, surveyReportUrl, type InfoWater } from "./infoCard";
import { lakeLeavesBc } from "./borderLakes";
import type { WaterFactsOf } from "./waterFacts";

/** A water with no facts in any table; a test fills the ones it needs. */
function facts(over: Partial<WaterFactsOf> = {}): WaterFactsOf {
  return { species: [], reach: null, falls: [], dams: [], rapids: [], stream: null, stream_lakes: [], lake: null,
           access: null, access_osm: null, falls_osm: [], fishways: [], access_points: [], park_near: null, ...over };
}
const lakeRow = (o: Partial<NonNullable<WaterFactsOf["lake"]>>): NonNullable<WaterFactsOf["lake"]> => ({
  max_depth: null, max_depth_source: null, max_depth_year: null, mean_depth: null, mean_depth_year: null, secchi: null,
  secchi_year: null, shoal_pct: null, shoal_year: null, elevation: null, shoreline: null, survey_report: null, ...o });
const streamRow = (o: Partial<NonNullable<WaterFactsOf["stream"]>>): NonNullable<WaterFactsOf["stream"]> => ({
  size_word: null, order: null, length: null, drainage: null, mouth_elev: null, source_rise: null, aug_temp_mouth: null,
  aug_temp_warmest: null, ...o });

const BREWSTER: InfoWater = {
  kind: "lake", areaHa: 500,
  facts: facts({
    lake: lakeRow({ max_depth: 56.4, max_depth_source: "survey", max_depth_year: 1960, mean_depth: 24.5, mean_depth_year: 1960,
                    secchi: 9, secchi_year: 1978, shoal_pct: 6, shoal_year: 1978, elevation: 187, shoreline: 16.8,
                    survey_report: 1234 }),
    access: { launches: 3, launch_type: "gravel", road: "2wd", camp_sites: 40, park_camping: null, dock: null },
    species: [{ sp: "KO", last_year: 2016, spawn: false }, { sp: "DV", last_year: 2016, spawn: false },
              { sp: "RB", last_year: 2016, spawn: false }, { sp: "CT", last_year: 2016, spawn: false }],
  }),
};

const ENGLISHMAN: InfoWater = {
  kind: "stream", areaHa: null,
  facts: facts({
    stream: streamRow({ size_word: "small river", length: 39.9, drainage: 320, mouth_elev: 1, source_rise: 1633,
                        aug_temp_mouth: 16.8, aug_temp_warmest: 0 }),
    reach: { salmon: "lower", salmon_km: 16.1, salmon_dam_below: false, steelhead: "lower", steelhead_km: 33.6,
             steelhead_dam_below: false },
  }),
};

const words = (w: InfoWater) => infoTiles(w)!.tiles.map((t) => [t.question, t.answer, t.sub, t.modelled]);

describe("info tiles (B+A)", () => {
  it("a surveyed lake with Rec Sites access: the six tiles in the owner's order, and whose access it is", () => {
    const t = infoTiles(BREWSTER)!;
    expect(words(BREWSTER)).toEqual([
      ["Deepest", "56 m", "measured 1960", false],
      ["Size", "500 ha", "1,236 acres", false],
      ["See down to", "9 m", "clear · 1978", false],
      ["Boat launch", "3 public", "gravel", false],
      ["Road", "2WD", "a normal car is fine", false],
      ["Camping", "40 sites", "rec site", false],
    ]);
    expect(t.caption).toBe("The app shows boat launches, road access and camping at public sites only. The sites come from BC Recreation Sites and Trails.");
    expect(t.tiles[0]!.label).toBe("Deepest. 56 m. Measured 1960.");
  });

  it("Rec Sites and OpenStreetMap launches add up, the best surface wins, and the OSM credit is said", () => {
    const t = infoTiles({ kind: "lake", areaHa: 604, facts: facts({
      lake: lakeRow({ max_depth: 62, max_depth_year: 1984, max_depth_source: "survey" }),
      access: { launches: 1, launch_type: "gravel", road: null, camp_sites: 11, park_camping: null, dock: null },
      access_osm: { launches: 2, launch_type: "concrete", marina: null, dock: true },
    }) })!;
    expect(t.tiles.map((x) => [x.question, x.answer, x.sub, x.osm])).toEqual([
      ["Deepest", "62 m", "measured 1984", false],
      ["Size", "604 ha", "1,493 acres", false],
      ["Boat launch", "3 public", "concrete · dock too · †", true],
      ["Camping", "11 sites", "rec site", false],
    ]);
    expect(t.caption).toBe("The app shows boat launches and camping at public sites only. The sites come from BC Recreation Sites and Trails. † © OpenStreetMap contributors.");
  });

  // MUTATION: leave `leavesBc` out of the size or the shoreline -> Osoyoos Lake is 1,500 ha, though a third of it lies in Washington
  it("(T2136) a lake that goes on outside B.C.: its size and shoreline say in B.C.", () => {
    const lake = { kind: "lake", areaHa: 1500, facts: { ...facts({ lake: lakeRow({ shoreline: 38.4 }) }), leavesBc: true } };
    expect(infoTiles(lake)!.tiles.map((x) => [x.question, x.answer, x.sub])).toEqual([["Size", "1,500 ha", "in B.C. · 3,707 acres"]]);
    expect(moreAbout(lake)!.summary).toBe("shoreline 38.4 km in B.C.");
    expect(lakeLeavesBc("wbk:328961724")).toBe(true);
    expect(lakeLeavesBc("wbk:329314200")).toBe(false);
  });

  it("a depth from the chart says so; a BC Parks campground with no site count; a shallow lake keeps its decimal", () => {
    expect(words({ kind: "lake", areaHa: null, facts: facts({
      lake: lakeRow({ max_depth: 7.4, max_depth_source: "chart", secchi: 3.25, secchi_year: 1990 }),
      access: { launches: null, launch_type: null, road: "trail_or_boat", camp_sites: null, park_camping: true, dock: null },
    }) })).toEqual([
      ["Deepest", "7.4 m", "deepest chart line", false],
      ["See down to", "3.3 m", "fairly clear · 1990", false],
      ["Recreation site", "Trail or boat", "a road may reach the water in other places", false],
      ["Camping", "In a BC Park with camping", null, false],
    ]);
    expect(infoTiles({ kind: "lake", areaHa: null, facts: facts({
      access: { launches: null, launch_type: null, road: null, camp_sites: 12, park_camping: true, dock: null } }) })!.caption)
      .toBe("The app shows camping at public sites only. The sites come from BC Recreation Sites and Trails and BC Parks.");
    // (T1354) Rec Sites camp sites beside a camping park: the park is near, not a campground
    expect(words({ kind: "lake", areaHa: null, facts: facts({
      access: { launches: null, launch_type: null, road: null, camp_sites: 12, park_camping: true, dock: null } }) }))
      .toEqual([["Camping", "12 sites", "rec site and BC Park", false]]);
    // (T1939) the park is only near the water: the page does not say "In", and a rec site's own camp sites stay the rec site's
    const near = (sites: number | null, name: string | null = null) => words({ kind: "lake", areaHa: null, facts: facts({
      access: { launches: null, launch_type: null, road: null, camp_sites: sites, park_camping: false, dock: null }, park_near: name ? { name } : null }) });
    expect([near(null), near(12)]).toEqual([[["Camping", "Near a BC Park with camping", null, false]], [["Camping", "12 sites", "rec site", false]]]);
    // the park by its name, where the release has it ("We want name in 1.1.0")
    expect([near(null, "Indian Arm Park"), near(12, "Indian Arm Park")])
      .toEqual([[["Camping", "Near Indian Arm Park, which has camping", null, false]], [["Camping", "12 sites", "rec site", false]]]);
  });

  it("a stream: size and main-stem length, August water ESTIMATE, the sea-run reach (R3), and the reach's note", () => {
    const t = infoTiles(ENGLISHMAN)!;
    expect(words(ENGLISHMAN)).toEqual([
      ["Length", "40 km", "Small river", false],
      ["Water in August", "17 °C", "at the mouth", true],
      ["Steelhead go up", "Up to 33.6 km", "salmon up to 16.1 km", true],
    ]);
    expect(t.caption).toBe("The app's fish map comes from known barriers. The fish map is not a count of fish.");
    expect(t.tiles[1]!.label).toBe("Water in August. 17 °C. At the mouth. Estimate.");
  });

  // MUTATION: drop `outsideKm` -> "198 km" with no "in B.C." and a km counted from the border, beside a part that starts at km 199.4
  it("(T1869) a river whose mouth is outside B.C.: its length says in B.C., every km counts from the real mouth", () => {
    const f = { ...facts({ stream: streamRow({ size_word: "large river", length: 198.2 }), rapids: [{ km: 10.2, name: "Red Rapids" }],
      reach: { salmon: "lower", salmon_km: 3.1, salmon_dam_below: false, steelhead: "lower", steelhead_km: 5, steelhead_dam_below: false } }), outsideKm: 44.8 };
    expect(words({ kind: "stream", areaHa: null, facts: f })).toEqual([
      ["Length", "198 km", "in B.C. · Large river", false],
      ["Steelhead go up", "Up to 49.8 km", "salmon up to 47.9 km", true],
    ]);
    expect(infoTiles({ kind: "stream", areaHa: null, facts: f }, "imperial")!.tiles[0]!.sub).toBe("in B.C. · Large river");
    expect(moreAbout({ kind: "stream", areaHa: null, facts: f })!.rows.map((r) => [r.label, r.value, r.sub])).toEqual([["Rapids", "Red Rapids", "55 km from the mouth"]]);
  });

  // MUTATION: say "at the mouth" there -> the Similkameen's height at the border is given as its height at the Okanogan
  it("(T1931) a river whose mouth is outside B.C.: the August water and the height are said at the B.C. border", () => {
    const f = { ...facts({ stream: streamRow({ size_word: "large river", length: 198.2, aug_temp_mouth: 18.6, aug_temp_warmest: 2.2,
                                               mouth_elev: 350, source_rise: 1500 }) }), outsideKm: 44.8 };
    expect(words({ kind: "stream", areaHa: null, facts: f })).toEqual([
      ["Length", "198 km", "in B.C. · Large river", false], ["Water in August", "19 °C", "at the B.C. border · warmest 21 °C", true]]);
    expect(moreAbout({ kind: "stream", areaHa: null, facts: f })!.rows.map((r) => [r.label, r.value, r.sub])).toEqual([
      ["Elevation", "350 m · 1,148 ft at the B.C. border", "1,850 m · 6,070 ft at the source"]]);
  });

  it("a short creek keeps its decimal; a warmer reach upstream is said; a dam below the limit is said", () => {
    const t = infoTiles({ kind: "stream", areaHa: null, facts: facts({
      stream: streamRow({ size_word: "creek", length: 7.3, aug_temp_mouth: 14.6, aug_temp_warmest: 2.2 }),
      reach: { salmon: "whole", salmon_km: null, salmon_dam_below: true, steelhead: "whole", steelhead_km: null,
               steelhead_dam_below: true },
    }) })!;
    expect(t.tiles.map((x) => [x.answer, x.sub])).toEqual([
      ["7.3 km", "Creek"], ["15 °C", "at the mouth · warmest 17 °C"], ["Whole creek", "salmon and steelhead"]]);
    expect(t.caption).toBe("There is a dam on this creek. Fish may not get past the dam. The app's fish map does not include dams.");
  });

  it("absent is nothing (AGENTS 32): no tile for a fact the data does not hold, null for no facts at all", () => {
    expect(infoTiles({ kind: "stream", areaHa: null, facts: null })).toBeNull();
    expect(infoTiles({ kind: "stream", areaHa: null, facts: facts() })).toBeNull();
    expect(infoTiles({ kind: "wetland", areaHa: 12, facts: facts() })).toBeNull();
    // a lake no survey and no access names: its area alone (core ships it)
    expect(words({ kind: "lake", areaHa: 12.4, facts: null })).toEqual([["Size", "12 ha", "31 acres", false]]);
    // a stream with a length but no size word: the length answers
    expect(words({ kind: "stream", areaHa: null, facts: facts({ stream: streamRow({ length: 125.4 }) }) }))
      .toEqual([["Length", "125 km", null, false]]);
  });
});

describe("fish seen here", () => {
  it("the contract's species order, DV as one fish, salmon in the list, the caption whole", () => {
    const f = fishSeen([
      { sp: "CM", last_year: 1999, spawn: true }, { sp: "ST", last_year: 2014, spawn: false },
      { sp: "DV", last_year: null, spawn: false }, { sp: "RB", last_year: 2018, spawn: false },
      { sp: "CH", last_year: 2001, spawn: true },
    ])!;
    expect(f.rows.map((r) => [r.code, r.name, r.lastYear, r.spawning])).toEqual([
      ["RB", "Rainbow trout", 2018, false], ["ST", "Steelhead", 2014, false], ["DV", "Dolly Varden / bull trout", null, false],
      ["CH", "Chinook salmon", 2001, true], ["CM", "Chum salmon", 1999, true],
    ]);
    expect([f.title, f.head, f.lastSeen, f.spawningTag]).toEqual(["Fish seen here", "Fish", "last seen", "spawning"]);
    expect(f.caption).toBe("Seen in Known BC Fish Observations. A fish not listed may still be here.");
    expect(f.rows.map((r) => r.label)).toEqual([
      "Rainbow trout. Last seen 2018.", "Steelhead. Last seen 2014.", "Dolly Varden / bull trout.",
      "Chinook salmon. Last seen 2001. Seen spawning.", "Chum salmon. Last seen 1999. Seen spawning.",
    ]);
  });

  it("no fish listed: no list at all (never \"none\")", () => {
    expect(fishSeen([])).toBeNull();
    // (T2139) MUTATION: ask with every fish -> a creek with kokanee alone says "Not sure" of salmon
    const none = { salmon: "none", salmon_km: null, salmon_dam_below: false, steelhead: "none", steelhead_km: null, steelhead_dam_below: false } as const;
    const seen = (sp: "CO" | "ST" | "KO") => fishSeen([{ sp, last_year: 2015, spawn: false }], none, "creek")!.caption;
    expect(seen("CO")).toBe(`Not sure: salmon may not get up this creek. ${fishSeen([{ sp: "CO", last_year: 2015, spawn: false }])!.caption}`);
    expect(seen("ST")).toMatch(/^Not sure: steelhead may not get up this creek\. /);
    expect(seen("KO")).not.toContain("Not sure");
    expect(fishSeen(null)).toBeNull();
  });
});

describe("(T1397) depth in the reader's one unit, never both", () => {
  it("feet: the Deepest and See down to tiles and the average depth say feet alone; the year and band follow", () => {
    expect(infoTiles(BREWSTER, "imperial")!.tiles.slice(0, 3).map((t) => [t.question, t.answer, t.sub])).toEqual([
      ["Deepest", "185 ft", "measured 1960"], ["Size", "500 ha", "1,236 acres"], ["See down to", "30 ft", "clear · 1978"]]);
    expect(infoTiles(BREWSTER, "imperial")!.tiles[0]!.label).toBe("Deepest. 185 ft. Measured 1960.");
    const m = moreAbout(BREWSTER, "imperial")!;
    expect(m.summary).toBe("Average 80 ft · shoal 6% · elevation 614 ft · shoreline 10 mi · survey report");
    expect(m.rows[0]!.value).toBe("80 ft");
  });
  it("(T1458) Imperial: a river's length in miles and its August water in °F", () => {
    const t = infoTiles({ kind: "stream", areaHa: null, facts: facts({
      stream: streamRow({ size_word: "creek", length: 7.3, aug_temp_mouth: 14.6, aug_temp_warmest: 2.2 }) }) }, "imperial")!;
    expect(t.tiles.map((x) => [x.answer, x.sub])).toEqual([["4.5 mi", "Creek"], ["59 °F", "at the mouth · warmest 63 °F"]]);
  });
  it("(T1687) Imperial: a river's drainage area in square miles, its heights in metres and feet as a lake's", () => {
    const river = { kind: "stream", areaHa: null, facts: facts({ stream: streamRow({ drainage: 1234, mouth_elev: 10, source_rise: 990 }) }) } as const;
    const rows = (u?: "imperial") => moreAbout(river, u)!.rows.filter((r) => r.key === "drainage" || r.key === "elevation").map((r) => [r.value, r.sub]);
    expect(rows("imperial")).toEqual([["480 sq mi", null], ["10 m · 33 ft at the mouth", "1,000 m · 3,281 ft at the source"]]);
    expect(rows()).toEqual([["1,200 km²", null], ["10 m · 33 ft at the mouth", "1,000 m · 3,281 ft at the source"]]);
    expect([moreAbout(river, "imperial")!.summary, moreAbout(river)!.summary]).toEqual([
      "Drains 480 sq mi · 33 ft to 3,281 ft", "Drains 1,200 km² · 10 m to 1,000 m"]);
  });
  it("no unit given reads as metres", () => {
    expect(infoTiles(BREWSTER)!.tiles[0]!.answer).toBe("56 m");
    expect(moreAbout(BREWSTER)!.rows[0]!.value).toBe("25 m");
  });
});

describe("more about this water (rank 4)", () => {
  it("a lake: average depth, shoal, elevation, shoreline, the survey report; each with its year; the one-line summary", () => {
    const m = moreAbout(BREWSTER)!;
    expect(m.title).toBe("More about this lake");
    expect(m.summary).toBe("Average 25 m · shoal 6% · elevation 187 m · shoreline 16.8 km · survey report");
    expect(m.rows.map((r) => [r.label, r.value, r.sub, r.url])).toEqual([
      ["Average depth", "25 m", "1960 survey", null],
      ["Shallow shoal", "6% of the lake", "1978 survey", null],
      ["Elevation", "187 m · 614 ft", null, null],
      ["Shoreline", "16.8 km", null, null],
      ["Lake survey report", null, null, "http://a100.gov.bc.ca/pub/acat/public/viewReport.do?reportId=1234"],
    ]);
  });

  it("a stream: drainage, elevation mouth → source, named rapids", () => {
    const m = moreAbout({ kind: "stream", areaHa: null, facts: facts({
      stream: streamRow({ size_word: "river", drainage: 1200, mouth_elev: 1, source_rise: 163 }),
      rapids: [{ km: 12.3, name: "Holt Creek Rapids" }],
    }) })!;
    expect(m.title).toBe("More about this river");
    expect(m.summary).toBe("Drains 1,200 km² · 1 m to 164 m · 1 named rapids");
    expect(m.rows.map((r) => [r.label, r.value, r.sub])).toEqual([
      ["Drainage area", "1,200 km²", null],
      ["Elevation", "1 m · 3 ft at the mouth", "164 m · 538 ft at the source"],
      ["Rapids", "Holt Creek Rapids", "12.3 km from the mouth"],
    ]);
  });

  it("(T1354) a possibly private point is in no tile: one line before the OSM credit; alone, the caption alone", () => {
    const point = (kind: "launch" | "marina", lon: number) =>
      ({ kind, lon, lat: 50, name: null, source: "osm" as const, camp_sites: null, possibly_private: true });
    const t = infoTiles({ kind: "lake", areaHa: 500, facts: facts({
      access: { launches: 3, launch_type: "gravel", road: null, camp_sites: null, park_camping: null, dock: null },
      access_points: [point("launch", -125.1), point("launch", -125.2), point("marina", -125.3)] }) })!;
    expect(t.tiles.map((x) => [x.question, x.answer, x.sub, x.osm])).toEqual([
      ["Size", "500 ha", "1,236 acres", false],
      ["Boat launch", "3 public", "gravel", false],
    ]);
    expect(t.caption).toBe("The app shows boat launches at public sites only. The sites come from BC Recreation Sites and Trails. 2 boat launches and 1 marina here may be private. "
      + "Each one is next to private land. † © OpenStreetMap contributors.");
    expect(infoTiles({ kind: "stream", areaHa: null, facts: facts({ access_points: [point("launch", -125.1)] }) }))
      .toEqual({ tiles: [], caption: "A boat launch here may be private. The boat launch is next to private land. † © OpenStreetMap contributors." });
  });

  it("a dock or marina with no launch tile is not lost: it is a row, OSM-credited", () => {
    const m = moreAbout({ kind: "lake", areaHa: 40, facts: facts({
      access_osm: { launches: null, launch_type: null, marina: true, dock: true } }) })!;
    expect(m.rows.map((r) => [r.label, r.value, r.osm])).toEqual([["Public dock", "Yes †", true], ["Public marina", "Yes †", true]]);
    expect(m.summary).toBe("public dock · public marina † © OpenStreetMap contributors.");
  });

  it("small drainages keep two figures; nothing held is no fold", () => {
    const m = moreAbout({ kind: "stream", areaHa: null, facts: facts({ stream: streamRow({ drainage: 0.47 }) }) })!;
    expect(m.rows[0]!.value).toBe("0.47 km²");
    expect(m.title).toBe("More about this stream");
    expect(moreAbout({ kind: "lake", areaHa: 40, facts: facts() })).toBeNull();
    expect(moreAbout({ kind: "lake", areaHa: 40, facts: null })).toBeNull();
  });
});

describe("the water's noun", () => {
  it("from the size word; a lake is a lake; no size word: stream", () => {
    expect([infoNoun("stream", streamRow({ size_word: "large creek" })), infoNoun("stream", streamRow({ size_word: "small river" })),
            infoNoun("lake", null), infoNoun("stream", null)]).toEqual(["creek", "river", "lake", "stream"]);
    expect(surveyReportUrl(7)).toBe("http://a100.gov.bc.ca/pub/acat/public/viewReport.do?reportId=7");
  });
});

describe("(T1557) the key a fish row opens, read from the page's sheets", () => {
  const vm = (key: SheetKey, tabs?: SheetVM["tabs"]): SheetVM => ({ key, title: "t", sub: null, blocks: [], ...(tabs ? { tabs } : {}) });
  // the page's `sheet`, as `speciesSheet` answers `sp:<code>`: a trout row's sheet names its own Identification key on its tabs
  const tabs = (id: SheetKey, src: SheetKey): SheetVM["tabs"] => [{ label: "Identification", open: id, on: true }, { label: "Sources", open: src, on: false }];
  const sheet = (k: SheetKey): SheetVM | null => ({
    "sp:RB": vm("sp:RB", tabs(OPEN.troutLooks("RB"), OPEN.troutRow("RB"))),
    "sp:CH": vm("sp:CH", tabs(OPEN.salmonLooks("CH"), OPEN.salmonRow("CH"))),
    "sp:YP": vm("sp:YP"),
  } as Record<string, SheetVM>)[k] ?? null;
  it("is the key the Rules row's picture opens, never a key of its own", () => {
    expect(factsFishKey(sheet, "RB")).toBe(OPEN.troutLooks("RB"));
    expect(factsFishKey(sheet, "CH")).toBe(OPEN.salmonLooks("CH"));
  });
  it("a sheet with no tabs is opened by the picture key; a fish the page cannot open has none", () => {
    expect(factsFishKey(sheet, "YP")).toBe("sp:YP");
    expect(factsFishKey(sheet, "BB")).toBeNull();
  });
  it("withFishSheets sets each row's key; no sheets read yet: no row opens", () => {
    const f = fishSeen([{ sp: "RB", last_year: 2016, spawn: false }, { sp: "BB", last_year: 2010, spawn: false }])!;
    expect(f.rows.map((r) => r.open)).toEqual([null, null]);
    expect(withFishSheets(f, sheet).rows.map((r) => r.open)).toEqual([OPEN.troutLooks("RB"), null]);
    expect(withFishSheets(f, null)).toBe(f);
  });
});
