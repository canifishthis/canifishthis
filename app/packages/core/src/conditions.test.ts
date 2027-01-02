/**
 * The conditions sentences, pinned WHOLE (AGENTS 33).
 *
 * These were composed inline in `DonorPanel` and `ConditionsPanel`, where a test could only
 * match a fragment of them — and a fragment you interpolated yourself cannot fail. Every
 * branch of every sentence is pinned here as the finished string a reader sees.
 */
import { describe, expect, it } from "vitest";
import {
  CONDITIONS_WORDS, chartLabel, chartReadout, chartReadoutLine, disagreeNote, donorBecause,
  donorFacts, donorLastReport, donorSilent, horizonDateChip, lastDataStamp, silentLine,
  donorKeyLabel, donorPinTitle, donorReads, donorReason, donorRowLabel, donorShare,
  donorWeightLine, estimateHeadline, estimateRange, estimateSentence, forecastChartLabel,
  forecastModelOption, forecastRunLine, HORIZON_LABELS, HORIZONS, horizonChipLabel,
  noChartSentence, readingHeading, readingStanding, regulatedNote,
  shortRecordNote, sizeApart, stageLine, TIDAL_NOTE, tidalNote, BACKWATER_NOTE, backwaterNote, DIVERSION_NOTE, diversionNote, unplacedNote, type DonorFacts,
} from "./conditions";
import { noGaugeSentence } from "./gaugeSide";
import { donorMapLabel } from "./routeMap";
import { figure as chartFigure, standingLong } from "./standing";
import type { Estimate, NoEstimate } from "./trust";

const row = (over: Partial<DonorFacts> = {}): DonorFacts => ({
  station: "08MH001", role: "up", percentile: 0.12, weight: 0.6, areaRatio: 2.4,
  areaKm2: 120, years: 40, regulated: false,
  factors: { share: 0.42, role: 1, record: 1 }, ...over,
});

const est = (over: Partial<Estimate> = {}): Estimate => ({
  percentile: 0.15, plusMinus: 12, trust: "close", spread: 6, donors: 2, ...over,
});

describe("the horizons", () => {
  it("are the publisher's days, and every one has its words", () => {
    // Mirrors HORIZONS in pipeline/gauges/feed/policy.py, and the Change view after +10 (T52).
    expect(HORIZONS).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, "change"]);
    // Object key order puts integer keys ascending, then the one string key — which is HORIZONS' own order.
    expect(Object.keys(HORIZON_LABELS)).toEqual(HORIZONS.map(String));
  });

  it("(T367) a day's chip is its date; Now and Change keep their words", () => {
    const tue = new Date(2026, 10, 3, 9);
    expect(HORIZONS.map((d) => horizonDateChip(d, tue))).toEqual(
      ["Now", "Wed 4", "Thu 5", "Fri 6", "Sat 7", "Sun 8", "Mon 9", "Tue 10", "Wed 11", "Thu 12", "Fri 13", "Change"]);
    expect(horizonDateChip(1, new Date(2026, 11, 31, 23))).toBe("Fri 1");
  });

  it("names ten days ahead in full (owner 2026-10-20)", () => {
    expect(HORIZON_LABELS[10]).toEqual({ chip: "+10d", heading: "FORECAST · 10 DAYS AHEAD",
                                         accessible: "Forecast 10 days ahead" });
    expect(horizonChipLabel(10, true, new Date(2026, 11, 28, 9))).toBe("Thursday, January 7, forecast 10 days ahead, showing");
    expect(horizonChipLabel(4, false, new Date(2026, 11, 28, 9))).toBe("Friday, January 1, forecast 4 days ahead");
  });

  it("names now and each forecast day in full", () => {
    expect(HORIZON_LABELS[0]).toEqual({ chip: "Now", heading: "ESTIMATE FOR THIS SPOT",
                                        accessible: "Conditions now" });
    expect(HORIZON_LABELS[1]).toEqual({ chip: "+1d", heading: "FORECAST · 1 DAY AHEAD",
                                        accessible: "Forecast 1 day ahead" });
    expect(HORIZON_LABELS[3]).toEqual({ chip: "+3d", heading: "FORECAST · 3 DAYS AHEAD",
                                        accessible: "Forecast 3 days ahead" });
    expect(HORIZON_LABELS[5]).toEqual({ chip: "+5d", heading: "FORECAST · 5 DAYS AHEAD",
                                        accessible: "Forecast 5 days ahead" });
  });

  it("says which chip is the one showing", () => {
    expect(horizonChipLabel(3, true, new Date(2026, 5, 1, 9))).toBe("Thursday, June 4, forecast 3 days ahead, showing");
    expect(horizonChipLabel(0, false, new Date(2026, 5, 1, 9))).toBe("Conditions now");
  });
});

