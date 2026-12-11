/**
 * (T1401) THE LINES THE SCREENS USED TO GLUE TOGETHER IN A COMPONENT, now composed in core. Each test pins the finished
 * string or screen-reader label (AGENTS 33), for the one, many and empty cases, so a screen cannot ship a broken sentence.
 */
import { describe, expect, it } from "vitest";
import { labelled, named } from "./a11y";
import { capFirst, dotted } from "./format";
import { TRACE_WORDS } from "./trace";
import { bellCount } from "./inseasonInbox";
import { infoAboutSummary, infoDepthSummary } from "./infoWords";
import { addWhereLine, ADD_SPOT_WORDS } from "./addSpotWords";
import { runsHowLine, runsNowLine, runsRiverLine, runsSeriesLabel } from "./infoRuns";
import { visitPillLine } from "./spotPageWords";
import { ladderAria } from "./regs/ladder";
import { keepRowLabel } from "./regs/trout";
import { keepHeadWord, SYNOPSIS_WORDS } from "./regs/words";
import { salmonCreditLine, salmonRegionHead, salmonRuleToggle, salmonStripAria, salmonTitleBadge } from "./salmon";
import { hitAria, searchAlsoLine, searchNameLine } from "./search";
import { depthWaitAria } from "./footPickers";
import { reportLayerLine } from "./menu/report";
import { menuBackTo } from "./menu/words";
import { guideAnnounce, guideProgress } from "./help";
import { flowBarDescribe } from "./gaugePage";
import { chartMarkLine } from "./conditions";
import { bellLabel } from "./updates";
import { MAP_MISMATCH_WORDS } from "./mapUnavailable";

describe("generic joins", () => {
  it("capFirst and dotted", () => {
    expect([capFirst("lake"), capFirst("")]).toEqual(["Lake", ""]);
    expect(dotted(["43 m", null, "2019"])).toBe("43 m · 2019");
    expect(dotted([null, undefined, ""])).toBe("");
  });
  it("labelled and named", () => {
    expect(labelled("Units", "Metric")).toBe("Units: Metric");
    expect(named("Chilliwack Creek", "08MH001")).toBe("Chilliwack Creek (08MH001)");
  });
});

describe("the trace panel and the bell", () => {
  it("(T1343) the trace panel's own-reach word and its magnitude row's label", () => {
    expect([TRACE_WORDS.onTheReach, TRACE_WORDS.label.reach]).toEqual(["on this water", "here"]);
  });
  it("the bell badge stops at 99+", () => {
    expect([bellCount(7), bellCount(99), bellCount(100)]).toEqual(["7", "99", "99+"]);
  });
  it("the bell label joins the inbox's and the DFO notice's with a semicolon", () => {
    expect(bellLabel(["2 notices", "DFO notice"], 0)).toBe("2 notices; DFO notice");
    expect(bellLabel(["2 notices", ""], 1)).toBe("2 notices; 1 update failed");
    expect(bellLabel(["", ""], 0)).toBe(bellLabel(null, 0));
    expect(bellLabel("2 in-season changes", 1)).toBe("2 in-season changes; 1 update failed");
  });
});

describe("the water page's section summaries", () => {
  it("depth: both, one, none", () => {
    expect(infoDepthSummary("43 m · 141 ft", "2019")).toBe("43 m · 141 ft · 2019");
    expect(infoDepthSummary("43 m", null)).toBe("43 m");
    expect(infoDepthSummary(null, "2019")).toBe("2019");
    expect(infoDepthSummary(null, null)).toBeNull();
  });
  it("about: kind and area, either, none", () => {
    expect(infoAboutSummary("Lake", "520 ha")).toBe("Lake · 520 ha");
    expect(infoAboutSummary("Lake", null)).toBe("Lake");
    expect(infoAboutSummary(null, "520 ha")).toBe("520 ha");
    expect(infoAboutSummary(null, null)).toBeNull();
  });
});

