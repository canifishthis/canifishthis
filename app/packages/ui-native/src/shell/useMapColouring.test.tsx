/**
 * (T605 items 3 and 4) THE MAP'S DAY KEEPS UP WITH THE B.C. CLOCK. With no day picked the map's status is handed
 * B.C.'s today (`useMapColouring` → `statusFeed`): it moves to the new day at B.C. midnight with no tap, and at once when
 * the app comes back to the front the morning after (`useResumed` → `appBecameActive`; the web hears the page's
 * visibility through react-native-web's AppState, a phone its own). A picked day never moves.
 *
 * MUTATION PINS: `mapDay ?? today` read from a clock frozen at mount (the T551 bug) fails the midnight step; the shell
 * not telling the clock on return fails the foreground step (the heartbeat alone needs up to a minute).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { DFO_GAP_WORDS, pickSalmon, finfishDayLabels, salmonDayIndex, wallIso, type SalmonFacts, type StatusIndex } from "@app/core";
import { parseManifest } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { FINFISH_FEED_MS, type PairingInput, type StatusSource } from "@app/ui";
import { runsBannerProblem, useMapColouring } from "./useMapColouring";
import { useResumed } from "./useResumed";

const H = "d768d6e135e62b99";
const INDEX = { handles: H, reachDigest: "", sections: 0, waters: 0, profiles: 0, codeOn: () => "base",
                profileOf: () => null, profileCodeOn: () => "base", waterCodeOn: () => "base" } as unknown as StatusIndex;
const STATUS: StatusSource = { key: "t605-status", load: async () => INDEX };
const PAIRING: PairingInput = {
  kind: "release",
  manifest: parseManifest({
    format: "app-manifest/2", data_release: "r-t605",
    tiles: { compatible: [`${H}.*`], assets: null, mask: null,
             current: { id: `${H}.aaa`, url: `tiles/${H}.aaa/atlas.pmtiles`, bytes: 1, sha256: "x" } },
    basemap: null, files: {}, regulations: { valid_until: null, versions: null },
  }),
  held: { tiles: null, basemap: null, release: "r-1", files: {} },
};
// B.C. is UTC-7 all year from 2026-03-08: 2026-11-09 23:59:30 PT is 2026-11-10T06:59:30Z
const BEFORE = Date.parse("2026-11-10T06:59:30Z");
const source = makeFixtureSource();
const TILES = { atlas: "a", basemap: "b" } as never;

/** The hook as the Shell holds it, beside the shell's return signal. */
const mount = (mapDay: Date | null = null) => renderHook(() => {
  useResumed();
  return useMapColouring({ source, status: STATUS, pairing: PAIRING, tiles: TILES, mapTab: "map", mapDay, epoch: 0 });
});
/** Let the pair, the index and the feeds settle (promises and their timers) without moving the clock a second. */
const settle = async () => { for (let i = 0; i < 20; i++) await act(async () => { await vi.advanceTimersByTimeAsync(10); }); };
/** The page hidden or shown, as a browser says it (react-native-web's AppState reads it). */
const visible = (on: boolean) => act(() => {
  Object.defineProperty(document, "visibilityState", { configurable: true, value: on ? "visible" : "hidden" });
  document.dispatchEvent(new Event("visibilitychange"));
});

describe("the map's status day follows the B.C. clock (T605)", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(BEFORE); });
  afterEach(() => { cleanup(); visible(true); vi.useRealTimers(); });

  it("(item 4) no day picked: the status is handed the new day at B.C. midnight, with no tap", async () => {
    const { result } = mount();
    await settle();
    const day = () => (result.current.mapStatus ? wallIso(result.current.mapStatus.day) : "no status");
    const seen = [day()];
    const handed = result.current.mapStatus;
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });      // 23:59:40
    seen.push(day(), String(result.current.mapStatus === handed));              // the same feed until the day turns
    await act(async () => { await vi.advanceTimersByTimeAsync(25_000); });      // 00:00:05
    seen.push(day());
    expect(seen).toEqual(["2026-11-09", "2026-11-09", "true", "2026-11-10"]);
  });

  it("(item 3) back at the front the morning after: the new day at once, before any timer runs", async () => {
    const { result } = mount();
    await settle();
    const day = () => (result.current.mapStatus ? wallIso(result.current.mapStatus.day) : "no status");
    const seen = [day()];
    visible(false);
    vi.setSystemTime(BEFORE + 8 * 3_600_000);         // the phone slept: no timer fired
    seen.push(day());
    visible(true);
    seen.push(day());
    expect(seen).toEqual(["2026-11-09", "2026-11-09", "2026-11-10"]);
  });

  it("a picked day is the day handed, whatever the clock does", async () => {
    const picked = new Date(2026, 10, 14);
    const { result } = mount(picked);
    await settle();
    await act(async () => { await vi.advanceTimersByTimeAsync(40_000); });
    expect(result.current.mapStatus?.day).toBe(picked);
  });
});