describe("donorReason: why there is no estimate, per reason", () => {
  const WHY: Record<NoEstimate, string> = {
    "no-station": "The app cannot show the flow here. No nearby gauge is on a river this size.",
    "no-record": "The app cannot show the flow here today. The nearby gauges have no reading to compare with past years.",
    "regulated": "The app cannot show the flow here. The only nearby gauges are below dams. They show dam releases, not rain.",
    "below-dam": "Below a dam. Flow can jump without warning.",
    "too-uncertain": "The app cannot show the flow here. The nearby gauges do not agree.",
    "poor-match": "The app cannot show the flow here. The nearby gauges are not a good enough match.",
    "offline": "The app cannot show the flow here now. The app could not get the live readings.",
    "no-signal": "No signal. The app cannot tell the flow now.",
    "own-gauge": "This lake has its own gauge. The app shows the gauge's real reading. Nothing is estimated.",
    // The chosen day is past every forecast run for these gauges (the owner's +10 day often
    // is). Said as that, not as "no gauge close enough", which would be false.
    "no-forecast": "The app cannot show the flow for this day. The gauges here have no forecast that far ahead.",
    // (T1952) Dawson's pick of the new words, q-words-117
    "flood-late": "The app cannot show an expected change now. The flood forecast is late or missing.",
    // (T2082, owner 2026-12-28 "Say it plainly")
    "change-unknown": "The app cannot tell from the forecast if the water will rise or fall now.",
    "forecast-old": "The app cannot show an expected change now. The forecast is too old.",
    // (T1866) Only small waters that flow into this one have a forecast: the Chehalis, for the Harrison.
    "forecast-elsewhere": "No forecast for this water. The gauges with a forecast measure only a small part of its land.",
    // Under Level, a day the runs forecast in flow only (T143): the forecast is there, in the other quantity.
    "flow-forecast-only": "The app cannot show the water level for this day. The gauges here have no level forecast to compare with past years. Choose Flow to see their flow forecast.",
    // A day the runs forecast at gauges with no record to rank it against (T157: 07FC008, 08FB012).
    "forecast-unranked": "The app cannot show the flow for this day. The gauges here have a forecast, but no past years to compare with.",
    // Today, the gauges report the other quantity only (T567: Fraser at Mission reports a level, no flow).
    "level-only": "The app cannot show the flow here today. The gauges here report only water level today. Choose Level to see their readings.",
    "ice": "Ice can make the gauges here read too high. So the app does not say if the flow is high or low today.",
    "flow-only": "The app cannot show the water level here today. The gauges here report only flow today. Choose Flow to see their readings.",
  };
  it.each(Object.entries(WHY))("%s", (why, sentence) => {
    expect(donorReason(why as NoEstimate)).toBe(sentence);
  });
  it("(T1866) calls the water what it is, where the page knows", () => {
    expect(["river", "lake"].map((noun) => donorReason("forecast-elsewhere", 3, "discharge", noun))).toEqual([
      "No forecast for this river. The gauges with a forecast measure only a small part of its land.",
      "No forecast for this lake. The gauges with a forecast measure only a small part of its land."]);
  });
  // (T1343 review) the refusal shows under Level too: there it names the water level, never "the flow"
  it.each([
    ["no-station", "The app cannot show the water level here. No nearby gauge is on a river this size."],
    ["no-record", "The app cannot show the water level here today. The nearby gauges have no reading to compare with past years."],
    ["regulated", "The app cannot show the water level here. The only nearby gauges are below dams. They show dam releases, not rain."],
    ["too-uncertain", "The app cannot show the water level here. The nearby gauges do not agree."],
    ["poor-match", "The app cannot show the water level here. The nearby gauges are not a good enough match."],
    ["offline", "The app cannot show the water level here now. The app could not get the live readings."],
    ["no-forecast", "The app cannot show the water level for this day. The gauges here have no forecast that far ahead."],
    ["forecast-unranked", "The app cannot show the water level for this day. The gauges here have a forecast, but no past years to compare with."],
  ] as const)("under Level, %s", (why, sentence) => {
    expect(donorReason(why, 3, "level")).toBe(sentence);
  });
});

describe("sizeApart", () => {
  it("says same size below 1.5×, one decimal below 10×, whole above", () => {
    expect(sizeApart(1.49)).toBe("same size");
    expect(sizeApart(1.5)).toBe("1.5 times different in size");
    expect(sizeApart(9.94)).toBe("9.9 times different in size");
    expect(sizeApart(10)).toBe("10 times different in size");
    expect(sizeApart(155.4)).toBe("155 times different in size");
    expect(sizeApart(Infinity)).toBe("—");
  });
});

describe("donorShare: what a donor contributed", () => {
  it("is quiet, never 0%, when the gauge is not reporting", () => {
    expect(donorShare(row({ percentile: null, weight: 0 }))).toBe("quiet");
  });
  it("never rounds a real share to nothing", () => {
    expect(donorShare(row({ weight: 0.003 }))).toBe("<1%");
    expect(donorShare(row({ weight: 0.01 }))).toBe("1%");
    expect(donorShare(row({ weight: 0 }))).toBe("0%");
    expect(donorShare(row({ weight: 0.6 }))).toBe("60%");
  });
  it("says it as a labelled line under the bar", () => {
    expect(donorWeightLine(row())).toBe("60% of the estimate comes from this gauge");
    expect(donorWeightLine(row({ weight: 0.003 }))).toBe("<1% of the estimate comes from this gauge");
    expect(donorWeightLine(row({ percentile: null }))).toBe("not counted today");
  });
});

describe("donorBecause: the model's three factors in words", () => {
  it("near-identical country, nothing discounted", () => {
    expect(donorBecause(row({ factors: { share: 0.995, role: 1, record: 1 } })))
      .toBe("This gauge counts this much for these reasons. Almost the same land drains to this gauge as to this spot.");
  });
  it("every factor at once", () => {
    expect(donorBecause(row({ years: 10, factors: { share: 0.42, role: 0.85, record: 0.5 } })))
      .toBe("This gauge counts this much for these reasons. This gauge is 42% as useful as a gauge right on this water. This gauge is downstream. The river there has more water than at this spot. This gauge has only 10 years of data. The app counts this gauge only 50% as much as a gauge with many years of data.");
  });
  it("one year is a year", () => {
    expect(donorBecause(row({ years: 1, factors: { share: 0.42, role: 1, record: 0.1 } })))
      .toBe("This gauge counts this much for these reasons. This gauge is 42% as useful as a gauge right on this water. This gauge has only 1 year of data. The app counts this gauge only 10% as much as a gauge with many years of data.");
  });
});