describe("the add flow's where line", () => {
  it("names the water and the point, or says none is picked", () => {
    expect(addWhereLine("Lake Name", { lat: 49.0974, lon: -121.9675 })).toBe("Lake Name · 49.0974, -121.9675");
    expect(addWhereLine(null, { lat: 49.0974, lon: -121.9675 })).toBe(`${ADD_SPOT_WORDS.unnamedWater} · 49.0974, -121.9675`);
    expect(addWhereLine(undefined, { lat: 49.0974, lon: -121.9675 })).toBe("Water not picked · 49.0974, -121.9675");
  });
});

describe("the runs table's lines", () => {
  it("river entry with and without its km", () => {
    expect(runsRiverLine("Enters the Fraser", "12 km")).toBe("Enters the Fraser 12 km");
    expect(runsRiverLine("Enters the Fraser", null)).toBe("Enters the Fraser");
    expect(runsRiverLine("Enters the Fraser", "")).toBe("Enters the Fraser");
  });
  it("now mark, how words, series label", () => {
    expect(runsNowLine("In the water now")).toBe("● In the water now");
    expect(runsHowLine(["Spawn"])).toBe("Spawn");
    expect(runsHowLine(["Spawn", "Pass"])).toBe("Spawn · Pass");
    expect(runsSeriesLabel("Chinook", [{ label: "2019 12" }])).toBe("Chinook: 2019 12");
    expect(runsSeriesLabel("Chinook", [{ label: "2019 12" }, { label: "2020 8" }, { label: "2021 0" }]))
      .toBe("Chinook: 2019 12, 2020 8, 2021 0");
  });
});

describe("a visit card's flow pill", () => {
  it("word and trend, or one alone", () => {
    expect(visitPillLine({ word: "Normal", trend: "rising" })).toBe("Normal · rising");
    expect(visitPillLine({ word: "Normal", trend: null })).toBe("Normal");
    expect(visitPillLine({ word: null, trend: "rising" })).toBe("rising");
  });
});

describe("the regulations screens' lines", () => {
  it("a ladder line's press label, with and without a tag", () => {
    expect(ladderAria("Keep two hatchery trout", "Hatchery only")).toBe("Keep two hatchery trout · Hatchery only");
    expect(ladderAria("Keep two hatchery trout", null)).toBe("Keep two hatchery trout");
    expect(ladderAria("Keep two hatchery trout", "")).toBe("Keep two hatchery trout");
  });
  it('a row\'s one label: ". " between texts, a text\'s own stop kept, empty ones left out', () => {
    expect(keepRowLabel(["Rainbow trout", null, "Hatchery", "Two a day", "Not in the main stem.", "", "Jun 1 to Jul 15"]))
      .toBe("Rainbow trout. Hatchery. Two a day. Not in the main stem. Jun 1 to Jul 15");
    expect(keepRowLabel([null, undefined, ""])).toBe("");
    expect(keepRowLabel(["Rainbow trout"])).toBe("Rainbow trout");
  });
  it("the year strip's word and bar label", () => {
    expect(keepHeadWord("open", "Open Jun 1 to Jul 15")).toBe("✓ Open Jun 1 to Jul 15");
    expect(keepHeadWord("closed", "Closed")).toBe("✕ Closed");
    expect(salmonStripAria("Region 6 Skeena", "Open", "Jun 1 to Jul 15")).toBe("Region 6 Skeena: Open Jun 1 to Jul 15");
    expect(salmonStripAria("Region 6 Skeena", "Closed", null)).toBe("Region 6 Skeena: Closed");
    expect(salmonStripAria("Region 6 Skeena", "Closed", "")).toBe("Region 6 Skeena: Closed");
  });
  it("the salmon region rules: toggle, heading, credit, badge", () => {
    expect(salmonRuleToggle(false)).toBe("Full wording");
    expect(salmonRuleToggle(true)).toBe("Hide wording");
    expect(salmonRegionHead("Region 6 Skeena")).toBe("Region rules (DFO) · Region 6 Skeena");
    expect(salmonCreditLine({ credit: "Illustration X", source: "Source Y" })).toBe("Illustration X (Source Y)");
    expect(salmonTitleBadge("DFO")).toBe("  DFO");
  });
});

