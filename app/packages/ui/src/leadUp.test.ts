/**
 * S1: what the week-before strip draws, decided once (rule 25) — every string whole (AGENTS 33).
 */
import { describe, expect, it } from "vitest";
import type { DailyGauge, DailyWeather, LeadUp } from "@app/data/spots";
import { leadUpView } from "./leadUp";

const WEEK = ["2026-08-23", "2026-08-24", "2026-08-25", "2026-08-26", "2026-08-27", "2026-08-28", "2026-08-29"];
const weather: DailyWeather[] = WEEK.map((date, i) => (
  { date, maxC: 16 + i, minC: 8, precipMm: i === 3 ? null : i === 1 ? 6 : 0, windMaxKph: 10, code: i === 1 ? 61 : 1 }));
// the 25th: the feed had been published past it and held nothing (settled, `none`)
const gauge: DailyGauge[] = WEEK.map((date, i) => (
  { date, discharge: i === 2 ? null : 50 - i * 5, level: null,
    dischargePlace: i === 2 ? null : i === 6 ? "below" : 0.5, levelPlace: null, ...(i === 2 ? { none: true } : {}) }));

describe("leadUpView", () => {
  it("(T1982) follows the reader's units, the row names and the rain line too", () => {
    const v = leadUpView({ weather, station: "08MH001", gauge }, null, undefined, "imperial")!.weather!;
    expect([v.rows.temp, v.days[1]!.high, v.days[1]!.rain, v.days[1]!.wind, v.rain]).toEqual(
      ["High / low °F", "63°", "0.24", "6", "0.24 in of rain in the week before, on 1 day (1 day not recorded)."]);
  });

  it("draws a recorded week whole", () => {
    expect(leadUpView({ weather, station: "08MH001", gauge })).toEqual({
      heading: "The week before",
      weather: {
        rows: { day: "Day", sky: "Sky", temp: "High / low °C", rain: "Rain mm", wind: "Wind km/h" },
        days: [
          { label: "Sun 23 Aug: fair, high 16°C, low 8°C, no rain, wind up to 10 km/h",
            day: "Sun 23 Aug", weekday: "Sun", date: "23 Aug", sky: "Fair", high: "16°", low: "8°", rain: "0", wind: "10", icon: "cloudSun", band: 0 },
          { label: "Mon 24 Aug: rain, high 17°C, low 8°C, 6 mm of rain, wind up to 10 km/h",
            day: "Mon 24 Aug", weekday: "Mon", date: "24 Aug", sky: "Rain", high: "17°", low: "8°", rain: "6", wind: "10", icon: "cloudRain", band: 2 },
          { label: "Tue 25 Aug: fair, high 18°C, low 8°C, no rain, wind up to 10 km/h",
            day: "Tue 25 Aug", weekday: "Tue", date: "25 Aug", sky: "Fair", high: "18°", low: "8°", rain: "0", wind: "10", icon: "cloudSun", band: 0 },
          { label: "Wed 26 Aug: fair, high 19°C, low 8°C, wind up to 10 km/h",
            day: "Wed 26 Aug", weekday: "Wed", date: "26 Aug", sky: "Fair", high: "19°", low: "8°", rain: "—", wind: "10", icon: "cloudSun", band: 0 },
          { label: "Thu 27 Aug: fair, high 20°C, low 8°C, no rain, wind up to 10 km/h",
            day: "Thu 27 Aug", weekday: "Thu", date: "27 Aug", sky: "Fair", high: "20°", low: "8°", rain: "0", wind: "10", icon: "cloudSun", band: 0 },
          { label: "Fri 28 Aug: fair, high 21°C, low 8°C, no rain, wind up to 10 km/h",
            day: "Fri 28 Aug", weekday: "Fri", date: "28 Aug", sky: "Fair", high: "21°", low: "8°", rain: "0", wind: "10", icon: "cloudSun", band: 0 },
          { label: "Sat 29 Aug: fair, high 22°C, low 8°C, no rain, wind up to 10 km/h",
            day: "Sat 29 Aug", weekday: "Sat", date: "29 Aug", sky: "Fair", high: "22°", low: "8°", rain: "0", wind: "10", icon: "cloudSun", band: 0 },
        ],
        rain: "6 mm of rain in the week before, on 1 day (1 day not recorded).",
        source: "Weather from Open-Meteo.com (CC BY 4.0)",
        pending: null,
      },
      weatherNote: null,
      gauge: {
        unit: "m³/s",
        days: [
          { label: "Sun 23 Aug: 50 m³/s, less water than on 5 of 10 days at this time of year", day: "Sun 23 Aug", value: "50", place: "less than 5 of 10 days" },
          { label: "Mon 24 Aug: 45 m³/s, less water than on 5 of 10 days at this time of year", day: "Mon 24 Aug", value: "45", place: "less than 5 of 10 days" },
          { label: "Tue 25 Aug: no daily mean recorded", day: "Tue 25 Aug", value: "—", place: "" },
          { label: "Wed 26 Aug: 35 m³/s, less water than on 5 of 10 days at this time of year", day: "Wed 26 Aug", value: "35", place: "less than 5 of 10 days" },
          { label: "Thu 27 Aug: 30 m³/s, less water than on 5 of 10 days at this time of year", day: "Thu 27 Aug", value: "30", place: "less than 5 of 10 days" },
          { label: "Fri 28 Aug: 25 m³/s, less water than on 5 of 10 days at this time of year", day: "Fri 28 Aug", value: "25", place: "less than 5 of 10 days" },
          { label: "Sat 29 Aug: 20 m³/s, less water than on at least 9 of 10 days at this time of year", day: "Sat 29 Aug", value: "20",
            place: "less than 9+ of 10 days" },
        ],
        trend: "Flow fell over the week: 50 → 20 m³/s",
        meta: "08MH001 · daily means",
        pending: null,
      },
      gaugeNote: null,
    });
  });

  it("says a filled-in week was filled in, on both halves", () => {
    const v = leadUpView({ weather, station: "08MH001", gauge, backfilled: true })!;
    expect([v.weather!.source, v.gauge!.meta]).toEqual([
      "Weather from Open-Meteo.com (CC BY 4.0) · filled in afterwards",
      "08MH001 · daily means · filled in afterwards"]);
  });

  it("says it only under the half a refresh filled", () => {
    const v = leadUpView({ weather, station: "08MH001", gauge, backfilled: true, filledIn: { gauge: true } })!;
    expect([v.weather!.source, v.gauge!.meta]).toEqual([
      "Weather from Open-Meteo.com (CC BY 4.0)", "08MH001 · daily means · filled in afterwards"]);
  });

  it("says why a half is missing instead of drawing an empty grid", () => {
    const say = (lu: LeadUp) => { const v = leadUpView(lu)!; return [v.weatherNote, v.gaugeNote, !!v.weather, !!v.gauge]; };
    expect(say({ weather: null, station: null, gauge: null })).toEqual([
      "The week's weather was not recorded.",
      "No gauge speaks for this water, so there are no daily flows for the week.", false, false]);
    expect(say({ weather, station: "08MH001", gauge: null })).toEqual([
      null, "The station's daily means for the week could not be read.", true, false]);
    expect(say({ weather, station: "08MH001",
                 gauge: WEEK.map((date) => ({ date, discharge: null, level: null, dischargePlace: null,
                                              levelPlace: null, none: true })) })).toEqual([
      null, "The station has no daily means for that week.", true, false]);
    // a week saved before the feed had published any of it: still to come, never "nothing for that week"
    expect(say({ weather, station: "08MH001",
                 gauge: WEEK.map((date) => ({ date, discharge: null, level: null, dischargePlace: null,
                                              levelPlace: null })) })).toEqual([
      null, "The station had not published 7 of these days yet. Refresh fills them in.", true, false]);
  });

  it("says which days were not available yet, under their row, instead of leaving them empty (owner bug 2026-10-22)",
     () => {
    const v = leadUpView({
      weather: weather.map((d, i) => (i === 6 ? { date: d.date, maxC: null, minC: null, precipMm: null,
                                                  windMaxKph: null, code: null } : d)),
      station: "08MH001",
      gauge: gauge.map((d, i) => (i >= 4 ? { date: d.date, discharge: null, level: null, dischargePlace: null,
                                             levelPlace: null } : d)),
    })!;
    expect(v.weather!.pending).toBe("1 day had no weather from Open-Meteo yet. Refresh fills it in.");
    expect(v.weather!.days[6]!.label).toBe("Sat 29 Aug: no weather for this day yet");
    expect(v.gauge!.pending).toBe("The station had not published 3 of these days yet. Refresh fills them in.");
    expect(v.gauge!.days.slice(4).map((d) => [d.value, d.place, d.label])).toEqual([
      ["—", "not yet", "Thu 27 Aug: no daily mean published yet"],
      ["—", "not yet", "Fri 28 Aug: no daily mean published yet"],
      ["—", "not yet", "Sat 29 Aug: no daily mean published yet"]]);
    // the settled gap on the 25th stays a plain gap
    expect(v.gauge!.days[2]).toEqual({ label: "Tue 25 Aug: no daily mean recorded", day: "Tue 25 Aug", value: "—",
                                       place: "" });
  });

  it("shows the reading's declared quantity, else the one frozen beside the days — never 'no daily means' over levels (T106 review)",
     () => {
    const levels: DailyGauge[] = WEEK.map((date, i) => (
      { date, discharge: null, level: 1 + i / 10, dischargePlace: null, levelPlace: 0.5 }));
    const lu: LeadUp = { weather, station: "08MH001", gauge: levels };
    const say = (v: ReturnType<typeof leadUpView>) => [v!.gauge?.unit ?? null, v!.gauge?.trend ?? null, v!.gaugeNote];
    // saved offline: the reading declares nothing; the refresh froze the feed's "level" beside the days
    const offline = { station: "08MH001", discharge: null, level: null, percentile: null, at: null };
    expect([say(leadUpView({ ...lu, parameter: "level" }, offline)),
            say(leadUpView(lu, { ...offline, parameter: "level" })),
            // the reading's declaration wins over the days' (both from the one publisher; the row shows the reading's)
            say(leadUpView({ ...lu, parameter: "discharge" }, { ...offline, parameter: "level" })),
            // nothing declared anywhere (saved before T106): discharge, core's default — and a level-only week has none
            say(leadUpView(lu, offline))]).toEqual([
      ["m", "Level rose over the week: 1.00 → 1.60 m", null],
      ["m", "Level rose over the week: 1.00 → 1.60 m", null],
      ["m", "Level rose over the week: 1.00 → 1.60 m", null],
      [null, null, "The station has no daily means for that week."]]);
  });

  it("draws nothing for a spot with no lead-up — the refresh line says why", () => {
    expect(leadUpView(null)).toBeNull();
    expect(leadUpView(undefined)).toBeNull();
  });
});
