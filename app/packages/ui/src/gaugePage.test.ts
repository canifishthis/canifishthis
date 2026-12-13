/** (T1194) The gauge page's words and where its dots are tappable. */
import { describe, expect, it, vi } from "vitest";
import { GAUGE_PAGE_WORDS, gaugeNotes } from "@app/core";
import type { StationId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { gaugeReadingVM, gaugeTapOn, gaugeWaterSections, LatestTap, ownWaterOf } from "./gaugePage";
import { GAUGE_LIT_MS, pressCueStore } from "./pressCue";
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
    expect([r.figure, r.percentile, r.standing]).toEqual(["8.01 m³/s", null, null]);
  });
  it("a reading too old to be current (core readingCurrent) says plainly when it last reported: no figure, no mark", () => {
    const r = gaugeReadingVM(reading({ observedAt: "2026-10-25T10:00:00-08:00" }), null, FED);
    expect(r.figure).toBeNull();
    expect(r.percentile).toBeNull();
    expect(r.noReading).toBe("No current reading. Last reported 2026-10-25 at 11:00 PT.");
  });
  it("no reading at all says the feed has no report; a null observation time says it is not known", () => {
    expect(gaugeReadingVM(null, null, FED).noReading).toBe("No current reading. There is no live reading from this gauge.");
    expect(gaugeReadingVM(reading({ discharge: null, level: null, parameter: null, observedAt: null }), null, FED).noReading)
      .toBe("No current reading. The app does not know when this gauge last reported.");
  });
});

describe("(T1194, T1205) the page judges the reading BY THE CLOCK (8 h), as the card, the dots and the feed's index do", () => {
  const H = 3_600_000, at = [48, 24, 0].map((h) => new Date(FED - h * H).toISOString());
  const seen = (hours: number, quantity: Partial<Conditions> = {}) => {
    const observedAt = new Date(FED - hours * H).toISOString();
    return gaugeReadingVM(reading({ observedAt, fetchedAt: FED, ...quantity }), { at, values: [20, 12, 8.01] }, FED);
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
      expect(r.noReading).toMatch(/^No current reading\. Last reported 2026-10-2\d at \d\d:\d\d PT\.$/);
    }
  });
  it("the feed's own write time no longer matters: a fresh `fetchedAt` over an old reading is old; an old `fetchedAt` over a new reading is judged by the clock alone", () => {
    expect(gaugeReadingVM(reading({ observedAt: new Date(FED - 9 * H).toISOString(), fetchedAt: FED }), null, FED).figure).toBeNull();
    expect(gaugeReadingVM(reading({ observedAt: new Date(FED - 1 * H).toISOString(), fetchedAt: FED - 40 * H }), null, FED).figure).toBe("8.01 m³/s");
  });
});

describe("(T1194) the trend beside the reading", () => {
  const H = 3_600_000, at = [48, 24, 0].map((h) => new Date(FED - h * H).toISOString());
  it("flow, current, with a measured line a day back: the word; the same for a rise and for little change", () => {
    expect(gaugeReadingVM(reading(), { at, values: [20, 12, 8.01] }, FED).trend).toBe("falling");
    expect(gaugeReadingVM(reading(), { at, values: [4, 5, 8.01] }, FED).trend).toBe("rising");
    expect(gaugeReadingVM(reading(), { at, values: [8, 8.2, 8.01] }, FED).trend).toBe("steady");
  });
  it("no trend: a line that is not there, a line too short, a reading that is not current (a Level reading has its own rule, below)", () => {
    expect(gaugeReadingVM(reading(), null, FED).trend).toBeNull();
    expect(gaugeReadingVM(reading(), { at: at.slice(2), values: [8.01] }, FED).trend).toBeNull();
    expect(gaugeReadingVM(reading({ observedAt: "2026-10-25T10:00:00-08:00" }), { at, values: [20, 12, 8] }, FED).trend).toBeNull();
  });
});