describe("the donor row's other lines", () => {
  it("says what the gauge itself reads", () => {
    expect(donorReads(row({ percentile: 0.2 }))).toBe("Reads lower than normal · less water than on 8 of 10 days.");
    expect(donorReads(row({ percentile: null }))).toBe("Not reporting today.");
  });

  it("states role, size and route as facts", () => {
    expect(donorFacts(row())).toBe("upstream · 2.4 times different in size");
    expect(donorFacts(row({ role: "down", regulated: true })))
      .toBe("downstream · 2.4 times different in size · dam-controlled");
    // (T1343) distance along the river, never a count of reaches; no length carried, no distance said
    expect(donorFacts(row({ route: { path: ["a"], name: null } })))
      .toBe("upstream · 2.4 times different in size · on this water");
    expect(donorFacts(row({ route: { path: ["a"], alongM: 320, name: null } })))
      .toBe("upstream · 2.4 times different in size · on this water, under 500 m along the river");
    expect(donorFacts(row({ route: { path: ["a", "b"], name: null } })))
      .toBe("upstream · 2.4 times different in size");
    expect(donorFacts(row({ route: { path: ["a", "b", "c"], alongM: 7_040, name: null } })))
      .toBe("upstream · 2.4 times different in size · about 7.0 km along the river");
    expect(donorFacts(row({ route: { path: [], name: null } })))
      .toBe("upstream · 2.4 times different in size");
    // (T1843) the land is the published number the route carries, never the weights' own model (`areaKm2`, 120 here)
    expect(donorFacts(row({ route: { path: [], name: null, landKm2: 216_600 } })))
      .toBe("upstream · 216,600 km² of land drains to this gauge · 2.4 times different in size");
    // (T2001) in the units chosen, as Facts
    expect([1859, 20].map((landKm2) => donorFacts(row({ route: { path: [], name: null, landKm2 } }), "imperial")))
      .toEqual(["upstream · 718 sq mi of land drains to this gauge · 2.4 times different in size",
                "upstream · 7.7 sq mi of land drains to this gauge · 2.4 times different in size"]);
  });

  it("describes the row for a screen reader", () => {
    expect(donorRowLabel(row(), false, false))
      .toBe("08MH001, upstream, 2.4 times different in size, 60% of the estimate");
    expect(donorRowLabel(row(), true, false))
      .toBe("08MH001, upstream, 2.4 times different in size, 60% of the estimate. Show this gauge's "
            + "chart");
    expect(donorRowLabel(row({ percentile: null, role: "down" }), true, true))
      .toBe("08MH001, downstream, 2.4 times different in size, not reporting today, so it counts for "
            + "nothing. Showing this gauge's chart");
  });

  it("labels its pin and its key, absorbing 'you are here' when it is the spot", () => {
    expect(donorPinTitle(row(), false)).toBe("08MH001 · 60% of the estimate");
    expect(donorPinTitle(row(), true)).toBe("you are here · 08MH001 · 60% of the estimate");
    expect(donorKeyLabel(row(), false)).toBe("08MH001 · 60%");
    expect(donorKeyLabel(row({ percentile: null }), true)).toBe("you are here · 08MH001 · quiet");
  });
});

describe("the estimate's headline, sentence and range", () => {
  it("leads with plain words", () => {
    expect(estimateHeadline(est())).toBe("Lower than normal for the time of year");
  });

  it("says now and forecast, one gauge and several", () => {
    expect(estimateSentence(est(), 0))
      .toBe("Less water than on 9 of 10 days at this time of year. The app is fairly sure of the estimate. The estimate comes from 2 nearby gauges.");
    expect(estimateSentence(est({ donors: 1, plusMinus: 22 }), 3))
      .toBe("Less water than on 9 of 10 days at this time of year. The forecast is very rough. The forecast comes from one "
            + "nearby gauge.");
  });

  it("gives the clamped range for the chosen day, and no land area (T1843)", () => {
    const day = new Date(2026, 8, 4, 12);            // 4 September, local
    expect(estimateRange(est(), day, 0))
      .toBe("Less water than on 7 to 9 of 10 days in early September");
    // The horizon moves the day the range is FOR: 4 Sep + 5 = 9 Sep, still early; the
    // day itself is the caller's, never the clock's.
    expect(estimateRange(est(), new Date(2026, 8, 8, 12), 5))
      .toBe("Less water than on 7 to 9 of 10 days in mid September");
    // Clamped to 1st–99th: the envelope stops short of the record's extremes.
    expect(estimateRange(est({ percentile: 0.02, plusMinus: 20 }), day, 0))
      .toBe("Less water than on 8 to 9 of 10 days in early September");
  });
});

