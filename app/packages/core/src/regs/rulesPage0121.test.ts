// (0.12.1 Rules page picks: T1494 T1496 T1512 T1513 T1514) each new word as the angler reads it, the whole string (rule 33)
import { describe, expect, it } from "vitest";
import { LOCAL_WORDS, SPECIES_SHEET, WORDS, answerMark } from "./words";
import { LocalClosureUnnamed, levelOf, localClosureLine } from "./banner";
import { INSEASON_WORDS } from "../inseason";
import { placeRowsFor, saidOnce } from "../salmon";
import { setFailureSink } from "../failure";
import type { RuleView } from "./inputs";

const QUOTE = "Boating, swimming, and fishing are prohibited in Lost Lagoon.";
const lagoon = (cited: object | null, rank = -1) => ({
  key: "r2:lost_lagoon_local@2-8::lost_lagoon_local.r1", rank,
  export: { prov: { entry_name: "Lost Lagoon" } },
  facts: cited ? { cited } : {},
}) as unknown as RuleView;

describe("T1494: the first tab", () => {
  it("is one short word, so the four tabs fit one line", () => {
    expect([WORDS.TAB_KEEP, WORDS.TAB_GEAR, WORDS.TAB_METHODS, WORDS.TAB_LICENCE]).toEqual(["Keep", "Gear", "Methods", "Licence"]);
  });
  it("the day line says the picked day once", () => {
    expect([WORDS.DAY_LINE("Today", "Dec 10"), WORDS.DAY_LINE("Fri", "Oct 10")]).toEqual(["Today, Dec 10", "Fri, Oct 10"]);
  });
});

describe("T1512: a local authority's closure is told as itself", () => {
  it("names the board and quotes it; the tag and the level are its own", () => {
    expect(LOCAL_WORDS.PLACE.city_park.CLOSES("Vancouver Park Board", "Lost Lagoon", QUOTE))
      .toBe("The Vancouver Park Board closes Lost Lagoon: “Boating, swimming, and fishing are prohibited in Lost Lagoon.”");
    expect([LOCAL_WORDS.TAG, LOCAL_WORDS.PLACE.city_park.LEVEL]).toEqual(["Local rule", "City park"]);
  });
  it("the banner's line and level for a cited closure; never the Synopsis's row nor Federal / parks", () => {
    const r = lagoon({ link: "StanleyParkVan.com", url: "https://stanleyparkvan.com/x", quote: QUOTE, body: "Vancouver Park Board" });
    const line = localClosureLine(r)!;
    expect(line).toBe("The Vancouver Park Board closes Lost Lagoon: “Boating, swimming, and fishing are prohibited in Lost Lagoon.”");
    expect(line).not.toMatch(/Synopsis/);
    expect(levelOf(r)).toBe("City park");
    expect([localClosureLine(lagoon(null)), levelOf(lagoon(null))]).toEqual([null, "Federal / parks"]);
  });
  it("(T1720) a drinking-water supply area says its own words, never a city park's", () => {
    const r = { ...lagoon({ link: "metrovancouver.org", url: "https://metrovancouver.org/x", body: "Greater Vancouver Water District",
                            quote: "A person must not fish in the water supply areas.", place: "water_supply" }),
                export: { prov: { entry_name: "Capilano Water Supply Area" } } } as unknown as RuleView;
    expect([levelOf(r), localClosureLine(r)]).toEqual(["Drinking water area",
      "The Greater Vancouver Water District closes the Capilano Water Supply Area: “A person must not fish in the water supply areas.”"]);
  });
  it("(T1723) one drinking-water lake is named without \"the\", and a nature sanctuary says its own words", () => {
    const at = (body: string, name: string, quote: string, place: "water_supply" | "nature_sanctuary"): RuleView =>
      ({ ...lagoon({ link: "example.org", url: "https://example.org/x", body, quote, place }), export: { prov: { entry_name: name } } } as unknown as RuleView);
    const lake = at("Test Village", "Test Lake", "Fishing is prohibited in Village reservoirs.", "water_supply");
    expect([levelOf(lake), localClosureLine(lake)]).toEqual(["Drinking water area",
      "The Test Village closes Test Lake: “Fishing is prohibited in Village reservoirs.”"]);
    const marsh = at("Test Nature Sanctuary", "Test Lake", "NO FISHING", "nature_sanctuary");
    expect([levelOf(marsh), localClosureLine(marsh)]).toEqual(["Nature sanctuary", "The Test Nature Sanctuary closes Test Lake: “NO FISHING”"]);
  });
  it("(T1722) a National Wildlife Area says its own words and names who runs it", () => {
    const r = { ...lagoon({ link: "gazette.gc.ca", url: "https://gazette.gc.ca/x", body: "Canadian Wildlife Service",
                            quote: "no person shall … fish", place: "wildlife_area" }),
                export: { prov: { entry_name: "Columbia National Wildlife Area" } } } as unknown as RuleView;
    expect([levelOf(r), localClosureLine(r)]).toEqual(["National Wildlife Area",
      "The Canadian Wildlife Service closes the Columbia National Wildlife Area: “no person shall … fish”"]);
  });
  it("(T1722) \"the\" stands before a named Area, with or without its unit in brackets, never before a lake's own name", () => {
    const say = (kind: "water_supply" | "wildlife_area", water: string) => LOCAL_WORDS.PLACE[kind].CLOSES("Water District", water, "No fishing.");
    expect([say("water_supply", "Capilano Water Supply Area"), say("wildlife_area", "Columbia National Wildlife Area"),
            say("wildlife_area", "Qualicum National Wildlife Area (Nanoose Bay)"), say("water_supply", "Cornett Lakes")]).toEqual([
      "The Water District closes the Capilano Water Supply Area: “No fishing.”",
      "The Water District closes the Columbia National Wildlife Area: “No fishing.”",
      "The Water District closes the Qualicum National Wildlife Area (Nanoose Bay): “No fishing.”",
      "The Water District closes Cornett Lakes: “No fishing.”"]);
  });
  it("a release without the authority's name (built before T1512): null, and reported", () => {
    const seen: unknown[] = [];
    const undo = setFailureSink((e) => seen.push(e));
    try {
      expect(localClosureLine(lagoon({ link: "StanleyParkVan.com", url: "https://stanleyparkvan.com/x", quote: QUOTE }))).toBeNull();
    } finally { undo(); }
    expect(seen.map((e) => (e as Error).name)).toEqual([new LocalClosureUnnamed("x").name]);
  });
});

