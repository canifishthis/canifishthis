/**
 * Days, in the reader's own time zone (P12b).
 *
 * Every timestamp here is built from LOCAL parts (`new Date(y, m, d, h)`), so the tests mean the same thing in any
 * time zone the suite runs in — which is the point: a spot fished on the evening of the 30th in Vancouver is the 30th,
 * not the 31st in UTC.
 */
import { describe, expect, it } from "vitest";
import { dayLabel, localDate, localDateTime, localStamp, setVisitHour, shiftDay, shiftVisitDay, spotDay, spotHour,
         spotIsoDay, spotStamp, visitSteps, VISIT_QUICK_DAYS } from "./day";

const at = (d: number, h = 9, m = 0) => new Date(2026, 7, d, h, m).getTime();   // August 2026, local

describe("the map's day stepper", () => {
  it("steps a day and says it in words", () => {
    expect(dayLabel(shiftDay(new Date(2026, 9, 10), 1))).toBe("Oct 11");
    expect(dayLabel(shiftDay(new Date(2026, 0, 1), -1))).toBe("Dec 31");
  });
  it("steps a month keeping the day, clamped to the month's end", () => {
    expect(dayLabel(shiftDay(new Date(2026, 9, 10), 1, true))).toBe("Nov 10");
    expect(dayLabel(shiftDay(new Date(2026, 0, 31), 1, true))).toBe("Feb 28");
  });
});

describe("local dates", () => {
  it("names the local day, even late in the evening", () => {
    expect(localDate(at(30, 23, 30))).toBe("2026-08-30");
    expect(localDate(at(1, 0, 5))).toBe("2026-08-01");
  });
  it("names the local day and minute", () => {
    expect(localDateTime(at(30, 7, 5))).toBe("2026-08-30 at 07:05");
  });
});

describe("a stamped time (P16): local, and labelled with its zone", () => {
  // AN INSTANT, NOT LOCAL PARTS: these are the feed's own UTC times, said in a named zone so
  // the expectation does not depend on where the suite runs.
  const t = Date.parse("2026-09-01T11:30:00Z");
  it("says the zone's own clock and names the zone", () => {
    expect(localStamp(t, "America/Vancouver")).toBe("2026-09-01 at 04:30 PDT");
    expect(localStamp(Date.parse("2026-01-15T08:05:00Z"), "America/Vancouver"))
      .toBe("2026-01-15 at 00:05 PST");
    expect(localStamp(t, "UTC")).toBe("2026-09-01 at 11:30 UTC");
  });
  it("crosses midnight into the local day", () => {
    expect(localStamp(Date.parse("2026-09-04T06:00:00Z"), "America/Vancouver"))
      .toBe("2026-09-03 at 23:00 PDT");
  });
  it("is the same day-and-minute form as every other local time, plus its label", () => {
    // Left to the device, the clock part is exactly `localDateTime` — one format everywhere.
    expect(localStamp(t).startsWith(`${localDateTime(t)} `)).toBe(true);
    expect(localStamp(t).length).toBeGreaterThan(localDateTime(t).length + 1);
  });
});

describe("the visit's day and hour, never ahead of now", () => {
  const now = at(30, 14, 20);

  it("refuses a later day that would be in the future, and keeps the visit", () => {
    expect(shiftVisitDay(at(30, 9), 1, now)).toBe(at(30, 9));
    expect(shiftVisitDay(at(28, 9), 1, now)).toBe(at(29, 9));
    expect(shiftVisitDay(at(30, 9), -2, now)).toBe(at(28, 9));
  });

  it("(T1982) moves to today at an hour still to come as now, and never past today", () => {
    expect(shiftVisitDay(at(29, 19), 1, now)).toBe(now);
    expect(shiftVisitDay(at(28, 19), 2, now)).toBe(now);
    expect(shiftVisitDay(at(29, 19), 2, now)).toBe(at(29, 19));
    expect(shiftVisitDay(now, 1, now)).toBe(now);
  });

  it("clamps an hour past now to now", () => {
    expect(setVisitHour(at(30, 9), 16, now)).toBe(now);
    expect(setVisitHour(at(30, 9), 6, now)).toBe(at(30, 6));
    expect(setVisitHour(at(29, 9), 16, now)).toBe(at(29, 16));
  });

  it("says what may be stepped, today at 14:20", () => {
    expect(visitSteps(at(30, 14), now)).toEqual({
      dayOffset: 0, laterDay: false, earlierHour: true, laterHour: false, hour: 14,
      hourLabel: "2 pm", dayText: "Sun 30 Aug",
    });
  });

  it("says what may be stepped, two days ago at midnight", () => {
    expect(visitSteps(at(28, 0), now)).toEqual({
      dayOffset: -2, laterDay: true, earlierHour: false, laterHour: true, hour: 0,
      hourLabel: "12 am", dayText: "Fri 28 Aug",
    });
  });

  it("offers today, yesterday and the day before as one tap each", () => {
    expect(VISIT_QUICK_DAYS).toEqual([["Today", 0], ["Yesterday", -1], ["2 days ago", -2]]);
  });
});

/*
 * (T819 item 10) THE SPOTS' ONE DATE STYLE, "Sun 15 Nov, 5 pm", on the B.C. clock (UTC−7 from 8 Mar 2026): pinned as
 * whole strings from instants, so the suite's own zone moves nothing.
 */
describe("the spots' date style (T819)", () => {
  const t = Date.parse("2026-11-16T00:00:00Z");                       // 5 pm on Sun 15 Nov in B.C.
  it("a visit: day, date, month and the hour", () => {
    expect([spotStamp(t, t), spotDay(t, t), spotHour(t)]).toEqual(["Sun 15 Nov, 5 pm", "Sun 15 Nov", "5 pm"]);
  });
  it("minutes only when there are any; midnight and noon said as a clock says them", () => {
    expect([spotHour(t + 37 * 60_000 + 4 * 3_600_000), spotHour(t + 7 * 3_600_000), spotHour(t - 5 * 3_600_000)])
      .toEqual(["9:37 pm", "12 am", "12 pm"]);
  });
  it("the year only when it is not this year's", () => {
    expect(spotStamp(t, Date.parse("2027-02-01T00:00:00Z"))).toBe("Sun 15 Nov 2026, 5 pm");
  });
  it("a calendar day reads as that day in any zone", () => {
    expect(spotIsoDay("2026-11-15", t)).toBe("Sun 15 Nov");
  });
});