/**
 * (T1029 Q6) THE RULE BOOK'S ONE-HALF CLOSURES ON A COLD STANDARD MAP (the web build over a release with `bs`, 2026-11-24:
 * the half never drew until Salmon had been visited, because its labels were built from the full salmon facts, which the
 * web reads only on the first Salmon press). The halves come from the salmon HEAD alone: handed to the map on Standard,
 * Salmon never chosen, and no full salmon read (no `salmon-<r>` slice) for it.
 */
describe("the book's closed halves on a cold Standard map (T1029 Q6)", () => {
  afterEach(() => { cleanup(); });
  const LP = { seton: { g: [[0, 0], [1, 0], [1, 1], [0, 0]], d: [[92, 152]], i: "wbk:1" } };
  it("are handed to the map from the salmon head alone, the closed lake parts too (T1801): no Salmon press, no slice read", async () => {
    const asked: string[] = [];
    const head = { handles: H, chains: 1, chainOf: () => 0,
                   payload: { bs: { "1234098": -1, "7": 1 }, lp: LP, verdicts: [{ s: "closed", t: "Not opened by DFO", d: 1 }], chains: [{ sp: [[0, 0]] }] } } as unknown as SalmonFacts;
    const src = { ...makeFixtureSource(),
                  salmonHead: async () => { asked.push("salmonHead"); return head; },
                  salmonFacts: async () => { asked.push("salmonFacts"); return head; } };
    const { result } = renderHook(() => useMapColouring({ source: src, status: STATUS, pairing: PAIRING, tiles: TILES,
      mapTab: "map", mapDay: null, epoch: 0, salmonOnDemand: true }));
    await waitFor(() => expect(result.current.halvesFeed?.halves).toBeDefined());
    expect(result.current.regsLayer).toBe("standard");
    expect([...result.current.halvesFeed!.halves]).toEqual([[7, "R"], [1234098, "L"]]);
    expect(result.current.closedPartsFeed).toEqual({ parts: LP });
    expect(asked).toEqual(["salmonHead"]);
  });
});

/**
 * (T1091) A COLD STANDARD MAP DRAWS EVERYTHING IT DRAWS FROM THE SALMON FACTS, AND THE SAME AFTER A SALMON VISIT. The web
 * reads the salmon slices on the first Salmon press only (`salmonOnDemand`); what the Standard map draws from the salmon
 * is (step 1 of the ticket): DFO's finfish closures (T796 A6, the status channel's `finfish`, which also holds the dots
 * and fades off those sections) and the book's closed halves (T1029 Q6, from the head). The one-bank cue, the issue
 * stripe and its key row are the Salmon map's. The finfish closures paint from the COMPOSED answer (`pickSalmon`: the
 * release's own salmon where its file is newer than the feed's last capture, or no capture was ever read), so the cue
 * to read the slices is asked of that answer's head, never of the raw feed: with no capture, a closure the release
 * itself carries on the map's day was missing until Salmon had been visited (the cold-open defect this pins).
 */
