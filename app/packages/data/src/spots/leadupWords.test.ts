/**
 * S1: the words a spot's week-before strip and its photographs are shown with, pinned whole (AGENTS 33, P12).
 */
import { describe, expect, it } from "vitest";
import { CONDITIONS_WORDS, placeInBand } from "@app/core";
import type { DailyGauge, DailyWeather } from "./model";
import { LEAD_UP_WORDS, leadUpDayLabel, leadUpGaugeCells, leadUpGaugeMeta, leadUpGaugePending, leadUpGaugeSentence,
         leadUpGaugeTrend, leadUpQuantity, leadUpUnit, leadUpRainLine, leadUpRows, leadUpWeatherCells, leadUpWeatherPending,
         leadUpWeatherSentence,
         photoFailed, PHOTO_WORDS, removePhotoLabel, skyWord, staleSpotsLine } from "./words";

const w = (date: string, over: Partial<DailyWeather> = {}): DailyWeather =>
  ({ date, maxC: 18.4, minC: 8.6, precipMm: 4.2, windMaxKph: 21.7, code: 61, ...over });
const g = (date: string, discharge: number | null, place: DailyGauge["dischargePlace"],
           level: number | null = null, levelPlace: DailyGauge["levelPlace"] = null): DailyGauge =>
  ({ date, discharge, level, dischargePlace: place, levelPlace });

describe("a lead-up weather day", () => {
  it("heads its column with the local weekday and date, in the spots' one style (T819)", () => {
    expect(leadUpDayLabel("2026-08-23")).toBe("Sun 23 Aug");
  });

  it("is drawn as whole cells: high over low, the units in the row labels (T819 item 8)", () => {
    expect(leadUpWeatherCells(w("2026-08-23"), "metric")).toEqual(
      { day: "Sun 23 Aug", weekday: "Sun", date: "23 Aug", sky: "Rain", high: "18°", low: "9°", rain: "4.2", wind: "22",
        icon: "cloudRain", band: 2 });
    expect(leadUpRows("metric")).toEqual({ day: "Day", sky: "Sky", temp: "High / low °C", rain: "Rain mm", wind: "Wind km/h" });
  });

  it("draws a day with nothing recorded as dashes, never as a neighbour's values", () => {
    expect(leadUpWeatherCells({ date: "2026-08-26", maxC: null, minC: null, precipMm: null, windMaxKph: null,
                                code: null }, "metric")).toEqual(
      { day: "Wed 26 Aug", weekday: "Wed", date: "26 Aug", sky: "—", high: "—", low: "—", rain: "—", wind: "—",
        icon: null, band: 0 });
  });

  it("is said whole, for a screen reader", () => {
    expect(leadUpWeatherSentence(w("2026-08-23"), "metric"))
      .toBe("Sun 23 Aug: rain, high 18°C, low 9°C, 4.2 mm of rain, wind up to 22 km/h");
    expect(leadUpWeatherSentence(w("2026-08-24", { precipMm: 0, code: 0, minC: null }), "metric"))
      .toBe("Mon 24 Aug: clear, high 18°C, no rain, wind up to 22 km/h");
    expect(leadUpWeatherSentence({ date: "2026-08-26", maxC: null, minC: null, precipMm: null,
                                   windMaxKph: null, code: null }, "metric"))
      // a day with nothing at all is one the service had not sent yet: a refresh asks for it again
      .toBe("Wed 26 Aug: no weather for this day yet");
  });

  it("names the sky by the WMO code's group", () => {
    expect([0, 1, 2, 3, 45, 51, 61, 66, 71, 80, 85, 95, 7, null].map(skyWord)).toEqual(
      ["Clear", "Fair", "Fair", "Cloud", "Fog", "Drizzle", "Rain", "Ice", "Snow", "Showers", "Snow", "Storm",
       "—", "—"]);
  });
});

describe("the week's rain", () => {
  it("totals what was recorded and counts the wet days (1 mm or more)", () => {
    expect(leadUpRainLine([w("2026-08-23", { precipMm: 4.2 }), w("2026-08-24", { precipMm: 0.4 }),
                           w("2026-08-25", { precipMm: 12 })], "metric"))
      .toBe("16.6 mm of rain in the week before, on 2 days.");
  });

  it("says a dry week is a dry week", () => {
    expect(leadUpRainLine([w("2026-08-23", { precipMm: 0 }), w("2026-08-24", { precipMm: 0 })], "metric"))
      .toBe("No rain in the week before.");
  });

  it("(T1674) drizzle that made no day wet says so; a trace under 0.05 mm in all is no rain", () => {
    expect(leadUpRainLine([w("2026-08-23", { precipMm: 0.1 }), w("2026-08-24", { precipMm: 0.3 }), w("2026-08-25", { precipMm: null })], "metric"))
      .toBe("0.4 mm of rain in the week before, less than 1 mm on any day (1 day not recorded).");
    expect(leadUpRainLine([w("2026-08-23", { precipMm: 0.04 })], "metric")).toBe("No rain in the week before.");
  });

  it("says how many days it could not count", () => {
    expect(leadUpRainLine([w("2026-08-23", { precipMm: 1 }), w("2026-08-24", { precipMm: null }),
                           w("2026-08-25", { precipMm: null })], "metric"))
      .toBe("1 mm of rain in the week before, on 1 day (2 days not recorded).");
  });

  it("says nothing when no day was recorded", () => {
    expect(leadUpRainLine([w("2026-08-23", { precipMm: null })], "metric")).toBeNull();
  });
});