describe("the notes under the working", () => {
  it("counts the gauges that could not be placed", () => {
    expect(unplacedNote(2)).toBe("The app could not show 2 of these gauges on the map. They still count in the estimate.");
    expect(unplacedNote(0)).toBeNull();
  });

  it("warns when most of the answer rests on a short record", () => {
    expect(shortRecordNote([row({ years: 6, weight: 0.8 }), row({ years: 60, weight: 0.2 })]))
      .toBe("Most of this estimate comes from a gauge with only 6 years of data. With so few years, \"normal for this week\" is only a rough guess. The few years of data are one reason the range above is wide.");
    expect(shortRecordNote([row({ years: 1, weight: 1 })]))
      .toBe("Most of this estimate comes from a gauge with only 1 year of data. With so few years, \"normal for this week\" is only a rough guess. The few years of data are one reason the range above is wide.");
    expect(shortRecordNote([row({ years: 6, weight: 0.2 }), row({ years: 60, weight: 0.8 })]))
      .toBeNull();
    expect(shortRecordNote([row({ years: 6, weight: 0.8, percentile: null })])).toBeNull();
    expect(shortRecordNote([])).toBeNull();
  });

  it("says a dam once, only for a gauge that is reporting", () => {
    expect(regulatedNote([row({ regulated: true })]))
      .toBe("A dam controls this water. The reading is real. But dam releases change the reading as much as the weather does. A low river here can mean the dam gate is shut, not that the weather is dry.");
    expect(regulatedNote([row({ regulated: true, percentile: null })])).toBeNull();
    expect(regulatedNote([row()])).toBeNull();
  });

  /*
   * T78 (owner 2026-10-22): "In the Level view, check and disclose tidal or backwater influence where the record shows
   * it." One sentence, Level only, and only about a number being shown — the same rule as the dam's.
   */
  it("says the tide in the Level view, about a reporting tidal gauge, and nowhere else", () => {
    const tidal = row({ route: { path: [], name: "PITT RIVER NEAR PORT COQUITLAM", tidal: true } });
    expect(tidalNote([row(), tidal], "level"))
      .toBe("The tide reaches one of these gauges. That gauge's level goes up and down with the tide. Water pushed back from downstream also moves that level. The level is not only from this river.");
    expect(TIDAL_NOTE).toBe(tidalNote([tidal], "level"));
    expect(tidalNote([row(), tidal], "discharge")).toBeNull();
    expect(tidalNote([row({ ...tidal, percentile: null })], "level")).toBeNull();
    expect(tidalNote([row(), row({ route: { path: [], tidal: false } })], "level")).toBeNull();
    expect(tidalNote([], "level")).toBeNull();
  });

  /*
   * T160 (Q49 decided 2026-10-23): 08HB074's record names a standing "variable backwater from Comox Lake" — its own
   * Level sentence, never the tide's. Same rule: Level only, about a reporting member.
   */
  it("says a lake's backwater in the Level view, about a reporting backed-up gauge, and never as the tide", () => {
    const backed = row({ route: { path: [], name: "CRUICKSHANK RIVER NEAR THE MOUTH", backwater: true } });
    expect(backwaterNote([row(), backed], "level"))
      .toBe("One of these gauges is where a lake meets the river. Its level goes up and down with the lake as well as with this river.");
    expect(BACKWATER_NOTE).toBe(backwaterNote([backed], "level"));
    expect(tidalNote([row(), backed], "level")).toBeNull();
    expect(backwaterNote([row({ route: { path: [], tidal: true } })], "level")).toBeNull();
    expect(backwaterNote([row(), backed], "discharge")).toBeNull();
    expect(backwaterNote([row({ ...backed, percentile: null })], "level")).toBeNull();
    expect(backwaterNote([row(), row({ route: { path: [], backwater: false } })], "level")).toBeNull();
    expect(backwaterNote([], "level")).toBeNull();
    expect(BACKWATER_NOTE).not.toBe(TIDAL_NOTE);
  });

  /*
   * T696 (owner 2026-11-12, RULINGS P54: "Show 08GC005 above the canal"): a gauge on a diversion canal speaks for the
   * river above its intake, and the answer says what it measures — Flow and Level alike, about a reporting member.
   */
  it("says a diversion gauge on a canal, about a reporting one, in either view", () => {
    const canal = row({ route: { path: [], name: "Theodosia River Diversion Above Olsen Lake", diversion: true } });
    expect(diversionNote([row(), canal]))
      .toBe("One of these gauges is on a canal. The canal takes water out of the river. The gauge shows the water in the canal, not all of the river.");
    expect(DIVERSION_NOTE).toBe(diversionNote([canal]));
    expect(diversionNote([row({ ...canal, percentile: null })])).toBeNull();
    expect(diversionNote([row(), row({ route: { path: [], diversion: false } })])).toBeNull();
    expect(diversionNote([])).toBeNull();
    expect(tidalNote([canal], "level")).toBeNull();
    expect(backwaterNote([canal], "level")).toBeNull();
  });

  it("warns in words when the gauges disagree, above 25 points", () => {
    expect(disagreeNote(est({ spread: 44 })))
      .toBe("These gauges differ by 44 points. Different parts of this watershed are doing different things. The range above covers what all the gauges say. The range is not their average.");
    expect(disagreeNote(est({ spread: 25 }))).toBeNull();
  });
});

