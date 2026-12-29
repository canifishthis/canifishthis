/** T51: what the "Days like your visit" strip draws (whole), and the hook: last fetched at once, fresh when online. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, renderHook } from "@testing-library/react";
import { spotOf, type LikeFetched, type LikeSources, type VisitSpot } from "@app/data/spots";
import { likeVisitView, useLikeVisit, type LikeVisitView } from "./likeVisit";
import type { Connectivity } from "./imagery";

afterEach(cleanup);
const settle = () => act(async () => { for (let i = 0; i < 4; i++) await Promise.resolve(); });

const VISIT = new Date(2026, 7, 30, 9, 20).getTime();
const NOW = new Date(2026, 9, 22, 10).getTime();
const visit: VisitSpot = {
  id: "s1", createdAt: VISIT, updatedAt: VISIT, visitedAt: VISIT, lat: 49.1, lon: -121.96, item: null,
  waterName: null, title: "", about: "", folder: null, rating: null, clarity: null, visitId: "s1",
  notes: "", photos: [], trace: null, panel: null,
  reading: { station: "08MH016", discharge: 41.2, level: null, percentile: 0.42, at: "x" },
  weather: { tempC: 14, windKph: 8, windDir: 210, rain3h: 0, pressureHpa: 1014, code: 3, at: "x",
             window: { before: null, after: null,
                       at: { at: "2026-08-30T09:00", tempC: 14, cloudPct: 40, pressureHpa: 1014, humidityPct: 70 } } },
  leadUp: { station: "08MH016", gauge: null,
            weather: [23, 24, 25, 26, 27, 28, 29].map((d) => ({ date: `2026-08-${d}`, maxC: 20, minC: 9,
                                                              precipMm: d >= 27 ? 1 : 0, windMaxKph: 10, code: 1 })) },
};
const spot = spotOf(visit);
// the visit's rain window: 1 + 1 + 1 = 3 mm
const days = ["2026-10-19", "2026-10-20", "2026-10-21", "2026-10-22", "2026-10-23", "2026-10-24", "2026-10-25", "2026-10-26"];
const FETCHED: LikeFetched = {
  weatherAt: NOW - 2 * 3_600_000, flowAt: NOW - 3_600_000,
  weather: { days: days.map((date) => ({ date, precipMm: 1 })),
             hours: days.map((date) => ({ at: `${date}T09:00`, tempC: date === "2026-10-23" ? 8 : 14, windKph: 8,
                                          cloudPct: 40, pressureHpa: 1014 })) },
  flow: { "2026-10-22": 0.42, "2026-10-23": 0.67, "2026-10-25": 0.42 }, flowNow: "2026-10-22",
};

describe("likeVisitView", () => {
  it("draws the visit and five days whole: the tier order, a day with no flow forecast on the weather only, the closest day marked", () => {
    const v = likeVisitView(spot, FETCHED, false, NOW);
    expect([v.heading, v.intro, v.visit, v.age, v.note]).toEqual([
      "Days like your visit",
      "This shows how similar each of the next 5 days is to the day you were here. River flow and rain in the "
        + "3 days before count most. Cloud and air pressure count next. Air temperature and wind count least.",
      { top: "Your visit", sub: "Sun 30 Aug", label: "Your visit, Sun 30 Aug: the day the others are compared with." },
      "Forecast checked 2h ago.", null]);
    const ALL = ["Flow: the same", "Rain in the 3 days before: the same", "Cloud: the same", "Pressure: the same",
                 "Air temperature: the same", "Wind: the same"];
    const WEATHER = "No flow forecast for this day. The score uses weather only.";
    expect(v.days!.map((d) => [d.date, d.score, d.read, d.basis, d.best, d.reasons])).toEqual([
      ["2026-10-22", "100%", "Very similar", null, true, ALL],
      // flow 25 of 100 up and the air 6° down, each half-way to its span: 1 − 0.25×0.5 − 0.1×0.5 = 82.5 → 83
      ["2026-10-23", "83%", "Similar", null, false,
        ["Flow: More water for the time of year than on your visit", "Rain in the 3 days before: the same", "Cloud: the same", "Pressure: the same",
         "Air temperature: 6° cooler", "Wind: the same"]],
      // (T1989) no forecast reaches the 24th and 26th: the weather only, said; never today's flow again
      ["2026-10-24", "100%", "Very similar", WEATHER, false, ALL.slice(1)],
      ["2026-10-25", "100%", "Very similar", null, false, ALL],
      ["2026-10-26", "100%", "Very similar", WEATHER, false, ALL.slice(1)]]);
    expect(v.days![2]!.why.slice(0, 2)).toEqual([WEATHER, "Flow: no flow forecast for this day. Not scored."]);
  });

  it("a station with no reading at all falls back to the weather only, said", () => {
    const none: LikeFetched = { ...FETCHED, flow: null, flowNow: null };
    const d = likeVisitView(spot, none, false, NOW).days![2]!;
    expect([d.score, d.basis, d.reasons.includes("Flow: the same")]).toEqual(
      ["100%", "No flow forecast for this day. The score uses weather only.", false]);
  });

  it("T171: every forecast day carries flow; a day ELF forecast says 'low-water model' and gives the caveat", () => {
    const every: LikeFetched = { ...FETCHED,
      flow: { "2026-10-22": 0.42, "2026-10-23": 0.67, "2026-10-24": 0.42, "2026-10-25": 0.42, "2026-10-26": 0.17 },
      flowModels: { "2026-10-23": { model: "CLEVER" }, "2026-10-24": { model: "CLEVER" },
                    "2026-10-25": { model: "COFFEE" }, "2026-10-26": { model: "ELF", lowWater: true } } };
    const v = likeVisitView(spot, every, false, NOW);
    expect(v.days!.map((d) => [d.date, d.score, d.basis])).toEqual([
      ["2026-10-22", "100%", null], ["2026-10-23", "83%", null], ["2026-10-24", "100%", null],
      ["2026-10-25", "100%", null], ["2026-10-26", "88%", "low-water model"]]);
    expect(v.days![4]!.why).toEqual([
      "Flow: less than 6 of 10 days then, less than 8 of 10 days forecast by ELF. Less water for the time of year than on your visit: 50% similar, 25% of the score.",
      "Rain in the 3 days before: 3 mm then, 3 mm forecast. The same: 100% similar, 25% of the score.",
      "Cloud: 40% then, 40% forecast at 09:00. The same: 100% similar, 15% of the score.",
      "Pressure: 1014 hPa then, 1014 hPa forecast at 09:00. The same: 100% similar, 15% of the score.",
      "Air temperature: 14°C then, 14°C forecast at 09:00. The same: 100% similar, 10% of the score.",
      "Wind: 8 km/h then, 8 km/h forecast at 09:00. The same: 100% similar, 10% of the score.",
      "ELF cannot predict a rise. ELF is a low-water model. ELF only continues the river's recent fall. ELF does not use rain or snow melt.",
    ]);
  });

  it("(T2117) a day whose forecast starts far from the reading says so under the flow, and with no more words for the others", () => {
    const f: LikeFetched = { ...FETCHED, flow: { "2026-10-22": 0.42, "2026-10-23": 0.05, "2026-10-24": 0.05, "2026-10-25": 0.42, "2026-10-26": 0.17 },
      flowModels: { "2026-10-23": { model: "CLEVER", far: true }, "2026-10-26": { model: "ELF", lowWater: true, far: true } } };
    const UNSURE = "The app is not sure of this forecast. It starts far from today's reading.", days = likeVisitView(spot, f, false, NOW).days!;
    expect(days.map((d) => d.reasons.indexOf(UNSURE))).toEqual([-1, 1, -1, -1, 1]);
    expect(days[1]!.reasons[0]).toMatch(/^Flow: /);
    expect(days[4]!.why.slice(-2)).toEqual([UNSURE, expect.stringMatching(/^ELF cannot predict a rise/)]);
    expect(days.map((d) => d.basis)).toEqual([null, null, null, null, "low-water model"]);
  });

  it("today's flow is called NOW only when it is the gauge's reading for today, not yesterday's forecast for it", () => {
    // fetched yesterday: yesterday's reading and its +1 forecast, which is today's value
    const stale: LikeFetched = { ...FETCHED, flow: { "2026-10-21": 0.42, "2026-10-22": 0.42 }, flowNow: "2026-10-21" };
    expect(likeVisitView(spot, stale, true, NOW).days![0]!.why[0])
      .toBe("Flow: less than 6 of 10 days then, less than 6 of 10 days forecast. The same: 100% similar, 25% of the score.");
  });

  it("a visit with nothing recorded says so, and draws no days", () => {
    const bare = spotOf({ ...visit, reading: null, weather: null, leadUp: null });
    expect(likeVisitView(bare, FETCHED, true, NOW)).toEqual(expect.objectContaining({
      days: null, note: "This visit has no flow or weather saved. The app cannot compare this visit with the next days.",
      age: "Offline: showing the forecast checked 2h ago." }));
  });
});

function Probe({ sources, store, out, connectivity, of = spot }: {
  sources: LikeSources; store: { read(): string | null; write(t: string): void }; out: { v?: LikeVisitView | null };
  connectivity?: Connectivity; of?: typeof spot }) {
  out.v = useLikeVisit(of, sources, store, () => NOW, connectivity);
  return <p>{out.v?.age ?? "none"}|{out.v?.days?.[0]?.score ?? ""}</p>;
}

describe("useLikeVisit", () => {
  it("(T1317 E) a spot with no visit: nothing is fetched or written, and the view says a visit is needed", async () => {
    const asked: string[] = [];
    const store = { read: () => null, write: () => { asked.push("write"); } };
    const out: { v?: LikeVisitView | null } = {};
    render(<Probe out={out} store={store} of={{ ...spot, visits: [] }} sources={{
      weather: { ahead: async () => { asked.push("weather"); return null; } },
      feed: { index: async () => { asked.push("feed"); return null; } } }} />);
    await settle();
    expect([asked, out.v?.days, out.v?.age, out.v?.note]).toEqual([[], null, null,
      "No visit is saved here yet. The app cannot compare the next days. Add a visit and rate it."]);
  });

  it("opened offline, it fetches again when the device comes back online", async () => {
    let up = false;
    let tell: (online: boolean) => void = () => {};
    const connectivity = { watches: true, probeWhileUp: false, online: () => up,
                           subscribe(on: (online: boolean) => void) { tell = on; return () => { tell = () => {}; }; } };
    let text: string | null = JSON.stringify({ s1: FETCHED });
    const store = { read: () => text, write: (t: string) => { text = t; } };
    const out: { v?: LikeVisitView | null } = {};
    const sources: LikeSources = {
      weather: { ahead: async () => (up ? FETCHED.weather : null) },
      feed: { index: async () => (up ? { fetchedAt: new Date(NOW).toISOString(),
                                         stations: { "08MH016": { percentile: 0.3, discharge: 0.3 } } } : null) } };
    const { container } = render(<Probe out={out} store={store} sources={sources} connectivity={connectivity} />);
    await settle();
    expect(container.textContent).toBe("Offline: showing the forecast checked 2h ago.|100%");
    up = true;
    await act(async () => { tell(true); });
    await settle();
    expect(container.textContent).toBe("Forecast checked just now.|94%");
  });

  it("(T1701) left open past midnight: the days are named for the new day, and the forecast is asked for again", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(NOW);
      let asked = 0;
      const store = { read: () => null, write: () => {} };
      const sources: LikeSources = { weather: { ahead: async () => { asked++; return FETCHED.weather; } } };
      const { result } = renderHook(() => useLikeVisit(spot, sources, store));
      await settle();
      expect([result.current!.days![0]!.top, result.current!.days![0]!.date, asked]).toEqual(["Today", "2026-10-22", 1]);
      vi.setSystemTime(NOW + 86_400_000);
      await act(async () => { vi.advanceTimersByTime(60_000); });
      await settle();
      expect([result.current!.days![0]!.top, result.current!.days![0]!.date, asked]).toEqual(["Today", "2026-10-23", 2]);
    } finally { vi.useRealTimers(); }
  });

  it("offline: the last fetched, at once, and says offline with its age", async () => {
    let text: string | null = JSON.stringify({ s1: FETCHED });
    const store = { read: () => text, write: (t: string) => { text = t; } };
    const out: { v?: LikeVisitView | null } = {};
    const { container } = render(<Probe out={out} store={store} sources={{
      weather: { ahead: async () => null }, feed: { index: async () => null } }} />);
    await settle();
    expect(container.textContent).toBe("Offline: showing the forecast checked 2h ago.|100%");
  });

  it("online: fetched fresh, kept for next time", async () => {
    let text: string | null = null;
    const store = { read: () => text, write: (t: string) => { text = t; } };
    const out: { v?: LikeVisitView | null } = {};
    const { container } = render(<Probe out={out} store={store} sources={{
      weather: { ahead: async () => FETCHED.weather },
      feed: { index: async () => ({ fetchedAt: new Date(NOW).toISOString(),
                                     stations: { "08MH016": { percentile: 0.3, discharge: 0.3 } } }) } }} />);
    await settle();
    // flow 12 points lower now: 1 − 0.25 × 0.24 = 0.94
    expect(container.textContent).toBe("Forecast checked just now.|94%");
    expect(JSON.parse(text!).s1.flow["2026-10-22"]).toBe(0.3);
  });
});

/*
 * (T819 item 9) A VISIT MADE TODAY HAS NO "TODAY" ROW: it compared the visit with itself ("100%, everything the same").
 * Each day keeps one line, its single biggest difference. Mutation: keeping today fails the dates.
 */
describe("likeVisitView, a visit made today (T819)", () => {
  it("leaves today out and leads each day with its biggest difference", () => {
    const today = new Date(2026, 9, 22, 8).getTime();
    const v = likeVisitView(spotOf({ ...visit, visitedAt: today, createdAt: today }), FETCHED, false, NOW);
    expect(v.days!.map((d) => d.date)).toEqual(["2026-10-23", "2026-10-24", "2026-10-25", "2026-10-26"]);
    expect(v.days!.map((d) => [d.top, d.sub])[0]).toEqual(["Tomorrow", "Fri 23 Oct"]);
    expect(likeVisitView(spot, FETCHED, false, NOW).days!.map((d) => d.date)[0]).toBe("2026-10-22");
    expect(v.days!.every((d) => d.lead === null || d.reasons.includes(d.lead) || d.lead === "Much the same as your visit"))
      .toBe(true);
  });
});
