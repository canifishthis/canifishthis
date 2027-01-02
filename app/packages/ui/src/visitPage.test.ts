import { describe, expect, it } from "vitest";
import type { Spot, Visit } from "@app/data/spots";
import { spotPageView, visitPageView, visitFlow, nextDaysState } from "./visitPage";
import { visitSpot } from "@app/data/spots";

const NOW = Date.UTC(2026, 10, 30, 20);
const visit = (id: string, at: number, over: Partial<Visit> = {}): Visit => ({
  id, visitedAt: at, createdAt: at, notes: "", photos: [], reading: null, weather: null, trace: null, panel: null,
  rating: null, clarity: null, ...over,
});
const spot = (visits: Visit[]): Spot => ({
  id: "spot_1", createdAt: 1, updatedAt: 1, lat: 49.1, lon: -121.9, item: null, waterName: "Vedder River", title: "Crossing tailout",
  about: "", folder: null, visits,
});
const day = (d: number, over: Partial<Visit> = {}) => visit(`v${d}`, Date.UTC(2026, 10, d, 15), over);

describe("spotPageView", () => {
  it("lists the visits NEWEST FIRST whatever order they are stored in, at 1, 3 and 20 visits", () => {
    for (const n of [1, 3, 20]) {
      const vs = Array.from({ length: n }, (_, i) => visit(`v${i + 1}`, Date.UTC(2026, 9, 1 + i, 15)));
      const v = spotPageView(spot([...vs].reverse()), null, NOW);
      expect(v.cards.map((c) => c.id)).toEqual(vs.map((x) => x.id).reverse());
      expect(v.heading).toBe(`Visits · ${n}`);
    }
  });

  it("(T1317 E) a spot with no visit: \"Visits · 0\", no card, the line that none is saved; one with visits has no such line", () => {
    expect(spotPageView(spot([]), "Steelhead", NOW)).toEqual({ title: "Crossing tailout", subtitle: "Vedder River · Steelhead · 0 visits",
      heading: "Visits · 0", cards: [], none: "No visit is saved for this spot yet." });
    expect(spotPageView(spot([day(14)]), null, NOW).none).toBeNull();
  });

  it("heads the page with the water, the folder and the count, and says each card whole", () => {
    const s = spot([day(14, { rating: 2, clarity: 1, notes: "Blown out." }), day(28, { rating: 4, clarity: 3, notes: "Two fish." })]);
    const v = spotPageView(s, "Steelhead", NOW);
    expect(v.title).toBe("Crossing tailout");
    expect(v.subtitle).toBe("Vedder River · Steelhead · 2 visits");
    expect(v.cards[0]!.label).toBe("Sat 28 Nov, day 4 of 5 stars, water 3 of 5 (Stained).");
    expect(v.cards[0]!.stars.stars.filter((x) => x.on)).toHaveLength(4);
    expect(v.cards[0]!.clarity).toEqual({ value: 3, max: 5, word: "Stained", label: "Water clarity 3 of 5: Stained" });
    expect(v.cards[1]!.notes).toBe("Blown out.");
  });

  it("puts the flow pill only on a visit whose record holds a flow", () => {
    const withFlow = day(28, { reading: { station: "S", discharge: 42, level: null, percentile: 0.1, at: "2026-11-28T08:00" } });
    const v = spotPageView(spot([day(14), withFlow]), null, NOW);
    expect(v.cards[0]!.pill?.word).toBe("Low");
    expect(v.cards[1]!.pill).toBeNull();
  });
});

describe("(T1701) the card's trend", () => {
  it("is from the day before the visit, never from the week of a day the visit no longer has", () => {
    const gauge = (date: string) => [{ date, discharge: 80, level: null, dischargePlace: null, levelPlace: null }];
    const reading = { station: "S", discharge: 42, level: null, percentile: 0.5, at: "2026-11-28T08:00" };
    const trend = (date: string) => spotPageView(spot([day(28, { reading, leadUp: { weather: null, station: "S", gauge: gauge(date) } })]), null, NOW).cards[0]!.pill!.trend;
    expect([trend("2026-11-27"), trend("2026-11-25")]).toEqual(["falling", null]);
  });
});

describe("visitPageView", () => {
  it("counts the visit oldest first, titles it on the B.C. clock, and takes its stars and clarity", () => {
    const s = spot([day(28, { rating: 4, clarity: 3 }), day(14), day(7)]);
    const v = visitPageView(s, "v14", NOW);
    expect(v.subtitle).toBe("Vedder River · visit 2 of 3");
    expect(v.title).toBe("Sat 14 Nov, 8:00");
    expect(visitPageView(s, "v28", NOW).clarity.word).toBe("Stained");
    expect(visitPageView(s, "v28", NOW).stars.value).toBe(4);
  });

  it("takes the flow from the reading of the day, else the day's mean, else none", () => {
    const at = Date.UTC(2026, 10, 28, 15);
    const reading = { station: "S", discharge: 42, level: null, percentile: 0.5, at: "2026-11-28T08:00" };
    const same = visitSpot(spot([visit("a", at, { reading })]), "a");
    expect(visitFlow(same)).toEqual({ discharge: 42, percentile: 0.5, atHour: true });
    // a reading of another day is not the visit's: not used
    const other = visitSpot(spot([visit("a", at, { reading: { ...reading, at: "2026-11-20T08:00" } })]), "a");
    expect(visitFlow(other)).toBeNull();
    const dayMean = visitSpot(spot([visit("a", at, { reading: null, dayFlow: { state: "filled", station: "S", date: "2026-11-28", discharge: 40, percentile: 0.3, place: 0.3, source: "feed", filledAt: 1 } })]), "a");
    expect(visitFlow(dayMean)).toEqual({ discharge: 40, percentile: 0.3, atHour: false });
    // the table's "at" flow cell takes the reading only, never the day's mean
    expect(visitPageView(spot([visit("a", at, { dayFlow: dayMean.dayFlow })]), "a", NOW).table.rows[0]!.cells[8]).toBe("");
    expect(visitPageView(spot([visit("a", at, { reading })]), "a", NOW).table.rows[0]!.cells[8]).toBe("42");
  });
});

