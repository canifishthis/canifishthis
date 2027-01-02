/** (T2198) What the Conditions map draws over its rivers and what its card says: one read of the gauges and the feed, so the arrows, the count and the rivers in colour agree. */
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { bcToday, dayChip, shiftDay, wallIso, zoomForMagnitude, type ClarityPlaces, type RiverClarity } from "@app/core";
import { buildStandingClasses, buildTemperatureClasses, type StationId, type WaterSource } from "@app/data";
import { gaugesNow, useConditionsMap } from "./conditionsMap";
import { viewBasinAsk } from "./basinDays";
import { useForecastRow } from "./forecastRow";
import type { PanelFeed } from "./panel";

afterEach(cleanup);

const POINTS = [
  { station: "UP", mag: 500, name: "Chilliwack River at Vedder Crossing", lon: -121.9, lat: 49.1 },
  { station: "UP2", name: "Chilliwack River above Slesse Creek", lon: -121.7, lat: 49.1 },
  { station: "CALM", name: "Coquihalla River near Hope", lon: -121.4, lat: 49.4 },
  { station: "LEVEL", name: "Fraser River at Hope", lon: -121.45, lat: 49.38 },
];
const ahead = (peak: number, day: number) => Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((d) => [d, { discharge: d === day ? peak : 0.5 }]));
const row = (o: object) => ({ percentile: 0.5, discharge: 0.5, parameter: "discharge", observedAt: new Date().toISOString(), ahead: ahead(0.5, 1), ...o });
const day = (d: number) => wallIso(shiftDay(bcToday(), d));
const IDX = { stations: {
  UP: row({ ahead: ahead(0.97, 3), change: { ratio: 3, day: day(3) }, temperatureC: 18.4 }), UP2: row({ ahead: ahead(0.9, 2), change: { ratio: 2.5, day: day(2) } }),
  CALM: row({ temperatureC: 6.6 }), LEVEL: { percentile: 0.5, level: 0.5, parameter: "level", observedAt: new Date().toISOString() } } } as never;
const g = (station: string) => ({ station: station as StationId, areaKm2: 100 });
const RIVERS = buildTemperatureClasses("r", [{ sid: 1, areaKm2: 100, own: [g("UP")] }, { sid: 2, areaKm2: 100, own: [g("CALM")] }, { sid: 3, areaKm2: 100, own: [g("LEVEL")] }],
  new Map(POINTS.map((p) => [p.station as StationId, { lat: p.lat, lon: p.lon }])));
const source = { handles: "h1", gaugePoints: async () => POINTS, temperatureClasses: async () => RIVERS } as unknown as WaterSource;

const CLARITY: RiverClarity = { section_handles: "h1", madeAt: new Date().toISOString(), days: [day(0), day(1)], sids: Uint32Array.of(1), steps: [Uint8Array.of(2), Uint8Array.of(3)], sure: Uint8Array.of(1),
                                stretches: { set: "s", steps: [Uint8Array.of(2), Uint8Array.of(3)] } } as never;
const PLACES: ClarityPlaces = { set: "s", stretches: 1, stretch: Uint32Array.of(0), lat: Float64Array.of(49.1), lon: Float64Array.of(-121.8), z: [6] };
const plain = { index: async () => IDX } as unknown as PanelFeed;
const withClarity = { ...plain, clarity: async () => CLARITY, clarityPlaces: async () => PLACES } as unknown as PanelFeed;

const NO_COVER = { top: 0, bottom: 0, width: 0, height: 0 };
type Given = Partial<Parameters<typeof useConditionsMap>[0]>;
const hook = (given: Given = {}) => renderHook((p: Given) => useConditionsMap({ source, feed: plain, paired: true, on: true, day: 0, temperature: false, epoch: 0,
  initial: { lat: 49.1, lon: -121.8, bounds: [-122.5, 48.9, -121, 49.6] }, cover: NO_COVER, ...p }), { initialProps: given });