describe("the gauge reading under the estimate", () => {
  it("names whose reading it is", () => {
    expect(readingHeading("Vedder River at Vedder Crossing"))
      .toBe("AT VEDDER RIVER AT VEDDER CROSSING");
  });

  it("ranks it with core's band word, or says there is nothing to rank against", () => {
    expect(standingLong(0.15, "below")).toBe("Lower than normal · less water than on 9 of 10 days at this time of year");
    expect(standingLong(0.004, null))
      .toBe("Far lower than normal · less water than on almost every day on record for this time of year");
    expect(standingLong(null, "below"))
      .toBe("There is a reading, but no past years to compare it with.");
  });

  it("(T585 F8, F14) a figure the index did not rank says which reading was ranked and which this is, never 'no record'", () => {
    const VAN = "America/Vancouver";
    // the reading IS the ranked one (no rankedAt): its standing, or the true admission that the station has no record
    expect(readingStanding({ percentile: 0.15, standing: "below" })).toBe("Lower than normal · less water than on 9 of 10 days at this time of year");
    expect(readingStanding({ percentile: null, observedAt: "2026-09-01T11:30:00Z" }))
      .toBe("There is a reading, but no past years to compare it with.");
    // another publisher run's reading (or, offline, a newer kept row): both times
    expect(readingStanding({ percentile: null, rankedAt: "2026-09-01T10:30:00Z", observedAt: "2026-09-01T11:30:00Z" }, VAN))
      .toBe("The app compared the reading from 2026-09-01 at 03:30 PDT with past years. This number is from 2026-09-01 at 04:30 PDT.");
    // this reading's own time unknown; the index naming no time at all
    expect(readingStanding({ percentile: null, rankedAt: "2026-09-01T10:30:00Z", observedAt: null }, VAN))
      .toBe("The app compared the reading from 2026-09-01 at 03:30 PDT with past years. This number is from another time.");
    expect(readingStanding({ percentile: null, rankedAt: null, observedAt: "2026-09-01T11:30:00Z" }, VAN))
      .toBe("The app has not compared this reading with past years yet.");
    // a rank always wins: rankedAt beside a percentile cannot happen, and would still say the standing
    expect(readingStanding({ percentile: 0.15, standing: "below", rankedAt: "2026-09-01T10:30:00Z" }))
      .toBe("Lower than normal · less water than on 9 of 10 days at this time of year");
  });

  it("gives the stage beside the flow", () => {
    expect(stageLine(1.23)).toBe("1.23 m water level");
    expect(stageLine(1)).toBe("1.00 m water level");                  // (T830) a level to two decimals
  });

  it("refuses in words when no gauge may speak", () => {
    expect(noGaugeSentence()).toBe("The app cannot show conditions for this water. This water has no gauge. The nearest gauges are on much bigger rivers.");
  });
});

describe("the chart's words", () => {
  it("labels each span", () => {
    expect(chartLabel("72h")).toBe("the last 72 hours");
    expect(chartLabel("year")).toBe("the whole year compared with past years");
  });

  it("explains an empty chart per span", () => {
    expect(noChartSentence("year")).toBe("The app cannot show the whole year for this gauge. This gauge has no range of past years for the Flow or Level you chose.");
    expect(noChartSentence("72h")).toBe("The app has no recent readings from this gauge.");
  });

  it("names a forecast run, its issue time local and labelled (P16)", () => {
    const VAN = "America/Vancouver";
    const SOON = Date.parse("2026-09-04T12:00:00Z");
    expect(forecastRunLine({ model: "CLEVER", issuedAt: "2026-09-04T06:00:00Z",
                             horizonDays: 10 }, VAN, SOON))
      .toBe("CLEVER forecast made 2026-09-03 at 23:00 PDT · 10 days ahead");
    // An offset is converted to the reader's zone, not printed as if it were theirs.
    expect(forecastRunLine({ model: "ELF", issuedAt: "2026-09-04T06:00:00-04:00",
                             horizonDays: 30 }, VAN, SOON))
      .toBe("ELF forecast made 2026-09-04 at 03:00 PDT · 30 days ahead");
    expect(forecastRunLine({ model: "ELF", issuedAt: "garbage", horizonDays: 30 }))
      .toBe("ELF forecast · 30 days ahead");
    // its own line from the ONE staleness table (core staleness.ts): a day and a half, a minute inside and a minute past
    const issued = Date.parse("2026-09-04T06:00:00Z"), H = 3_600_000;
    expect([issued + 36 * H - 60_000, issued + 36 * H + 60_000].map((now) =>
      forecastRunLine({ model: "CLEVER", issuedAt: "2026-09-04T06:00:00Z", horizonDays: 10 }, VAN, now)))
      .toEqual(["CLEVER forecast made 2026-09-03 at 23:00 PDT · 10 days ahead",
                "CLEVER forecast made 2026-09-03 at 23:00 PDT · 10 days ahead · likely out of date"]);
    // a reading's 2 h is NOT a forecast's line: three hours after issue a run is still current
    expect(forecastRunLine({ model: "CLEVER", issuedAt: "2026-09-04T06:00:00Z", horizonDays: 10 }, VAN, issued + 3 * H))
      .toBe("CLEVER forecast made 2026-09-03 at 23:00 PDT · 10 days ahead");
    expect(forecastChartLabel({ model: "CLEVER", horizonDays: 10 })).toBe("CLEVER · 10 days");
    expect(forecastModelOption({ model: "CLEVER", horizonDays: 10 })).toBe("CLEVER · 10d");
  });

  it("keeps the control words in one table", () => {
    expect(CONDITIONS_WORDS.quantity).toEqual({ discharge: "Flow", level: "Level" });
    expect(CONDITIONS_WORDS.span).toEqual({ "72h": "Last 72 hours", week: "Last 7 days", year: "This year" });
    expect(CONDITIONS_WORDS.unit).toEqual({ discharge: "m³/s", level: "m" });
  });
});

