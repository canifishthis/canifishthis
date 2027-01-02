/** (T1194) The gauge page's words and where its dots are tappable. */
import { describe, expect, it } from "vitest";
import { GAUGE_PAGE_WORDS, gaugeNotes } from "@app/core";
import type { StationId } from "@app/data";
import { GAUGE_LIT_MS, gaugeLitStore, gaugeReadingVM, gaugeTapOn, LatestTap, litGaugeJSON } from "./gaugePage";
import type { Conditions } from "./hooks";

const FED = Date.parse("2026-10-28T05:01:28Z");
const reading = (o: Partial<Conditions> = {}): Conditions => ({
  station: "08MH103" as StationId, stationName: null, discharge: 8.01, level: null, parameter: "discharge", percentile: 0.02,
  standing: null, trust: null, fetchedAt: FED, observedAt: "2026-10-27T20:05:00-08:00", trace: [], ...o } as Conditions);

describe("(T1194) the reading as the page says it", () => {
  it("a current reading: the figure with its unit, its standing, and its place on the colour bar", () => {
    const r = gaugeReadingVM(reading(), null, FED);
    expect(r.figure).toBe("8.01 m³/s");
    expect(r.percentile).toBe(0.02);
    expect(r.standing).toContain("lower than");
    expect(r.noReading).toBeNull();
  });
  it("a reading with no record to rank by has a figure and no bar mark or standing", () => {
    const r = gaugeReadingVM(reading({ percentile: null }), null, FED);
    // (T1845) in ice water the ice says why
    expect(gaugeReadingVM(reading({ percentile: null, ice: true }), null, FED).standing).toBe("Ice can make this reading too high.");
    expect([r.figure, r.percentile, r.standing]).toEqual(["8.01 m³/s", null, null]);
  });
  it("a reading too old to be current (core readingCurrent) says plainly when it last reported: no figure, no mark", () => {
    const r = gaugeReadingVM(reading({ observedAt: "2026-10-25T10:00:00-08:00" }), null, FED);
    expect(r.figure).toBeNull();
    expect(r.percentile).toBeNull();
    expect(r.noReading).toBe("No current reading. Last reported Oct 25, 11:00 a.m. PT.");
  });
  it("no reading at all says the feed has no report; a null observation time says it is not known", () => {
    expect(gaugeReadingVM(null, null, FED).noReading).toBe("No current reading. There is no live reading from this gauge.");
    expect(gaugeReadingVM(reading({ discharge: null, level: null, parameter: null, observedAt: null }), null, FED).noReading)
      .toBe("No current reading. The app does not know when this gauge last reported.");
  });
});

describe("(T2211) with no signal the number stays, and so does what ice does to it", () => {
  it("the ice line is its own; with a signal the standing says it", () => {
    const at = new Date(FED).toISOString();
    expect(gaugeReadingVM(reading({ percentile: null, ice: true }), null, FED, false, at)).toMatchObject({ figure: "8.01 m³/s", ice: "Ice can make this reading too high." });
    expect(gaugeReadingVM(reading(), null, FED, false, at).ice).toBeNull();
    expect(gaugeReadingVM(reading({ percentile: null, ice: true }), null, FED).ice).toBeNull();
  });
});

describe("(T1685) the time said is the shown quantity's own", () => {
  const ago = (h: number) => new Date(FED - h * 3_600_000).toISOString();
  it("an older flow is said with its own age, not the level's", () => {
    const said = (o: Partial<Conditions>) => gaugeReadingVM(reading({ level: 1.2, observedAt: ago(0.5), ...o }), null, FED).age;
    expect(said({ dischargeAt: ago(3) })).toBe(gaugeReadingVM(reading({ observedAt: ago(3) }), null, FED).age);
    expect(said({ dischargeAt: ago(3) })).not.toBe(said({}));
    expect(said({ dischargeAt: ago(3), parameter: "level" })).toBe(said({}));
  });
});