describe("(T2198) gaugesNow", () => {
  it("the changes with their river's name, the temperatures, and the gauges with a flow", () => {
    const now = gaugesNow(POINTS, IDX, bcToday());
    expect(now.changes.map((c) => [c.station, c.river, c.dir, c.day])).toEqual([["UP", "Chilliwack", "up", 3], ["UP2", "Chilliwack", "up", 2]]);
    expect([now.temps.map((t) => [t.c, t.minz]), [...now.flow]]).toEqual([[[18.4, zoomForMagnitude(500)], [6.6, zoomForMagnitude(null)]], ["UP", "UP2", "CALM"]]);
  });
});

describe("(T2198) useConditionsMap", () => {
  it("a gauge in ice, or silent since yesterday, keeps its arrow, with the colour unknown", async () => {
    const ice = { stations: { UP: { percentile: null, parameter: "discharge", observedAt: new Date().toISOString(), change: { ratio: 4, day: day(2) } } } } as never;
    const { result } = hook({ feed: { index: async () => ice } as unknown as PanelFeed });
    await waitFor(() => expect(result.current.line).not.toBeNull());
    expect([result.current.marks!.signs!.at.map((s) => [s.station, s.dir, s.band, s.day]), result.current.line!.text]).toEqual([[["UP", "up", -1, dayChip(bcToday(), 2)]], `1 river rises a lot on ${dayChip(bcToday(), 2)}`]);
  });
  it("a river's arrow for the far map is one in view, as the card counts it", async () => {
    const { result } = hook({ initial: { lat: 49.1, lon: -121.7, bounds: [-121.8, 49, -121.6, 49.2] } });
    await waitFor(() => expect(result.current.line).not.toBeNull());
    expect([result.current.marks!.signs!.at.filter((s) => s.first).map((s) => s.station), result.current.line!.text]).toEqual([["UP2"], `1 river rises a lot on ${dayChip(bcToday(), 2)}`]);
  });
  it("the arrows do not wait for the rivers' own file, nor fall with it", async () => {
    const { result } = hook({ source: { ...source, temperatureClasses: async () => { throw new Error("gone"); } } as unknown as WaterSource });
    await waitFor(() => expect(result.current.line).not.toBeNull());
    expect([result.current.marks!.signs!.at.length, result.current.known]).toEqual([2, null]);
  });
  it("with no places for the drops nothing is said of clarity: dirty water would look clear", async () => {
    const { result } = hook({ feed: { ...withClarity, clarityPlaces: async () => null } as unknown as PanelFeed });
    await waitFor(() => expect(result.current.known).not.toBeNull());
    await act(async () => { await Promise.resolve(); });
    expect([result.current.clarity, result.current.marks!.drops, result.current.known!.at(2)]).toEqual(["none", null, 1]);
  });
  it("with no rivers' file to dash by nothing is said of clarity: water nobody knows would look clear", async () => {
    const { result } = hook({ feed: withClarity, source: { ...source, temperatureClasses: async () => { throw new Error("gone"); } } as unknown as WaterSource });
    await waitFor(() => expect(result.current.line).not.toBeNull());
    await act(async () => { await Promise.resolve(); });
    expect([result.current.clarity, result.current.marks!.drops]).toEqual(["none", null]);
  });
  it("an arrow at each gauge, one of them the river's, and one river in the count", async () => {
    const { result } = hook();
    await waitFor(() => expect(result.current.marks).not.toBeNull());
    expect(result.current.marks!.signs!.at.map((s) => [s.station, s.band, s.day, s.first])).toEqual([["UP", 4, dayChip(bcToday(), 3), true], ["UP2", 4, dayChip(bcToday(), 2), false]]);
    expect([result.current.line!.text, result.current.clarity, result.current.marks!.drops, result.current.marks!.temps]).toEqual([`1 river rises a lot on ${dayChip(bcToday(), 3)}`, "none", null, null]);
  });
  it("the river's own gauge with a flow is known; a level-only one and a river with none are not", async () => {
    const { result } = hook();
    await waitFor(() => expect(result.current.known).not.toBeNull());
    expect([1, 2, 3, 9].map((s) => result.current.known!.at(s))).toEqual([1, 1, 0, 0]);
  });
  // MUTATION PIN (T2207): the day on which most rivers rise, pressed, lost every arrow and the line under the days
  it("a change keeps its arrow and its line on its own day; once that is past it is in the river's colour alone", async () => {
    const on = hook({ day: 3 }).result, after = hook({ day: 4 }).result;
    await waitFor(() => expect([on.current.line, after.current.marks]).not.toContain(null));
    expect(on.current.marks!.signs!.at.map((s) => s.station)).toEqual(["UP"]);
    expect(on.current.line!.up).toEqual(new Set([3]));
    expect([after.current.marks!.signs!.at, after.current.line]).toEqual([[], null]);
    expect(after.current.room).toEqual({ text: on.current.line!.text, short: on.current.line!.short });   // (T2211) its room stays
  });
  // MUTATION PIN (T2211): after a start with no signal the days came on Try again, and every river stayed grey
  it("Try again on the days has the map ask for its readings too", async () => {
    let up = false;
    const f = { index: async () => (up ? IDX : null) } as unknown as PanelFeed, map = hook({ feed: f }).result;
    const days = { ...source, standingClasses: async () => buildStandingClasses("r", [], new Map(), new Map(), new Map([["C", []]])) } as unknown as WaterSource;
    const row = renderHook(() => useForecastRow({ source: days, feed: f, basin: viewBasinAsk({ id: "C", name: "Chilliwack" }, null), quantity: "discharge", horizon: 0, enabled: true })).result;
    await waitFor(() => expect([row.current.state, map.current.known !== null]).toEqual(["ready", true]));
    expect(map.current.line).toBeNull();
    up = true;
    act(() => { (row.current as { again: () => void }).again(); });
    await waitFor(() => expect(map.current.line).not.toBeNull());
  });
  it("only those rivers, and back again; with none in view the colours come back by themselves", async () => {
    const { result } = hook();
    await waitFor(() => expect(result.current.line).not.toBeNull());
    act(() => result.current.setOnly(true));
    expect([[...result.current.onlyGauges!], result.current.onlySections, result.current.marks!.signs!.only]).toEqual([["UP", "UP2"], [1], true]);
    act(() => result.current.note({ lat: 55, lon: -125, bounds: [-126, 54, -124, 56] }));
    await waitFor(() => expect([result.current.only, result.current.onlyGauges, result.current.line]).toEqual([false, null, null]));
  });
  // MUTATION PIN (T2214, jasij 2027-01-02): picked, then a press on a later day: the rivers past their peak went grey, as if nobody had a forecast for them
  it("the rivers picked keep their colour on every day, and the line stays as the way back", async () => {
    const { result, rerender } = hook();
    await waitFor(() => expect(result.current.line).not.toBeNull());
    act(() => result.current.setOnly(true));
    const now = result.current.line!.text;
    for (const d of [2, 3, 4, 7]) {
      rerender({ day: d });
      expect([d, result.current.only, [...result.current.onlyGauges!], result.current.onlySections]).toEqual([d, true, ["UP", "UP2"], [1]]);
    }
    // their days are past: no arrow on the map or under a day, the same words on the button
    expect([result.current.marks!.signs!.at, result.current.line!.text, result.current.line!.up.size]).toEqual([[], now, 0]);
    act(() => result.current.setOnly(false));
    expect([result.current.only, result.current.onlyGauges, result.current.line]).toEqual([false, null, null]);
  });
  // MUTATION PIN (review): "4 rivers", then "1 river", then "4 rivers" again over the same coloured rivers; and a new copy of the readings put every river back
  it("the line counts the rivers in colour on every day, and new readings leave the pick as it is", async () => {
    const four = ["Elk", "Bull", "Coldwater", "Tulameen"].map((n, k) => ({ station: n, name: `${n} River near Hope`, lon: -121.5 - k / 10, lat: 49.2 }));
    const index = () => ({ stations: Object.fromEntries(four.map((p, k) => [p.station, row({ ahead: ahead(0.97, k < 3 ? 1 : 5), change: { ratio: 3, day: day(k < 3 ? 1 : 5) } })])) });
    let asked = 0;
    const given = { source: { ...source, gaugePoints: async () => four } as unknown as WaterSource, feed: { index: async () => { asked++; return index(); } } as unknown as PanelFeed };
    const { result, rerender } = hook(given);
    await waitFor(() => expect(result.current.line).not.toBeNull());
    act(() => result.current.setOnly(true));
    const at = (d: number, epoch = 0) => { rerender({ ...given, day: d, epoch }); return [result.current.line?.text, [...(result.current.line?.up ?? [])], result.current.onlyGauges?.size]; };
    const text = `4 rivers rise a lot, most ${dayChip(bcToday(), 1)}`;
    expect([at(1), at(3), at(6)]).toEqual([[text, [1, 5], 4], [text, [5], 4], [text, [], 4]]);
    at(6, 1);
    await waitFor(() => expect(asked).toBe(2));
    await act(async () => { await Promise.resolve(); });
    expect(at(6, 1)).toEqual([text, [], 4]);
  });
  it("picked on a later day, a river that changes sooner has its colour with its arrow again on the days before", async () => {
    const { result, rerender } = hook({ day: 3 });
    await waitFor(() => expect(result.current.line).not.toBeNull());
    act(() => result.current.setOnly(true));
    expect([...result.current.onlyGauges!]).toEqual(["UP"]);
    rerender({ day: 0 });
    expect([[...result.current.onlyGauges!].sort(), result.current.marks!.signs!.at.length]).toEqual([["UP", "UP2"], 2]);
    rerender({ day: 4 });
    expect([...result.current.onlyGauges!]).toEqual(["UP"]);
    act(() => result.current.note({ lat: 55, lon: -125, bounds: [-126, 54, -124, 56] }));   // none of them in view
    await waitFor(() => expect([result.current.only, result.current.line]).toEqual([false, null]));
  });
  it("the temperatures only while Layers asks for them, in the reader's words", async () => {
    const { result, rerender } = hook({ temperature: true });
    await waitFor(() => expect(result.current.marks?.temps).toBeTruthy());
    expect(result.current.marks!.temps!.map((t) => [t.text, t.warm])).toEqual([["18°", 1], ["7°", 0]]);
    rerender({ temperature: true, day: 2 });   // measured now: no day ahead has one
    expect(result.current.marks!.temps).toBeNull();
  });
  it("the drops and the dash of the day shown; past the file's last day it says when the clarity ends, and the map none of it", async () => {
    const { result, rerender } = hook({ feed: withClarity });
    await waitFor(() => expect(result.current.clarity).toBe("shown"));
    expect([[...result.current.marks!.drops!.steps], result.current.marks!.drops!.z, [1, 2].map((s) => result.current.known!.at(s))]).toEqual([[2], [6], [1, 3]]);
    rerender({ feed: withClarity, day: 4 });
    expect([result.current.clarity, result.current.marks!.drops, result.current.known!.at(2)]).toEqual([{ ends: dayChip(bcToday(), 1) }, null, 1]);
  });
  it("no drop over the grey rivers while only some are in colour", async () => {
    const { result } = hook({ feed: withClarity });
    await waitFor(() => expect(result.current.marks?.drops).toBeTruthy());
    act(() => result.current.setOnly(true));
    expect([result.current.marks!.drops, result.current.clarity, result.current.known!.at(2)]).toEqual([null, "held", 1]);
  });
  it("not a proven pair, or another tab in front: nothing", async () => {
    for (const given of [{ paired: false }, { on: false }]) {
      const { result } = hook(given);
      await act(async () => { await Promise.resolve(); });
      expect([result.current.known, result.current.marks, result.current.line]).toEqual([null, null, null]);
      cleanup();
    }
  });
});