describe("the station's daily means", () => {
  // the 24th: the feed had been published past it and held nothing — settled
  const week = [g("2026-08-23", 50, 0.625), { ...g("2026-08-24", null, null), none: true as const },
                g("2026-08-25", 9.137, "below"),
                g("2026-08-26", 120, "above"), g("2026-08-27", 20, 0.25)];

  it("shows the quantity the spot's reading declares, never the one the days happen to hold (T106)", () => {
    const both = [g("2026-08-23", 5.46, 0.5, 4.162, 0.4)];
    expect(leadUpQuantity(both, { parameter: "level" })).toBe("level");
    expect(leadUpQuantity(both, { parameter: "discharge" })).toBe("discharge");
    // undeclared (a spot saved before T106): discharge, the publisher's own default
    expect(leadUpQuantity(week, {})).toBe("discharge");
    expect(leadUpQuantity(week, null)).toBe("discharge");
    expect(leadUpQuantity([g("2026-08-23", null, null, 1.42, 0.5)], { parameter: "level" })).toBe("level");
    // no mean in the declared quantity: nothing to draw, not the other quantity's numbers under its heading
    expect(leadUpQuantity([g("2026-08-23", null, null, 1.42, 0.5)], { parameter: "discharge" })).toBeNull();
    expect(leadUpQuantity([g("2026-08-23", null, null)], { parameter: "level" })).toBeNull();
  });

  it("names each quantity's unit in the Conditions words, one spelling (T80 1)", () => {
    expect({ discharge: leadUpUnit("discharge"), level: leadUpUnit("level") }).toEqual(CONDITIONS_WORDS.unit);
  });

  it("draws each day as a value and its place in the envelope", () => {
    expect(week.map((d) => leadUpGaugeCells(d, "discharge"))).toEqual([
      { value: "50", place: "more than 6 of 10 days" }, { value: "—", place: "" }, { value: "9.14", place: "less than 9+ of 10 days" },
      { value: "120", place: "more than 9+ of 10 days" }, { value: "20", place: "less than 8 of 10 days" }]);
    expect(leadUpGaugeCells(g("2026-08-23", null, null, 1.4231, 0.5), "level"))
      .toEqual({ value: "1.42", place: "less than 5 of 10 days" });
  });

  it("says each day whole", () => {
    expect(week.map((d) => leadUpGaugeSentence(d, "discharge"))).toEqual([
      "Sun 23 Aug: 50 m³/s, more water than on 6 of 10 days at this time of year",
      "Mon 24 Aug: no daily mean recorded",
      "Tue 25 Aug: 9.14 m³/s, less water than on at least 9 of 10 days at this time of year",
      "Wed 26 Aug: 120 m³/s, more water than on at least 9 of 10 days at this time of year",
      "Thu 27 Aug: 20 m³/s, less water than on 8 of 10 days at this time of year",
    ]);
    expect(leadUpGaugeSentence(g("2026-08-23", 3.2, null), "discharge"))
      .toBe("Sun 23 Aug: 3.2 m³/s, no record to compare it with");
  });

  it("says a value ON p10 / p90 truthfully: the ranking clamps at the edge, so the words say 'at or' (T107 review)", () => {
    // A dry creek at 0 on a day whose p10 is 0 cannot be BELOW it. Mutation pin: "below the 10th" / "<p10" fails here.
    const onEdge = [g("2026-08-23", 0, placeInBand(0, [0, 0.1, 0.2, 0.4, 1.7])),
                    g("2026-08-24", 1.7, placeInBand(1.7, [0, 0.1, 0.2, 0.4, 1.7])),
                    // (T1685) dry in half the years: the middle of the levels it ties with, not the lowest
                    g("2026-08-25", 0, placeInBand(0, [0, 0, 0, 0.4, 1.7]))];
    expect(onEdge.map((d) => [leadUpGaugeSentence(d, "discharge"), leadUpGaugeCells(d, "discharge").place])).toEqual([
      ["Sun 23 Aug: 0 m³/s, less water than on at least 9 of 10 days at this time of year", "less than 9+ of 10 days"],
      ["Mon 24 Aug: 1.7 m³/s, more water than on at least 9 of 10 days at this time of year", "more than 9+ of 10 days"],
      ["Tue 25 Aug: 0 m³/s, less water than on 7 of 10 days at this time of year", "less than 7 of 10 days"],
    ]);
  });

  it("says a day the station had not published yet apart from a day with nothing in it (owner bug 2026-10-22)", () => {
    const later = g("2026-08-28", null, null);                     // no `none`: still to come
    expect(leadUpGaugeCells(later, "discharge")).toEqual({ value: "—", place: "not yet" });
    expect(leadUpGaugeSentence(later, "discharge")).toBe("Fri 28 Aug: no daily mean published yet");
    expect([1, 3].map(leadUpGaugePending)).toEqual([
      "The station had not published 1 of these days yet. Refresh fills it in.",
      "The station had not published 3 of these days yet. Refresh fills them in."]);
    expect([1, 2].map(leadUpWeatherPending)).toEqual([
      "1 day had no weather from Open-Meteo yet. Refresh fills it in.",
      "2 days had no weather from Open-Meteo yet. Refresh fills them in."]);
  });

  it("names the week's direction from its first and last known days", () => {
    expect(leadUpGaugeTrend(week, "discharge")).toBe("Flow fell over the week: 50 → 20 m³/s");
    expect(leadUpGaugeTrend([g("2026-08-23", 20, null), g("2026-08-29", 30, null)], "discharge"))
      .toBe("Flow rose over the week: 20 → 30 m³/s");
    expect(leadUpGaugeTrend([g("2026-08-23", 41.2, null), g("2026-08-29", 42, null)], "discharge"))
      .toBe("Flow held steady over the week: 41.2 → 42 m³/s");
    expect(leadUpGaugeTrend([g("2026-08-23", null, null, 1.2), g("2026-08-29", null, null, 1.21)], "level"))
      .toBe("Level held steady over the week: 1.20 → 1.21 m");
    expect(leadUpGaugeTrend([g("2026-08-23", null, null, 1.2), g("2026-08-29", null, null, 1.35)], "level"))
      .toBe("Level rose over the week: 1.20 → 1.35 m");
  });

  it("claims no direction from fewer than two days", () => {
    expect(leadUpGaugeTrend([g("2026-08-23", 20, null), g("2026-08-24", null, null)], "discharge")).toBeNull();
  });

  it("names the station, and says when the week was filled in afterwards", () => {
    expect(leadUpGaugeMeta("08MH001", false)).toBe("08MH001 · daily means");
    expect(leadUpGaugeMeta("08MH001", true)).toBe("08MH001 · daily means · filled in afterwards");
  });
});