describe("(T1194, T1205) the page judges the reading BY THE CLOCK (8 h), as the card, the dots and the feed's index do", () => {
  const H = 3_600_000, at = [48, 24, 6, 0].map((h) => new Date(FED - h * H).toISOString());
  const seen = (hours: number, quantity: Partial<Conditions> = {}) => {
    const observedAt = new Date(FED - hours * H).toISOString();
    return gaugeReadingVM(reading({ observedAt, fetchedAt: FED, ...quantity }), { at, values: [20, 12, 10.005, 8.01] }, FED);
  };
  it("1 h old: the figure, its standing, the bar's mark and the trend word", () => {
    const r = seen(1);
    expect([r.figure, r.percentile, r.trend, r.noReading]).toEqual(["8.01 m³/s", 0.02, "falling", null]);
    expect(r.standing).toContain("lower than");
  });
  it("just inside the line (7 h 59 min) is current; 8 h 1 min and 9 h are not: the last-reported line and none of the four", () => {
    expect(seen(7.98).figure).toBe("8.01 m³/s");
    for (const h of [8.02, 9]) {
      const r = seen(h);
      expect([r.figure, r.standing, r.percentile, r.trend]).toEqual([null, null, null, null]);
      expect(r.noReading).toMatch(/^No current reading\. Last reported Oct 2\d, \d+:\d\d [ap]\.m\. PT\.$/);
    }
  });
  it("the feed's own write time no longer matters: a fresh `fetchedAt` over an old reading is old; an old `fetchedAt` over a new reading is judged by the clock alone", () => {
    expect(gaugeReadingVM(reading({ observedAt: new Date(FED - 9 * H).toISOString(), fetchedAt: FED }), null, FED).figure).toBeNull();
    expect(gaugeReadingVM(reading({ observedAt: new Date(FED - 1 * H).toISOString(), fetchedAt: FED - 40 * H }), null, FED).figure).toBe("8.01 m³/s");
  });
});

describe("(T1194) the trend beside the reading", () => {
  const H = 3_600_000, at = [48, 24, 6, 0].map((h) => new Date(FED - h * H).toISOString());
  it("flow, current, with a measured line a day back: the word; the same for a rise and for little change", () => {
    expect(gaugeReadingVM(reading(), { at, values: [20, 12, 10.005, 8.01] }, FED).trend).toBe("falling");
    expect(gaugeReadingVM(reading(), { at, values: [4, 5, 6.505, 8.01] }, FED).trend).toBe("rising");
    // (T2125) ice lifts a reading with no more water coming: no "rising"; a fall is still said
    expect(gaugeReadingVM(reading({ ice: true }), { at, values: [4, 5, 6.505, 8.01] }, FED).trend).toBeNull();
    expect(gaugeReadingVM(reading({ ice: true }), { at, values: [20, 12, 10.005, 8.01] }, FED).trend).toBe("falling");
    expect(gaugeReadingVM(reading(), { at, values: [8, 8.2, 8.105, 8.01] }, FED).trend).toBe("steady");
  });
  it("no trend: a line that is not there, a line too short, a reading that is not current (a Level reading has its own rule, below)", () => {
    expect(gaugeReadingVM(reading(), null, FED).trend).toBeNull();
    expect(gaugeReadingVM(reading(), { at: at.slice(3), values: [8.01] }, FED).trend).toBeNull();
    expect(gaugeReadingVM(reading({ observedAt: "2026-10-25T10:00:00-08:00" }), { at, values: [20, 12, 10.0, 8] }, FED).trend).toBeNull();
  });
});

describe("(owner 2026-11-27) a Level reading has a trend word too: by the change in the stage; none on tidal water", () => {
  const H = 3_600_000, at = [48, 24, 6, 0].map((h) => new Date(FED - h * H).toISOString());
  const level = (o: Partial<Conditions> = {}) => reading({ discharge: null, level: 531.25, parameter: "level", percentile: 0.5, ...o });
  const vm = (v: number[], over: Partial<Conditions> = {}, tidal = false) => gaugeReadingVM(level(over), { at, values: v }, FED, tidal);
  it("rising, falling, and steady inside the 2 cm deadband (a lake)", () => {
    expect(vm([531.0, 531.1, 531.175, 531.25]).trend).toBe("rising");
    expect(vm([531.5, 531.4, 531.325, 531.25]).trend).toBe("falling");
    expect(vm([531.24, 531.25, 531.25, 531.25]).trend).toBe("steady");
    expect(vm([531.23, 531.24, 531.245, 531.25]).figure).toBe("531.25 m");
  });
  it("(T2103) the feed's own tidal flag is enough, whatever the release says", () =>
    expect(vm([1, 1.1, 1.175, 1.25], { tidal: true }).trend).toBeNull());
  it("TIDAL: no word whatever the stage did (the tide swings it); the same line on a river that is not tidal has one", () => {
    expect(vm([530.0, 531.1, 531.175, 531.25], {}, true).trend).toBeNull();
    expect(vm([530.0, 531.1, 531.175, 531.25], {}, false).trend).toBe("rising");
    expect(vm([20, 12, 10.005, 8.01], { discharge: 8.01, level: null, parameter: "discharge" }, true).trend).toBe("falling");   // Flow on a flagged gauge is not the tide's
  });
  it("not current, or no line, or a gap: none", () => {
    expect(gaugeReadingVM(level({ observedAt: new Date(FED - 9 * H).toISOString() }), { at, values: [531, 531.1, 531.175, 531.25] }, FED).trend).toBeNull();
    expect(gaugeReadingVM(level(), null, FED).trend).toBeNull();
    expect(vm([531.0, null as never, 531.25, 531.25]).trend).toBeNull();
  });
});