describe("T1513: the notice box's open / close words", () => {
  it("Show / Hide", () => {
    expect([INSEASON_WORDS.show, INSEASON_WORDS.hide]).toEqual(["Show", "Hide"]);
  });
});

describe("T1514: one spelling of the answer's mark", () => {
  it("the mark alone, drawn in its own space", () => {
    expect(["open", "release", "closed", "check", "varies"].map(answerMark)).toEqual(["✓", "✓", "✕", "", ""]);
  });
});

describe("T1496: the salmon Sources sheet's summaries and DFO's words", () => {
  it("each summary line, outside DFO's words", () => {
    expect(SPECIES_SHEET.PLACE_SUM("Region 2 · Chehalis River", 2, "chinook")).toBe("Region 2 · Chehalis River: 2 rules for chinook");
    expect(SPECIES_SHEET.PLACE_SUM("Region 2 · Chehalis River", 1, "chinook")).toBe("Region 2 · Chehalis River: 1 rule for chinook");
    expect(SPECIES_SHEET.NOTES_SUM("Region 2 Lower Mainland", 3)).toBe("Region 2 Lower Mainland, all waters: 3 notes");
    expect(SPECIES_SHEET.NOTES_SUM("Region 2 Lower Mainland", 1)).toBe("Region 2 Lower Mainland, all waters: 1 note");
  });
  it("a place's rows for this fish, and the rows naming no salmon; the bars said ' · '", () => {
    expect(placeRowsFor(["All | Apr 1 to Mar 31 | Bait ban", "Chinook | Sep 1 to Dec 31 | 4 per day, only 1 over 62 cm",
                         "Coho | Sep 15 to Dec 31 | 2 per day, hatchery marked only"], "CH"))
      .toEqual(["All · Apr 1 to Mar 31 · Bait ban", "Chinook · Sep 1 to Dec 31 · 4 per day, only 1 over 62 cm"]);
    expect(placeRowsFor(["The daily limit is 4."], "CH")).toEqual(["The daily limit is 4."]);
  });
  it("(CodeQL js/polynomial-redos) a row padded with many spaces is cut in linear time", () => {
    const pad = " ".repeat(50_000);
    const t0 = performance.now();
    const got = placeRowsFor([`Chinook${pad}|${pad}Sep 1${pad}|${pad}x`, `${pad}|`.repeat(200) + "Chinook"], "CH");
    expect(performance.now() - t0).toBeLessThan(250);
    expect(got[0]).toBe("Chinook · Sep 1 · x");
  });
  it("a header note another note holds whole is said once (the longer kept); different notes all stay", () => {
    const lead = "An \"adult chinook\" in Region 2 is defined as being over 50 cm except in the following areas where an \"adult chinook\" is defined as being over 62 cm";
    const both = `${lead}: the Fraser River from Sep 1 to Dec 31; the Vedder River.`, one = `${lead}: the Vedder River.`;
    expect(saidOnce([both, one])).toEqual([both]);
    expect(saidOnce([one, both, "The daily limit is 4.", "The daily limit is 4."])).toEqual([both, "The daily limit is 4."]);
    expect(saidOnce([`${lead}: the Kispiox River.`, `${lead}: the Babine River.`]))
      .toEqual([`${lead}: the Kispiox River.`, `${lead}: the Babine River.`]);
  });
});