describe("the fixed words", () => {
  it("are whole sentences", () => {
    expect(LEAD_UP_WORDS).toEqual({
      heading: "The week before",
      weatherMissing: "The week's weather was not recorded.",
      gaugeNone: "No gauge speaks for this water, so there are no daily flows for the week.",
      gaugeMissing: "The station's daily means for the week could not be read.",
      gaugeEmpty: "The station has no daily means for that week.",
      weatherFilledIn: "Weather from Open-Meteo.com (CC BY 4.0) · filled in afterwards",
      weatherSource: "Weather from Open-Meteo.com (CC BY 4.0)",
      notRecorded: "The week before this visit was not recorded — it can be filled in from the days themselves.",
      someDaysPending:
        "Some days of the week before were not available yet when this was saved — they'll fill in once published.",
    });
    expect(PHOTO_WORDS).toEqual({
      heading: "Photographs",
      libraryShort: "Photos",
      cameraShort: "Camera",
      library: "Add from photos",
      camera: "Take a photo",
      remove: "Remove photo",
      missing: "This photo is no longer on this device.",
      adding: "Adding the photo…",
      addingMany: "Adding the photos…",
      close: "Close photo",
      previous: "Previous photo",
      next: "Next photo",
    });
  });

  it("counts the spots with something still to fill in, whole", () => {
    expect([1, 3].map(staleSpotsLine)).toEqual([
      "1 spot is missing the weather or the flow from the day it was pinned, or the week before it.",
      "3 spots are missing the weather or the flow from the day they were pinned, or the week before it."]);
  });

  it("labels each photo's remove button apart", () => {
    expect([1, 2].map(removePhotoLabel)).toEqual(["Remove photo 1", "Remove photo 2"]);
  });

  it("says a failed photo whole", () => {
    expect(photoFailed(new Error("camera permission refused")))
      .toBe("The photo was not added (camera permission refused). Nothing else changed.");
  });
});

describe("(T1982, r77-choices-4) the week in imperial units", () => {
  it("the cells, the row names, the day said whole and the rain line are all °F, in and mph", () => {
    const day = w("2026-08-23");
    const { high, low, rain, wind, band } = leadUpWeatherCells(day, "imperial");
    expect([high, low, rain, wind, band]).toEqual(["65°", "47°", "0.17", "13", 2]);
    expect(leadUpRows("imperial")).toEqual({ day: "Day", sky: "Sky", temp: "High / low °F", rain: "Rain in", wind: "Wind mph" });
    expect(leadUpWeatherSentence(day, "imperial")).toBe("Sun 23 Aug: rain, high 65°F, low 47°F, 0.17 in of rain, wind up to 13 mph");
    expect(leadUpRainLine([day], "imperial")).toBe("0.17 in of rain in the week before, on 1 day.");
    expect(leadUpRainLine([w("2026-08-23", { precipMm: 0.6 })], "imperial"))
      .toBe("0.02 in of rain in the week before, less than 0.04 in on any day.");
  });
});