describe("(owner 2026-11-27) a Level reading has a trend word too: by the change in the stage; none on tidal water", () => {
  const H = 3_600_000, at = [48, 24, 0].map((h) => new Date(FED - h * H).toISOString());
  const level = (o: Partial<Conditions> = {}) => reading({ discharge: null, level: 531.25, parameter: "level", percentile: 0.5, ...o });
  const vm = (v: number[], over: Partial<Conditions> = {}, tidal = false) => gaugeReadingVM(level(over), { at, values: v }, FED, tidal);
  it("rising, falling, and steady inside the 2 cm deadband (a lake)", () => {
    expect(vm([531.0, 531.1, 531.25]).trend).toBe("rising");
    expect(vm([531.5, 531.4, 531.25]).trend).toBe("falling");
    expect(vm([531.24, 531.25, 531.25]).trend).toBe("steady");
    expect(vm([531.23, 531.24, 531.25]).figure).toBe("531.25 m");
  });
  it("TIDAL: no word whatever the stage did (the tide swings it); the same line on a river that is not tidal has one", () => {
    expect(vm([530.0, 531.1, 531.25], {}, true).trend).toBeNull();
    expect(vm([530.0, 531.1, 531.25], {}, false).trend).toBe("rising");
    expect(vm([20, 12, 8.01], { discharge: 8.01, level: null, parameter: "discharge" }, true).trend).toBe("falling");   // Flow on a flagged gauge is not the tide's
  });
  it("not current, or no line, or a gap: none", () => {
    expect(gaugeReadingVM(level({ observedAt: new Date(FED - 9 * H).toISOString() }), { at, values: [531, 531.1, 531.25] }, FED).trend).toBeNull();
    expect(gaugeReadingVM(level(), null, FED).trend).toBeNull();
    expect(vm([531.0, null as never, 531.25]).trend).toBeNull();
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

const facts = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("@app/data/release", async (orig) => ({ ...(await orig<object>()), readGaugePage: facts.read }));

describe("(T1556) a gauge tap lights the gauge's own water through the same cue a water tap uses", () => {
  const serves = (...r: [string, "own" | "lake" | "good"][]) => ({ serves: r.map(([item, trust]) => ({ item, name: item, trust })) });
  it("the water is the gauge's OWN item (trust own), never a section id; a gauge serving only others', or none, has none", () => {
    expect(ownWaterOf(serves(["lake1", "lake"], ["riv1", "own"], ["x", "good"]))).toBe("riv1");
    expect(ownWaterOf(serves(["lake1", "lake"]))).toBeNull();
    expect(ownWaterOf(serves())).toBeNull();
    expect(ownWaterOf(null)).toBeNull();
  });
  it("no release or source, or nothing matched: nothing is lit", async () => {
    expect(await gaugeWaterSections(null, { water: async () => null }, "08MF005")).toEqual([]);
  });
  it("gaugeWaterSections asks the source for the gauge's OWN water by its item id (not the first served, not the station id)", async () => {
    facts.read.mockResolvedValue(serves(["lake9", "lake"], ["neighbour3", "good"], ["riv1", "own"]));
    const asked: string[] = [];
    const source = { water: async (id: string) => { asked.push(id); return id === "riv1" ? { sections: [11, 12] } : id === "08MF005" ? { sections: [99] } : { sections: [77] }; } };
    expect(await gaugeWaterSections({} as ReleaseLoader, source as never, "08MF005")).toEqual([11, 12]);
    expect(asked).toEqual(["riv1"]);
  });
  it("a gauge with no own water asks nothing and lights nothing", async () => {
    facts.read.mockResolvedValue(serves(["lake9", "lake"]));
    const water = vi.fn();
    expect(await gaugeWaterSections({} as ReleaseLoader, { water } as never, "08MF005")).toEqual([]);
    expect(water).not.toHaveBeenCalled();
  });
  it("(late answer) a newer gauge tap, or any other tap, makes an older gauge answer stale", () => {
    const t = new LatestTap();
    const first = t.begin();
    expect(t.live(first)).toBe(true);
    t.cancel();                       // a water tapped while the gauge read was out
    expect(t.live(first)).toBe(false);
    const a = t.begin(), b = t.begin();
    expect(t.live(a)).toBe(false);
    expect(t.live(b)).toBe(true);
  });
  it("a gauge selection feeds the same highlight state (the store the map reads as `highlight`) as a water selection, and clears the same way", () => {
    const water = pressCueStore(), gauge = pressCueStore();
    water.confirm(298192);                      // a water tap on one of its sections
    gauge.lightWater([298192]);                 // a gauge tap whose own water has that section
    expect(gauge.lit()).toEqual(water.lit());
    gauge.lightWater([1, 2, 3]);                // the whole water: every section, as search lights it
    expect(gauge.lit()).toEqual([1, 2, 3]);
    gauge.drop(); water.drop();
    expect(gauge.lit()).toEqual(water.lit());   // out the same way
    expect(gauge.lit()).toEqual([]);
  });
  it("a gauge with no water lights nothing", () => {
    const c = pressCueStore();
    expect(c.lightWater([])).toBe(0);             // and its page opens at once
    expect(c.lit()).toEqual([]);
    expect(c.lightWater([7])).toBe(GAUGE_LIT_MS);  // a water lit: the page waits a beat, so the water is seen
  });
});