describe("a quiet gauge: what it says and when it last spoke (owner 2026-10-21)", () => {
  const VAN = "America/Vancouver";
  const REF = Date.parse("2026-10-21T05:00:00Z");
  it("says not reporting when its last report is more than a day old, or unknown", () => {
    expect(donorReads(row({ percentile: null, observedAt: "2026-10-18T20:30:00-08:00" }), { ref: REF }))
      .toBe("Not reporting today.");
    expect(donorReads(row({ percentile: null }), { ref: REF })).toBe("Not reporting today.");
  });
  it("(T1688) a reading past the age a rank is given for says its age, never that it cannot be compared", () => {
    const at = "2026-10-20T20:30:00-08:00", h = (n: number) => Date.parse(at) + n * 3_600_000;
    const said = (n: number) => donorReads(row({ percentile: null, observedAt: at }), { ref: h(n), now: h(n) });
    expect([said(5.9), said(6.5), said(7.9), said(8.1)]).toEqual([
      "This gauge reports today. The app cannot compare the gauge's reading with past years.", "The last reading is 6 hours old.",
      "The last reading is 7 hours old.", "Not reporting today."]);
    // the gauge card, the map's dot and the row's name for a screen reader say the same
    const card = (n: number) => readingStanding({ percentile: null, observedAt: at }, VAN, h(n));
    expect([card(5.9), card(7.9)]).toEqual(["There is a reading, but no past years to compare it with.", "The last reading is 7 hours old."]);
    const dot = (n: number) => donorMapLabel(row({ percentile: null, observedAt: at }), { ref: h(n), now: h(n) });
    expect([dot(5.9), dot(7.9)]).toEqual(["reporting, no past years to compare", "last reading 7 hours old"]);
    const name = (n: number) => donorRowLabel(row({ percentile: null, observedAt: at }), false, false, { ref: h(n), now: h(n) });
    expect(name(7.9).endsWith(", the last reading is 7 hours old, so it counts for nothing")).toBe(true);
  });
  it("does not call a gauge that reported today silent", () => {
    expect(donorReads(row({ percentile: null, observedAt: "2026-10-20T20:30:00-08:00" }), { ref: REF }))
      .toBe("This gauge reports today. The app cannot compare the gauge's reading with past years.");
    // MUTATION PIN: without the day the answer is for, the old words stand.
    expect(donorReads(row({ percentile: null, observedAt: "2026-10-20T20:30:00-08:00" })))
      .toBe("Not reporting today.");
  });
  it("a station ECCC does not list as real-time is no live readings, never 'not reporting'", () => {
    // `realtime: false` comes from the feed index's `listed`; a listed gauge that is silent keeps today's words.
    expect(donorReads(row({ percentile: null, realtime: false }), { ref: REF }))
      .toBe("This gauge does not give live readings.");
    expect(donorReads(row({ percentile: null, realtime: false, observedAt: "2026-10-20T20:30:00-08:00" }),
                      { ref: REF, horizon: 3 }))
      .toBe("This gauge does not give live readings.");
    expect(donorReads(row({ percentile: null, realtime: true }), { ref: REF })).toBe("Not reporting today.");
    expect(donorRowLabel(row({ percentile: null, realtime: false }), false, false))
      .toBe("08MH001, upstream, 2.4 times different in size, no live readings, so it counts for nothing");
    expect(donorRowLabel(row({ percentile: null, realtime: true }), false, false))
      .toBe("08MH001, upstream, 2.4 times different in size, not reporting today, so it counts for nothing");
    // A gauge that reports but cannot be ranked: the screen reader hears what the row reads, not "not reporting".
    expect(donorRowLabel(row({ percentile: null, observedAt: "2026-10-20T20:30:00-08:00" }), false, false,
                         { ref: REF }))
      .toBe("08MH001, upstream, 2.4 times different in size, reporting, but no past years to compare today, so it counts for nothing");
  });
  it("a day ahead with no forecast is a missing forecast", () => {
    expect(donorReads(row({ percentile: null }), { ref: REF, horizon: 3 }))
      .toBe("There is no forecast for this gauge for this day.");
    expect(donorReads(row({ percentile: 0.2 }), { ref: REF, horizon: 3 }))
      .toBe("Reads lower than normal · less water than on 8 of 10 days.");
  });
  it("names the last report local and labelled, or says it is not known", () => {
    const now = Date.parse("2026-10-25T12:00:00-07:00");
    expect(donorLastReport("2026-10-18T20:30:00-08:00", now)).toBe("Last reported Oct 18, 9:30 p.m. PT.");
    // (T2196) long ago: the year too, or the day could be this year's
    expect(donorLastReport("2025-10-18T20:30:00-08:00", now)).toBe("Last reported Oct 18, 2025, 9:30 p.m. PT.");
    expect(donorLastReport(null)).toBe("The app does not know when this gauge last reported.");
    expect(donorLastReport("garbage")).toBe("The app does not know when this gauge last reported.");
  });
  it("says a day-only report (a daily mean) as its own day, never the evening before", () => {
    const now = Date.parse("2026-10-25T12:00:00-07:00");
    expect(donorLastReport("2026-09-25", now)).toBe("Last reported on Sep 25.");
    // MUTATION PIN: parsed as an instant it would be 2026-09-24 at 17:00 PDT.
    expect(donorLastReport("2026-09-25", now)).not.toContain("24");
  });
});