describe("(T1194) the page's words", () => {
  it("the tide is said on Level only; a diversion on both; nothing flagged says nothing", () => {
    const f = { tidal: true, backwater: false, diversion: false };
    expect(gaugeNotes(f, "level")).toEqual([GAUGE_PAGE_WORDS.tidal]);
    expect(gaugeNotes(f, "discharge")).toEqual([]);
    expect(gaugeNotes({ tidal: false, backwater: false, diversion: true }, "discharge")).toEqual([GAUGE_PAGE_WORDS.diversion]);
    expect(gaugeNotes({ tidal: false, backwater: false, diversion: false }, "level")).toEqual([]);
  });
  it("the finished strings of the page", () => {
    expect(GAUGE_PAGE_WORDS.notMatched).toBe("This gauge is not linked to any water.");
    expect(GAUGE_PAGE_WORDS.unknown("ZZZ")).toBe("This version of the data has no gauge ZZZ.");
    expect(GAUGE_PAGE_WORDS.servesHeading).toBe("Waters that use this gauge");
  });
});

describe("(T1194, acceptance 8) a gauge dot is tappable on the Conditions tab only", () => {
  const on = (tab: string, wideSearch = false) => gaugeTapOn({ tab, wideSearch });
  it("Conditions yes; Map, Runs, Spots, More no; wide search no", () => {
    expect(on("conditions")).toBe(true);
    for (const t of ["map", "runs", "spots", "more"]) expect(on(t), t).toBe(false);
    expect(on("conditions", true)).toBe(false);
  });
});

describe("(T1556) a gauge tap rings the tapped gauge DOT, never a river", () => {
  const fc = JSON.stringify({ type: "FeatureCollection", features: [
    { type: "Feature", geometry: { type: "Point", coordinates: [-121.6, 49.1] }, properties: { station: "08MH103", ramp: 40 } },
    { type: "Feature", geometry: { type: "Point", coordinates: [-121.7, 49.2] }, properties: { station: "08MH001", ramp: 10 } },
  ] });
  const litOf = (raw: string | null) => (JSON.parse(raw ?? "{\"features\":[]}").features as { properties: { station: string; lit?: boolean } }[])
    .filter((f) => f.properties.lit === true).map((f) => f.properties.station);
  it("only the tapped station's feature carries `lit`; the rest are untouched", () => {
    expect(litOf(litGaugeJSON(fc, "08MH103"))).toEqual(["08MH103"]);
    expect(litOf(litGaugeJSON(fc, "08MH001"))).toEqual(["08MH001"]);
  });
  it("nothing lit, no such dot, or no feed: the same text back (the source is not rewritten)", () => {
    expect(litGaugeJSON(fc, null)).toBe(fc);
    expect(litGaugeJSON(fc, "NOPE")).toBe(fc);
    expect(litGaugeJSON(null, "08MH103")).toBeNull();
  });
  it("the lit store holds one station, says so to its readers, and goes out on drop", () => {
    const s = gaugeLitStore(); const seen: (string | null)[] = [];
    s.subscribe(() => seen.push(s.lit()));
    s.light("08MH103"); s.light("08MH103"); s.light("08MH001"); s.drop(); s.drop();
    expect(seen).toEqual(["08MH103", "08MH001", null]);
  });
  it("(late tap) a newer gauge tap, or any other tap, makes an older gauge tap stale: it does not open", () => {
    const t = new LatestTap();
    const first = t.begin();
    expect(t.live(first)).toBe(true);
    t.cancel();                       // a water tapped while the dot was lit
    expect(t.live(first)).toBe(false);
    const a = t.begin(), b = t.begin();
    expect(t.live(a)).toBe(false);
    expect(t.live(b)).toBe(true);
  });
  it("the dot shows for a beat before the page covers the map", () => { expect(GAUGE_LIT_MS).toBe(350); });
});