describe("(T1091) a cold Standard map: what it draws from the salmon, and the same after a Salmon visit", () => {
  afterEach(() => { cleanup(); });
  const DAY = new Date(2026, 6, 20, 12);
  const d = salmonDayIndex(DAY);
  // chain 0 the unlisted water; chain 1 a DFO place under a "Finfish closure" on DAY only; one book half on section 7
  const facts = { handles: H, chains: 2, chainOf: (sid: number) => (sid === 7 ? 1 : 0),
                  payload: { bs: { "7": 1 }, verdicts: [{ s: "closed", t: "Not opened by DFO", d: 1 },
                                                        { s: "closed", t: "Finfish closure", f: 1 }],
                             chains: [{ sp: [[0, 0]] }, { sp: [[0, 0, d, 1, d + 1, 0]] }] } } as unknown as SalmonFacts;
  /** the web: slices on demand; the source's salmon is the loader's composed answer (here the release's own: no capture) */
  const mountCold = (asked: string[], mapTab: "map" | "conditions" = "map", searching = false) => {
    const src = { ...makeFixtureSource(),
                  salmonHead: async () => { asked.push("salmonHead"); return facts; },
                  salmonFacts: async () => { asked.push("salmonFacts"); return facts; } };
    return renderHook(() => useMapColouring({ source: src, status: STATUS, pairing: PAIRING, tiles: TILES, mapTab, searching,
                                              mapDay: DAY, epoch: 0, salmonOnDemand: true }));
  };
  /** what the Standard map is drawn from: the status day, the finfish labels over it (`statusInput`), the halves */
  const standard = (c: ReturnType<typeof useMapColouring>) => ({
    layer: c.regsLayer, day: c.mapStatus && wallIso(c.mapStatus.day),
    finfish: c.salmonFeed ? finfishDayLabels(c.salmonFeed.facts, c.mapStatus!.day) : "no salmon handed to the map",
    halves: c.halvesFeed ? [...c.halvesFeed.halves] : "no halves",
  });

  it("the release's own finfish closure on the map's day paints closed with no Salmon press (no feed capture)", async () => {
    const asked: string[] = [];
    const { result } = mountCold(asked);
    await waitFor(() => expect(result.current.salmonFeed).not.toBeNull());
    expect(standard(result.current)).toEqual({ layer: "standard", day: "2026-07-20", finfish: ["s1"], halves: [[7, "R"]] });
    expect(asked.filter((a) => a === "salmonFacts")).toEqual(["salmonFacts"]);
  });

  // MUTATION: ask on the Map tab alone -> a search from Conditions has no closures, and its rows say the book's answer
  it("(T1733) search opened on the Conditions tab reads the closures its rows count; with search shut nothing is read there", async () => {
    const shut: string[] = [], asked: string[] = [];
    mountCold(shut, "conditions");
    const { result } = mountCold(asked, "conditions", true);
    await waitFor(() => expect(result.current.salmonFacts).not.toBeNull());
    expect([shut, asked]).toEqual([[], ["salmonHead", "salmonFacts"]]);
  });

  it("is the same map before and after a visit to the Salmon map", async () => {
    const asked: string[] = [];
    const { result } = mountCold(asked);
    // settled cold: the head is in (the halves drawn) and whatever it cues is read, with no Salmon press
    await waitFor(() => expect(result.current.halvesFeed).not.toBeNull());
    await act(async () => { await new Promise((res) => setTimeout(res, 50)); });
    const before = standard(result.current), handed = result.current.salmonFeed?.facts;
    act(() => result.current.setRegsLayer("salmon"));
    await waitFor(() => expect(result.current.regsLayer).toBe("salmon"));
    act(() => result.current.setRegsLayer("standard"));
    await waitFor(() => expect(result.current.regsLayer).toBe("standard"));
    expect([standard(result.current), result.current.salmonFeed?.facts === handed, asked.filter((a) => a === "salmonFacts")])
      .toEqual([before, true, ["salmonFacts"]]);
  });
});

/**
 * (T1949, owner 2026-12-25: "The river is red at once, from the closures saved on the phone.") DFO'S LIVE FILE ON A WEAK LINE: it is
 * asked and does not answer. The map paints from the closures saved on the device, then from the live answer when it comes.
 * MUTATIONS: no saved read; the saved read asked beside a live answer that is in; the saved closures kept over the live ones; the
 * bar over the map speaking of the saved closures.
 */