describe("the chart's read-out and controls", () => {
  const VAN = "America/Vancouver";
  it("rounds to what a reader reads", () => {
    expect([1234.5, 123.4, 12.34, 1.234, 0.3349].map(chartFigure)).toEqual(["1235", "123", "12.3", "1.23", "0.33"]);
  });
  it("says a reading in pieces, the value first (T1568): what, when and the median", () => {
    expect(chartReadout({ t: Date.parse("2026-10-20T21:00:00Z"), value: 4.123, unit: "m³/s",
                              quantity: "discharge", kind: "reading", daily: false, median: 10.61 }, VAN))
      .toEqual({ what: "4.12 m³/s", when: "2026-10-20 at 14:00 PDT", norm: "middle level 10.6" });
  });
  it("(T1568) says the read-out whole in one line for a screen reader, when first", () => {
    expect(chartReadoutLine({ what: "4.12 m³/s", when: "2026-10-20 at 14:00 PDT", norm: "middle level 10.6" }))
      .toBe("2026-10-20 at 14:00 PDT · 4.12 m³/s · middle level 10.6");
    expect(chartReadoutLine({ what: "13.9 m³/s forecast", when: "2026-10-22", norm: null })).toBe("2026-10-22 · 13.9 m³/s forecast");
  });
  it("marks a forecast step as a forecast, and leaves a missing median out", () => {
    expect(chartReadout({ t: Date.parse("2026-10-22T07:00:00Z"), value: 13.9, unit: "m³/s",
                              quantity: "discharge", kind: "forecast", daily: false, median: null }, VAN))
      .toEqual({ what: "13.9 m³/s forecast", when: "2026-10-22 at 00:00 PDT", norm: null });
  });
  it("says a daily mean's own calendar day, never the evening before", () => {
    expect(chartReadout({ t: Date.parse("2026-03-05"), value: 0.335, unit: "m", quantity: "level",
                              kind: "reading", daily: true }, VAN))
      .toEqual({ what: "0.34 m", when: "2026-03-05", norm: null });
  });
  it("(T830) says a level to two decimals, its median too; a flow keeps its three figures", () => {
    expect(chartReadout({ t: Date.parse("2026-10-20T21:00:00Z"), value: 1, unit: "m", quantity: "level",
                              kind: "reading", daily: false, median: 1.5 }, VAN))
      .toEqual({ what: "1.00 m", when: "2026-10-20 at 14:00 PDT", norm: "middle level 1.50" });
    expect(chartReadout({ t: Date.parse("2026-10-20T21:00:00Z"), value: 25, unit: "m³/s", quantity: "discharge",
                              kind: "reading", daily: false, median: 1.5 }, VAN))
      .toEqual({ what: "25 m³/s", when: "2026-10-20 at 14:00 PDT", norm: "middle level 1.5" });
  });
  it("names the zoom controls and the gauge switcher in one table", () => {
    expect(CONDITIONS_WORDS.zoom).toEqual({ in: "Zoom in", out: "Zoom out", fit: "Whole chart", group: "Chart zoom" });
    expect(CONDITIONS_WORDS.chartGauge).toBe("CHART THIS GAUGE");
    // (T920) one short faint line over the plot, in the read-out's place
    expect(CONDITIONS_WORDS.zoomHint).toEqual({ touch: "Pinch to zoom. Tap or drag the bar to read values.",
                                                pointer: "Ctrl and scroll to zoom. Point to read a value." });
  });
});

/*
 * SILENT MEMBERS (owner 2026-10-22: "yes they should be hidden but mentioned with a last data time"). A member with no
 * reading at the horizon is not drawn as a row or a pin; ONE line under the table names them, each with when it last
 * had data. Pinned whole, in a fixed zone, against a fixed reference instant.
 */
