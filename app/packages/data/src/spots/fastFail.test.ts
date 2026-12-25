import { describe, expect, it, vi } from "vitest";
import { DEADLINE_MS, DEAD_LINE_MS, fastFail, fastPorts } from "./fastFail";

describe("(T307) fast-fail capture ports", () => {
  it("offline: no ask is made, the answer is the failed-fetch answer, at once", async () => {
    const gaugeNow = vi.fn(async () => ({ value: 1 }));
    const at = vi.fn(async () => ({ t: 1 }));
    const index = vi.fn(async () => ({}));
    const p = fastPorts({ source: { gaugeNow, panelsFor: async () => 7 } as any, weather: { at } as any, feed: { index } },
                        () => false);
    const t0 = Date.now();
    expect(await p.source.gaugeNow("x" as any)).toBeNull();
    expect(await p.weather!.at(1, 2, new Date())).toBeNull();
    await expect(p.feed!.index()).rejects.toThrow();
    expect(await (p.source as any).panelsFor()).toBe(7);                 // on-device lookups pass through
    expect(gaugeNow).not.toHaveBeenCalled(); expect(at).not.toHaveBeenCalled(); expect(index).not.toHaveBeenCalled();
    expect(Date.now() - t0).toBeLessThan(100);
  });
  it("online but hanging: cut at the deadline; a fast answer passes", async () => {
    vi.useFakeTimers();
    const hang = fastFail(() => new Promise<number>(() => {}), () => true, () => -1, 2500);
    await vi.advanceTimersByTimeAsync(2500);
    expect(await hang).toBe(-1);
    vi.useRealTimers();
    expect(await fastFail(async () => 5, () => true, () => -1)).toBe(5);
  });
  it("(T1956) the flow of a past day has the same limit, and a second ask on a dead line does not wait as long again", async () => {
    vi.useFakeTimers();
    const never = (..._: unknown[]) => new Promise<never>(() => {});
    const asked = vi.fn(never), online = () => true;
    const p = fastPorts({ source: { gaugeParameters: never } as any, history: { hydat: { day: asked }, online } }, online);
    const settledAt = async (ask: Promise<unknown>): Promise<number> => {
      const from = Date.now();
      let at = -1;
      ask.catch(() => { at = Date.now() - from; });
      await vi.advanceTimersByTimeAsync(5_000);
      return at;
    };
    expect(p.history!.online).toBe(online);
    expect(await settledAt(p.history!.hydat.day("08MF005", "2026-12-24"))).toBe(DEADLINE_MS);
    expect(asked).toHaveBeenCalledWith("08MF005", "2026-12-24");
    expect(await settledAt(p.source.gaugeParameters("08MF005" as any))).toBe(DEAD_LINE_MS);
    vi.useRealTimers();
  });
  it("(T1956) a slow weather host does not cut the gauge's time short", async () => {
    vi.useFakeTimers();
    const late = () => new Promise<any>((ok) => setTimeout(() => ok({ value: 7 }), 1_000));
    const p = fastPorts({ source: { gaugeNow: late } as any, weather: { at: () => new Promise<never>(() => {}) } as any }, () => true);
    const sky = p.weather!.at(1, 2, new Date());
    await vi.advanceTimersByTimeAsync(DEADLINE_MS);
    expect(await sky).toBeNull();
    const flow = p.source.gaugeNow("x" as any);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await flow).toEqual({ value: 7 });
    vi.useRealTimers();
  });
});