describe("(T1949) a closed river while DFO's live file is on its way", () => {
  afterEach(() => { cleanup(); });
  const DAY = new Date(2026, 6, 20, 12), d = salmonDayIndex(DAY);
  /** DFO closes the chain to all fishing on DAY (`shut`), or nothing; no feed was ever read here, which the bar says once it was asked */
  const facts = (shut: boolean) => pickSalmon({ handles: H, chains: 2, chainOf: (sid: number) => (sid === 7 ? 1 : 0),
    payload: { regions: {}, unmapped: [], verdicts: [{ s: "closed", t: "Not opened by DFO", d: 1 }, { s: "closed", t: "Finfish closure", f: 1 }],
               chains: [{ sp: [[0, 0]] }, { sp: [shut ? [0, 0, d, 1, d + 1, 0] : [0, 0]] }] } } as unknown as SalmonFacts, null);
  const closed = (c: ReturnType<typeof useMapColouring>) => (c.salmonFeed ? finfishDayLabels(c.salmonFeed.facts, DAY) : "nothing");
  const mount = (o: { saved: SalmonFacts | null; phone: boolean; live?: Promise<SalmonFacts> }) => {
    const asked: string[] = [], live = () => o.live ?? new Promise<SalmonFacts>(() => {});
    const src = { ...makeFixtureSource(), salmonHead: live, salmonFacts: live,
                  salmonSaved: { head: async () => { asked.push("head"); return o.saved; }, facts: async () => { asked.push("facts"); return o.saved; } } };
    return { asked, ...renderHook(() => useMapColouring({ source: src, status: STATUS, pairing: PAIRING, tiles: TILES, mapTab: "map",
                                                          mapDay: DAY, epoch: 0, salmonOnDemand: !o.phone })) };
  };

  it.each([true, false])("the saved closure is painted with no live answer, and nothing is said about its age yet (a phone: %s)", async (phone) => {
    const { result, asked } = mount({ saved: facts(true), phone });
    await waitFor(() => expect(closed(result.current)).toEqual(["s1"]));
    expect([[...asked].sort(), result.current.salmonLoading, result.current.salmonOffered]).toEqual([["facts", "head"], false, true]);
    expect(result.current.standing.map).toEqual([]);
  });

  // MUTATION: speak of the live answer alone -> an old closure list is drawn for 30 seconds with no word about its age
  it("past the page's own wait the bar speaks of the saved closures", async () => {
    vi.useFakeTimers();
    try {
      const { result } = mount({ saved: facts(true), phone: true });
      await settle();
      await act(async () => { await vi.advanceTimersByTimeAsync(FINFISH_FEED_MS - 500); });
      const before = result.current.standing.map;
      await act(async () => { await vi.advanceTimersByTimeAsync(500); });
      expect([before, result.current.standing.map]).toEqual([[], [{ id: "dfo", text: DFO_GAP_WORDS.map.missing }]]);
    } finally { vi.useRealTimers(); }
  });

  it("the live answer takes its place, both ways", async () => {
    for (const now of [true, false]) {
      let answer: (f: SalmonFacts) => void = () => {};
      const live = new Promise<SalmonFacts>((ok) => { answer = ok; });
      const { result } = mount({ saved: facts(!now), phone: true, live });
      await waitFor(() => expect(closed(result.current)).toEqual(now ? [] : ["s1"]));
      await act(async () => { answer(facts(now)); await live; });
      expect(closed(result.current)).toEqual(now ? ["s1"] : []);
      expect(result.current.standing.map).toEqual([{ id: "dfo", text: DFO_GAP_WORDS.map.missing }]);
      cleanup();
    }
  });
});

describe("(T1296) the Depth key's shallow line is the map's answer, and only on the Depth map", () => {
  afterEach(cleanup);
  it("off the Depth map a 'drawn' from the map lights nothing", async () => {
    const { result } = renderHook(() => useMapColouring({ source, status: STATUS, pairing: PAIRING, tiles: TILES, mapTab: "runs", mapDay: null, epoch: 0 }));
    expect(result.current.depthSegment.fine).toBe(false);
    act(() => result.current.noteDepthFine(true));
    await waitFor(() => expect(result.current.depthSegment.fine).toBe(false));
    expect(result.current.infoDepth).toBe(false);
  });
});

describe("(T1401) the run-timing bar over the map shows only while Runs is the picked segment", () => {
  it("Runs on the Info tab: the fault is said; Depth on the Info tab, or any other tab: nothing", () => {
    expect(runsBannerProblem("runs", false, "stale")).toBe("stale");
    expect(runsBannerProblem("runs", true, "stale")).toBeNull();
    expect(runsBannerProblem("map", false, "stale")).toBeNull();
    expect(runsBannerProblem("runs", false, null)).toBeNull();
  });
});