describe("search rows", () => {
  it("the line under a water's name (moved from the row's file)", () => {
    expect(searchNameLine({ matchedAs: "Lonzo Creek (North Fork)", matchedSource: "ECCC hydrometric station name" }))
      .toBe("also Lonzo Creek (North Fork) · ECCC hydrometric station name");
    expect(searchNameLine({ matchedAs: "Vedder River", matchedSource: null })).toBe("also Vedder River");
    expect(searchNameLine({ matchedAs: null, nameSource: "City of Abbotsford stream layer" }))
      .toBe("name: City of Abbotsford stream layer");
    expect(searchNameLine({ matchedAs: null, nameSource: null })).toBeNull();
    expect(searchAlsoLine("Vedder River")).toBe("also Vedder River");
  });
  it("a result aloud: its name and status, or the name alone", () => {
    expect(hitAria("Lake X", "Closed")).toBe("Lake X. Closed");
    expect(hitAria("Lake X", null)).toBe("Lake X");
  });
});

describe("the map's foot and the report", () => {
  it("the Depth segment while its data is not there", () => {
    expect(depthWaitAria("loading")).toBe("Depth: lakes with a depth survey. Checking");
    expect(depthWaitAria("load-failed")).toBe("Depth: lakes with a depth survey. Could not load");
  });
  it("the report's layer line", () => {
    expect(reportLayerLine("conditions", "flow", "regulations", "satellite")).toBe("conditions flow · satellite");
    expect(reportLayerLine("runs", "flow", "regulations", "satellite")).toBe("runs · satellite");
    expect(reportLayerLine("map", "flow", "regulations", "satellite")).toBe("regulations · satellite");
  });
  it("the map-data mismatch bar", () => {
    expect(MAP_MISMATCH_WORDS.body).toBe("Map data is out of step — the tiles and the data bundle came from different builds, "
      + "so nothing is coloured. Rebuild or re-download both.");
    expect(MAP_MISMATCH_WORDS.vintage("r-1", "r-2")).toBe("tiles r-1 · bundle r-2");
    expect(MAP_MISMATCH_WORDS.vintage(null, undefined)).toBe("tiles unknown · bundle unknown");
  });
});

describe("the menu, the walkthrough and the gauge", () => {
  it("back to where you came from", () => {
    expect(menuBackTo("More")).toBe("Back to More");
  });
  it("walkthrough announce and progress", () => {
    expect(guideAnnounce("Search", "Type a name.")).toBe("Search. Type a name.");
    expect(guideProgress("find", 1, 7)).toBe("Find a water · 1 of 7");
    expect(guideProgress("end", 7, 7)).toBe("That's it · 7 of 7");
  });
  it("the flow bar's description", () => {
    expect(flowBarDescribe("discharge", "Normal", 0.5)).toBe(
      "Flow compared with past years on this date: colours from low to high; normal is the middle half of past years. "
      + "This gauge: about 5 in 10 days higher");
    expect(flowBarDescribe("level", "Normal", 0.5)).toBe(
      "Water level compared with past years on this date: colours from low to high; normal is the middle half of past years. "
      + "This gauge: about 5 in 10 days higher");
  });
  it("a chart's mark", () => {
    expect(chartMarkLine("Today")).toBe("● Today");
  });
});

describe("the synopsis words", () => {
  it("percent, page, fallback", () => {
    expect(SYNOPSIS_WORDS.percent(40)).toBe("Loading the synopsis… 40%");
    expect(SYNOPSIS_WORDS.pageOf(3, 80)).toBe("Page 3 of 80");
    expect(SYNOPSIS_WORDS.fallback).toBe("Open on gov.bc.ca");
    expect(SYNOPSIS_WORDS.loading).toBe("Loading the synopsis…");
    expect(SYNOPSIS_WORDS.failed).toBe("Couldn’t load the synopsis.");
  });
});

