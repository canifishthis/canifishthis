/**
 * (T1748, owner 2026-12-22: "The map tries again by itself") A LOST FILE OF THE MAP IS ASKED AGAIN BY ITSELF: one failed request left a
 * river DFO closes drawn open, or the bait ban and fly-only marks off, until a reload. Offline it waits for the line instead.
 *
 * Mutations each test kills: no timer; the same wait for ever; a timer that goes on after the answer or while offline; `missing`
 * that goes away while the file is asked again; a hook that does not put the try in its key.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { WaterSource } from "@app/data";
import { RETRY_WAITS_MS } from "./askAgain";
import { NetContext, NO_NET } from "./net";
import { useMethodColour, useSalmonColour, useSalmonHead } from "./salmonColour";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
const DAY = new Date(2026, 6, 20, 12), COMMON = { paired: true, statusOk: true, mapTab: true };
const cut = () => Object.assign(new Error("cut"), { environment: true });
const pass = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

/** Each file's hook, asked the same way: `ask` answers the source's read. */
const HOOKS = {
  head: (ask: () => Promise<unknown>) => { const source = { salmonHead: ask } as unknown as WaterSource;
    return () => { const r = useSalmonHead({ source, ...COMMON }); return { missing: r.missing, has: r.head !== null }; }; },
  salmon: (ask: () => Promise<unknown>) => { const source = { salmonFacts: ask } as unknown as WaterSource;
    return () => { const r = useSalmonColour({ source, ...COMMON, day: DAY }); return { missing: r.missing, has: r.facts !== null }; }; },
  gear: (ask: () => Promise<unknown>) => { const source = { methodFacts: ask } as unknown as WaterSource;
    return () => { const r = useMethodColour({ source, ...COMMON, day: DAY }); return { missing: r.missing, has: r.feed !== null }; }; },
};

describe("(T1748) a lost file is asked again", () => {
  for (const [name, hook] of Object.entries(HOOKS)) {
    it(`${name}: missing until it is in, asked after each wait, then left alone`, async () => {
      let asks = 0, down = true;
      const { result } = renderHook(hook(async () => { asks++; if (down) throw cut(); return {}; }));
      await pass(0);
      const seen = [[asks, result.current]];
      await pass(RETRY_WAITS_MS[0]! - 1);
      seen.push([asks, result.current]);
      await pass(1);
      seen.push([asks, result.current]);
      await pass(RETRY_WAITS_MS[1]! - 1);
      seen.push([asks, result.current]);
      down = false;
      await pass(1);
      seen.push([asks, result.current]);
      await pass(3_600_000);
      seen.push([asks, result.current]);
      const lost = { missing: true, has: false }, there = { missing: false, has: true };
      expect(seen).toEqual([[1, lost], [1, lost], [2, lost], [2, lost], [3, there], [3, there]]);
    });
  }

  // MUTATION (T1949): the saved closures asked only at the first read -> after one lost file a weak line leaves the map without them
  it("(T1949) the saved closures are asked again with each try, and drawn while DFO's live file is on its way", async () => {
    let live = 0, saved = 0;
    const facts = async () => { if (++saved === 1) throw cut(); return {}; };
    const source = { salmonFacts: async () => { if (++live === 1) throw cut(); return new Promise(() => {}); }, salmonSaved: { facts, head: facts } } as unknown as WaterSource;
    const { result } = renderHook(() => useSalmonColour({ source, ...COMMON, day: DAY }).facts !== null);
    await pass(0);
    const lost = result.current;
    await pass(RETRY_WAITS_MS[0]!);
    expect([lost, live, saved, result.current]).toEqual([false, 2, 2, true]);
  });

  it("still missing while a try is on its way; the last wait is the one kept", async () => {
    let asks = 0, hang = false;
    const { result } = renderHook(HOOKS.gear(async () => { asks++; if (hang) return new Promise(() => {}); throw cut(); }));
    await pass(0);
    for (const w of RETRY_WAITS_MS) await pass(w);
    const last = RETRY_WAITS_MS.at(-1)!, before = asks;
    hang = true;
    await pass(last);
    expect([before, asks, result.current.missing]).toEqual([RETRY_WAITS_MS.length + 1, before + 1, true]);
  });

  it("offline nothing is asked; the line coming back asks at once", async () => {
    let asks = 0, offline = true;
    const wrapper = ({ children }: { children: ReactNode }) =>
      <NetContext.Provider value={{ ...NO_NET, mode: { low: false, why: null, offline } }}>{children}</NetContext.Provider>;
    const { result, rerender } = renderHook(HOOKS.salmon(async () => { asks++; if (offline) throw cut(); return {}; }), { wrapper });
    await pass(3_600_000);
    const away = asks;
    offline = false; rerender();
    await pass(0);
    expect([away, asks, result.current]).toEqual([1, 2, { missing: false, has: true }]);
  });
});