/**
 * (T1681) A CLASS SHOWN ALONE BELONGS TO THE COLOURING THE KEY NAMES. From the Salmon press until its file is in, the key says
 * Salmon while the map draws Standard: a Standard class handed out then has no salmon colour, and the key threw.
 */
describe("(T1681) Salmon pressed while a Standard class is shown alone", () => {
  afterEach(cleanup);
  it("no class is alone while Salmon loads; one picked on the loading key is alone once Salmon is drawn", async () => {
    const facts = { handles: H, chains: 1, chainOf: () => 0,
                    payload: { verdicts: [{ s: "closed", t: "Not opened by DFO", d: 1 }], chains: [{ sp: [[0, 0]] }] } } as unknown as SalmonFacts;
    let arrive: (f: SalmonFacts) => void = () => {};
    const src = { ...makeFixtureSource(), salmonHead: async () => facts, salmonFacts: () => new Promise<SalmonFacts>((r) => { arrive = r; }) };
    const { result } = renderHook(() => useMapColouring({ source: src, status: STATUS, pairing: PAIRING, tiles: TILES,
      mapTab: "map", mapDay: null, epoch: 0, salmonOnDemand: true }));
    await waitFor(() => expect([result.current.salmonOffered, result.current.regsDrawn]).toEqual([true, true]));
    const seen: string[] = [];
    const say = () => seen.push(`${result.current.regsLayer} ${result.current.salmonLoading ? "loading" : "drawn"}: ${result.current.isolated}`);
    act(() => result.current.isolate("base")); say();
    act(() => result.current.setRegsLayer("salmon"));
    await waitFor(() => expect(result.current.salmonLoading).toBe(true)); say();
    act(() => result.current.isolate("closed")); say();
    await act(async () => { arrive(facts); });
    await waitFor(() => expect(result.current.salmonLoading).toBe(false)); say();
    expect(seen).toEqual(["standard drawn: base", "salmon loading: null", "salmon loading: null", "salmon drawn: closed"]);
  });
});

describe("(T1852) the map's first line is about the place the map opens on", () => {
  afterEach(cleanup);
  it("asks for the watershed in the view of a link's place, and knows its zoom, before the map has moved", async () => {
    const asked: number[][] = [];
    const src = { ...makeFixtureSource(), basinIn: async (box: readonly number[]) => { asked.push([...box]); return null; } };
    const { result } = renderHook(() => useMapColouring({ source: src as never, status: STATUS, pairing: PAIRING, tiles: TILES, mapTab: "conditions",
      mapDay: null, epoch: 0, startsAt: { lat: 49.4, lon: -123, zoom: 13 } }));
    await waitFor(() => expect(asked).toEqual([[-123, 49.4, -123, 49.4]]));
    expect([result.current.zoomedOut, result.current.landFar, result.current.obstaclesFar]).toEqual([false, false, false]);
  });
});

/** (T2151) Labels sent just as a look is written left a phone's rivers in the flow's colour under Temp: the way in sends none. */
const IDX = { stations: {} };
describe("(T2151) Temp entered from Level", () => {
  afterEach(cleanup);
  it("labels nothing anew: the standings stay Level's, the temperatures were read when Conditions opened", async () => {
    let asked = 0;
    const src = { ...makeFixtureSource(), temperatureClasses: async () => { asked++; return makeFixtureSource().temperatureClasses(); } };
    const { result } = renderHook(() => useMapColouring({ source: src, status: STATUS, pairing: PAIRING, tiles: TILES, mapTab: "conditions", mapDay: null, epoch: 0,
      feed: { index: async () => IDX } as never }));
    await waitFor(() => expect([result.current.cond.standing?.values, result.current.temps?.steps].every((x) => x)).toBe(true));
    const flow = result.current.cond.standing!.values;
    act(() => result.current.setFlowParam("level"));
    await waitFor(() => expect(result.current.cond.standing!.values).not.toBe(flow));
    const level = result.current.cond.standing, temps = result.current.temps;
    act(() => result.current.setFlowParam("temperature"));
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    expect([result.current.mm.quantity, result.current.cond.standing === level, result.current.temps === temps, asked]).toEqual(["temperature", true, true, 1]);
    act(() => result.current.setFlowParam("discharge"));
    await waitFor(() => expect(result.current.cond.standing!.values).toBe(flow));
  });
});
