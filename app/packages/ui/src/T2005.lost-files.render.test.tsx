/**
 * (T2005, Dawson 2026-12-25, r81-twin-4, r82-lost-1, -2, -4) A LOST FILE IS ASKED AGAIN BY ITSELF, and what is said while it is lost is
 * true: the Conditions colours and days, the watershed on the map, a water's own days, the run timing, a gauge's page and its past years.
 *
 * Mutations killed: a hook without its timer; a try that is not in the read's key; `again` that asks nothing; what is lost forgotten while
 * it is asked again; unread live gauges said as "No gauge reading"; a gauge whose past years were not read counted as one with none.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { Basin, GaugeFeed, WaterSource } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { clearAnswers, noRecordLine } from "./answers";
import { RETRY_WAITS_MS } from "./askAgain";
import { useViewBasin, type MapView } from "./basin";
import { useBasinDays, viewBasinAsk } from "./basinDays";
import { useConditionsColour } from "./conditionsColour";
import { useForecastRow } from "./forecastRow";
import { useGaugePage } from "./gaugePage";
import type { PanelFeed } from "./panel";
import { useRunTiming } from "./runTiming";
import { useStationChart } from "./stationChart";

// a set hour: run in the last minutes of the B.C. day, the day turned inside a test, and what is asked again at midnight was asked again
beforeEach(() => { vi.useFakeTimers({ now: Date.parse("2026-12-25T20:00:00Z") }); clearAnswers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
const cut = () => Object.assign(new Error("cut"), { environment: true });
const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

const CHWK: Basin = { id: "CHWK", name: "Chilliwack River" };
const NO_GROUPS = {} as unknown as WaterSource;
const HERE = viewBasinAsk(CHWK, null);
const CLASSES = { release: "r", classes: [], classOf: () => null, basins: new Map() };
const feed = { index: async () => ({ stations: {} }) } as unknown as PanelFeed;
const VIEW: MapView = { lon: -122, lat: 49, bounds: [-122.1, 48.9, -121.9, 49.1] }, COVER = { top: 0, bottom: 0, width: 100, height: 100 };

/** Each hook with a read that `ask` answers: whether it says the read is lost, whether it has its answer, and its Try again. */
const HOOKS: Record<string, (ask: () => Promise<unknown>) => () => { lost: boolean; has: boolean; again?: () => void }> = {
  "the days of the watershed in view": (ask) => { const source = { standingClasses: async () => { await ask(); return CLASSES; } } as unknown as WaterSource;
    return () => { const r = useForecastRow({ source, feed, basin: HERE, quantity: "discharge", horizon: 0, enabled: true });
      return { lost: r.state === "failed", has: r.state === "ready", ...(r.state === "failed" ? { again: r.again! } : {}) }; }; },
  "the colours of Conditions": (ask) => { const source = { standingClasses: async () => { await ask(); return CLASSES; } } as unknown as WaterSource;
    return () => { const r = useConditionsColour({ source, feed, paired: true, onConditions: true, quantity: "discharge", horizon: 0, visible: [] });
      return { lost: r.standing === null, has: r.standing !== null, again: r.again }; }; },
  "the watershed on the map": (ask) => { const source = { basinIn: async () => { await ask(); return CHWK; } } as unknown as WaterSource;
    return () => { const r = useViewBasin(source, true, VIEW, COVER); return { lost: r.viewBasinError !== null, has: r.viewBasin?.id === "CHWK", again: r.again }; }; },
  "the run timing": (ask) => { const facts = { handles: "a", slots: ["Steelhead"], defaultSlot: 0 };
    const source = { latest: async () => { try { await ask(); } catch { return null; } return { facts, from: "live" }; } } as never;
    return () => { const r = useRunTiming({ source, wanted: true, paired: true, tiles: "a.1" }); return { lost: r.problem === "failed", has: r.facts !== null, again: r.again }; }; },
  "a gauge's page": (ask) => { const loader = { release: "r", manifest: { files: { conditions: {} } }, db: async () => { await ask(); return { all: async () => [] }; } } as unknown as ReleaseLoader;
    return () => { const r = useGaugePage(loader, "08MH001"); return { lost: r.lost, has: r.page.state === "ready", again: r.again }; }; },
  "a gauge's past years": (ask) => { const source = { gaugeParameters: async () => { await ask(); return ["discharge"]; }, gaugeSeries: async () => null } as never;
    return () => { const r = useStationChart(source, "08MH001" as never, { width: 300, parameter: "discharge", onParameter: () => {}, feed: null as GaugeFeed | null });
      return { lost: r.recordLost, has: r.known && r.banded.length === 1, again: r.recordAgain }; }; },
};