describe("silent panel members", () => {
  const VAN = "America/Vancouver";
  const REF = Date.parse("2026-10-21T05:00:00Z");          // 2026-10-20 22:00 PDT
  const named = (name: string, over: Partial<DonorFacts>): DonorFacts =>
    row({ route: { path: [], name }, ...over });

  it("is silent only with no reading AT THE HORIZON — a reporting, unrankable gauge still speaks", () => {
    expect(donorSilent(row({ percentile: 0.3 }), { ref: REF })).toBe(false);
    expect(donorSilent(row({ percentile: null }), { ref: REF })).toBe(true);
    expect(donorSilent(row({ percentile: null, observedAt: "2026-10-17T09:00:00-08:00" }), { ref: REF })).toBe(true);
    // Within a day of the reference: "This gauge reports today. The app cannot compare the gauge's reading with past years." — a row, not the line.
    expect(donorSilent(row({ percentile: null, observedAt: "2026-10-20T20:35:00-08:00" }), { ref: REF })).toBe(false);
    expect(donorSilent(row({ percentile: null, realtime: false, observedAt: "2026-10-20T20:35:00-08:00" }),
                       { ref: REF })).toBe(true);
    // A day ahead with no forecast has nothing to say on that day, however fresh its last report.
    expect(donorSilent(row({ percentile: null, observedAt: "2026-10-20T20:35:00-08:00" }),
                       { ref: REF, horizon: 3 })).toBe(true);
    expect(donorSilent(row({ percentile: 0.3 }), { ref: REF, horizon: 3 })).toBe(false);
  });

  it("agrees with what the row would have read (one rule, two sayings)", () => {
    const cases = [row({ percentile: null }), row({ percentile: null, observedAt: "2026-10-20T20:35:00-08:00" }),
                   row({ percentile: null, realtime: false }), row({ percentile: 0.4 })];
    expect(cases.map((r) => [donorSilent(r, { ref: REF }), donorReads(r, { ref: REF })])).toEqual([
      [true, "Not reporting today."],
      [false, "This gauge reports today. The app cannot compare the gauge's reading with past years."],
      [true, "This gauge does not give live readings."],
      [false, "Reads normal · less water than on 6 of 10 days."],
    ]);
  });

  it("stamps the last data short, local and labelled; a day-only report is its own day; another year is named", () => {
    expect(lastDataStamp("2026-10-14T08:00:00-08:00", REF, VAN)).toBe("14 Oct, 09:00 PDT");
    expect(lastDataStamp("2026-10-14", REF, VAN)).toBe("14 Oct");
    expect(lastDataStamp("2025-12-03T08:05:00-08:00", REF, VAN)).toBe("3 Dec 2025, 08:05 PST");
    expect(lastDataStamp("2024-03-03", REF, VAN)).toBe("3 Mar 2024");
    expect(lastDataStamp("2026-10-14T16:00:00Z", REF, "UTC")).toBe("14 Oct, 16:00 UTC");
    expect(lastDataStamp(null, REF, VAN)).toBeNull();
    expect(lastDataStamp("garbage", REF, VAN)).toBeNull();
  });

  it("names every silent member in one line, each with its last data time — the whole string", () => {
    const rows = [
      named("Liard River at Upper Crossing", { station: "10BE001", percentile: null,
                                               observedAt: "2026-10-14T08:00:00-08:00" }),
      named("Coal River", { station: "10BE004", percentile: null, realtime: false }),
      named("Hyland River", { station: "10AD002", percentile: 0.5 }),
      named("Rancheria River", { station: "10AA004", percentile: null, noData: true }),
      row({ station: "10AB001", percentile: null }),
      named("Frances River", { station: "10AB002", percentile: null, realtime: false, observedAt: "2024-03-03" }),
      named("Fresh", { station: "10ZZ001", percentile: null, observedAt: "2026-10-20T20:35:00-08:00" }),
    ];
    expect(silentLine(rows, { ref: REF, zone: VAN })).toBe(
      "Not reporting: Liard River at Upper Crossing (last 14 Oct, 09:00 PDT) · Coal River (no live readings) · "
      + "Rancheria River (has never reported) · 10AB001 (last report date unknown) · "
      + "Frances River (no live readings; last 3 Mar 2024)");
  });

  it("says a day ahead as a missing forecast, and nothing at all when every member speaks", () => {
    const rows = [named("Liard River at Upper Crossing", { percentile: null,
                                                            observedAt: "2026-10-20T20:35:00-08:00" }),
                  named("Hyland River", { percentile: 0.5 })];
    expect(silentLine(rows, { ref: REF, horizon: 3, zone: VAN }))
      .toBe("No forecast for this day: Liard River at Upper Crossing (last 20 Oct, 21:35 PDT)");
    expect(silentLine(rows, { ref: REF, zone: VAN })).toBeNull();
    expect(silentLine([], { ref: REF, zone: VAN })).toBeNull();
  });

  // T157: a member that HAS a forecast that day (flow only under Level, or nothing to rank it against) is not "no
  // forecast". Mutation: the kicker always "No forecast this far ahead" -> fails; `silentMember` ignoring the two new
  // states -> fails ("(last 20 Oct …)" where "(flow forecast only)" belongs).
  it("names why a member with a forecast is not counted a day ahead", () => {
    const rows = [named("Chilliwack River", { percentile: null, aheadWhy: "flow-only",
                                              observedAt: "2026-10-20T20:35:00-08:00" }),
                  named("Bowron River", { percentile: null, aheadWhy: "no-record" }),
                  named("Liard River", { percentile: null, observedAt: "2026-10-20T20:35:00-08:00" }),
                  named("Hyland River", { percentile: 0.5 })];
    expect(silentLine(rows, { ref: REF, horizon: 3, zone: VAN })).toBe("Not used for this day: Chilliwack River "
      + "(flow forecast only) · Bowron River (no past years to compare with) · Liard River (no forecast; last 20 Oct, 21:35 PDT)");
  });
  // T157 review: under "Not used for this day" a member no run reaches lost its reason ("Liard River (last 20 Oct …)"
  // read as if it had a forecast too). Mutation: `silentMember` ignoring `counted` -> the expectation above fails.
});

import { leadGapLine as _gap, LEVEL_ONLY_LEAD as _lo } from "./conditions";
describe("T567 lead gauge words", () => {
  it("says the gap and the level-only lead whole", () => {
    expect(_gap("Wed 12 Nov")).toBe("Wed 12 Nov: this gauge forecasts flow, not water level. Choose Flow to see the flow forecast.");
    expect(_lo).toBe("No gauge here reports flow today. The app picked this gauge by its water level.");
  });
});

describe("(T920) the gauge legend's detail line", () => {
  it("joins the reading, the last report and the facts on one line, the reading's full stop dropped only where more follows", async () => {
    const { donorDetailLine } = await import("./conditions");
    expect(donorDetailLine("Reads normal · more water than on 6 of 10 days.", null, "upstream · 478 km² of land drains to this gauge · 2.9 times different in size"))
      .toBe("Reads normal · more water than on 6 of 10 days · upstream · 478 km² of land drains to this gauge · 2.9 times different in size");
    expect(donorDetailLine("Not reporting today.", "last report Nov 18 at 21:20", null))
      .toBe("Not reporting today · last report Nov 18 at 21:20");
    expect(donorDetailLine("Reads normal.", null, null)).toBe("Reads normal.");
  });
});