describe("nextDaysState", () => {
  const view = (days: unknown, over: object = {}) => ({ mode: "predict", heading: "", intro: "intro", best: "", hint: null,
    visit: { top: "", sub: "", label: "" }, days, note: null, age: "", ...over }) as never;
  const day = (date: string, top: string, fraction: number | null, best = false, lead: string | null = null) =>
    ({ date, top, sub: "", score: "", fraction, read: null, basis: null, best, reasons: [], lead, label: `${top} label`, why: [] });

  it("is the forecast row's own state: a tile a day, the best day lit, one sentence", () => {
    const s = nextDaysState(view([day("2026-12-01", "Today", 0.4), day("2026-12-02", "Tomorrow", 0.9, true, "Flow 20% lower."), day("2026-12-03", "Thu", null)]), "Vedder River");
    if (s?.state !== "ready") throw new Error("not ready");
    expect(s.vm.tiles.map((t) => [t.chip, t.on, t.state])).toEqual([["Today", false, "sure"], ["Wed", true, "sure"], ["Thu", false, "missing"]]);
    expect(s.vm.tiles[2]!.percentile).toBeNull();
    expect(s.vm.sentence).toBe("Wed looks most like your best days here: Flow 20% lower.");
  });

  it("(T1379) the ring follows the tapped day, and sits on the best day until a tap", () => {
    const v = view([day("2026-12-01", "Today", 0.4), day("2026-12-02", "Tomorrow", 0.9, true), day("2026-12-03", "Thu", 0.2)]);
    const on = (picked: number | null) => { const s = nextDaysState(v, "x", picked); if (s?.state !== "ready") throw new Error("not ready"); return s.vm.tiles.map((t) => t.on); };
    expect(on(null)).toEqual([false, true, false]);
    expect(on(2)).toEqual([false, false, true]);
    expect(on(0)).toEqual([true, false, false]);
  });

  it("says why nothing can be compared, and draws nothing before the forecast is read", () => {
    expect(nextDaysState(view(null, { note: "Nothing recorded." }), "x")).toEqual({ state: "none", line: "Nothing recorded." });
    expect(nextDaysState(null, "x")).toBeNull();
  });
});

describe("a visit whose day was changed (record of another day)", () => {
  const old = Date.UTC(2026, 10, 28, 15);
  const base = visit("a", old - 86_400_000, {
    weather: { tempC: 6, windKph: 8, windDir: null, rain3h: null, pressureHpa: 1012, code: 3, window: null, at: "2026-11-28T08:00" },
    dayFlow: { state: "filled", station: "S", date: "2026-11-28", discharge: 40, percentile: 0.3, place: 0.3, source: "feed", filledAt: 1 } });
  it("says the readings are of the old day, drops the hour columns, and takes no flow from the old day", () => {
    const v = visitPageView(spot([base]), "a", NOW);
    expect(v.stale).toBe("The readings below are for Sat 28 Nov, not for this visit's day. The app could not load the readings again. The app does not show the hours or the summary.");
    expect(v.table.cols.every((c) => c.group === "day")).toBe(true);
    expect(visitFlow(visitSpot(spot([base]), "a"))).toBeNull();
  });
  it("says nothing of a visit read for its own day", () => {
    expect(visitPageView(spot([{ ...base, visitedAt: old }]), "a", NOW).stale).toBeNull();
  });
});

describe("visitPageView table readings (T1317)", () => {
  const AT = Date.UTC(2026, 10, 28, 14, 30);
  const s = (v: Partial<Visit>) => spot([visit("v1", AT, v)]);
  const cells = (sp: Spot, key: string) => visitPageView(sp, "v1", AT + 3_600_000).table.rows.find((r) => r.key === key)!.cells;
  const sample = (o: object) => ({ at: null, tempC: 5, cloudPct: 0, pressureHpa: 1010, humidityPct: null, rainMm: 0, windKph: 0, ...o });
  const weather = { tempC: 6, windKph: 8, windDir: null, rain3h: null, pressureHpa: 1012, code: 3, at: "2026-11-28T07:00",
                    window: { before: sample({}), at: sample({}), after: sample({ rainMm: 2, windKph: 11 }) } };

  it("a NEW visit's dry, calm hours say 0 and its unheld cells say nothing", () => {
    const sp = s({ weather: weather as never });
    expect([cells(sp, "rain").slice(7), cells(sp, "wind").slice(7), cells(sp, "cloud").slice(7)]).toEqual([["0", "0", "2"], ["0", "0", "11"], ["0", "0", "0"]]);
    expect(cells(sp, "flow").slice(7)).toEqual(["", "", ""]);
  });
  it("an OLD visit (no hourly rain, wind or flow, no daily cloud) is blank there, whatever its stored wind", () => {
    const old = { ...weather, window: { before: null, at: null, after: null } };
    const sp = s({ weather: old as never });
    expect(cells(sp, "rain").slice(7)).toEqual(["", "", ""]);
    expect(cells(sp, "cloud").every((c) => c === "")).toBe(true);
    expect(cells(sp, "flow").every((c) => c === "")).toBe(true);
  });
});