describe("(T2005) a lost file is asked again", () => {
  for (const [name, hook] of Object.entries(HOOKS)) {
    it(`${name}: lost until it is in, asked after each wait, then left alone`, async () => {
      let asks = 0, down = true;
      const { result } = renderHook(hook(async () => { asks++; if (down) throw cut(); }));
      const said = () => ({ lost: result.current.lost, has: result.current.has });
      await pass(0);
      const first = asks, seen = [said()];
      await pass(RETRY_WAITS_MS[0]! - 1);
      const before = asks;
      await pass(1);
      const second = asks;
      seen.push(said());
      down = false;
      await pass(RETRY_WAITS_MS[1]!);
      const third = asks;
      seen.push(said());
      await pass(200_000);
      const gone = { lost: true, has: false };
      expect([first > 0, before === first, second > first, third > second, asks === third, seen]).toEqual([true, true, true, true, true, [gone, gone, { lost: false, has: true }]]);
    });

    it(`${name}: Try again asks at once`, async () => {
      let asks = 0, down = true;
      const { result } = renderHook(hook(async () => { asks++; if (down) throw cut(); }));
      await pass(0);
      const before = asks;
      down = false;
      await act(async () => { result.current.again!(); });
      await pass(0);
      expect([asks > before, result.current.lost, result.current.has]).toEqual([true, false, true]);
    });
  }

  it("run timing and a gauge's past years are still said lost while they are asked again", async () => {
    const seen: boolean[] = [];
    for (const k of ["the run timing", "a gauge's past years", "a gauge's page"]) {
      let hang = false;
      const { result, unmount } = renderHook(HOOKS[k]!(async () => { if (hang) return new Promise(() => {}); throw cut(); }));
      await pass(0);
      hang = true;
      await pass(RETRY_WAITS_MS[0]!);
      seen.push(result.current.lost);
      unmount();
    }
    expect(seen).toEqual([true, true, true]);
  });
});

describe("(T2005) a failure is of its own question", () => {
  // MUTATION: the failure kept for whatever is asked now -> the next gauge says "could not load" while it is still on its way
  it("the next gauge is not lost while it is read", async () => {
    const source = { gaugeParameters: async (s: string) => { if (s === "A") throw cut(); return new Promise(() => {}); }, gaugeSeries: async () => null } as never;
    const h = renderHook(({ s }) => useStationChart(source, s as never, { width: 300, parameter: "discharge", onParameter: () => {}, feed: null }).recordLost, { initialProps: { s: "A" } });
    await pass(0);
    const first = h.result.current;
    h.rerender({ s: "B" });
    await pass(0);
    expect([first, h.result.current]).toEqual([true, false]);
  });

  it("a release with no watershed groups is not asked again: the answer would be the same", async () => {
    const h = renderHook(() => { const source = NO_GROUPS; return useViewBasin(source, true, VIEW, COVER); });
    await pass(0);
    const error = h.result.current.viewBasinError;
    await pass(400_000);
    expect([error?.message, h.result.current.viewBasinError === error]).toEqual(["basins: this source carries no watershed groups", true]);
  });
});

describe("(T2005) what is not read is not said to be missing", () => {
  it("the live gauges could not be read: the watershed says so, not that it has no gauge reading", async () => {
    const source = { standingClasses: async () => CLASSES } as unknown as WaterSource;
    const at = async (index: unknown) => {
      const h = renderHook(() => useBasinDays({ source, feed: { index: async () => index } as unknown as PanelFeed, basin: HERE, for: "water", quantity: "discharge", horizon: 0, enabled: true }));
      await pass(0);
      const s = h.result.current;
      return s.state === "none" ? s.line : s.state === "ready" ? s.vm.days[0]!.word : s.state;
    };
    expect([await at(null), await at({ stations: {} })]).toEqual(["Chilliwack River watershed. The app could not get the live readings.", "No gauge reading"]);
  });

  it("a gauge whose past years were not read is not \"Too new to say\"", async () => {
    const { result } = renderHook(() => useStationChart({ gaugeParameters: async () => { throw cut(); }, gaugeSeries: async () => null } as never, "08MH001" as never,
      { width: 300, parameter: "discharge", onParameter: () => {}, feed: null }));
    await pass(0);
    const r = result.current;
    expect([r.recordLost, r.known, r.charts, r.silent, noRecordLine(r.shown, r.banded, r.known, ["discharge"])]).toEqual([true, false, false, false, null]);
  });
});
