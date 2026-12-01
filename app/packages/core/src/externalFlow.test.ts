import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { duringExternalFlow, EXTERNAL_FLOW_GRACE_MS, inExternalFlow } from "./externalFlow";

beforeEach(() => { vi.useFakeTimers({ now: 1_000_000 }); });
afterEach(() => { vi.useRealTimers(); });

describe("the phone's own flows (T1330 review)", () => {
  it("open while a flow runs (overlapping flows counted), and for the grace after the last ends", async () => {
    vi.advanceTimersByTime(EXTERNAL_FLOW_GRACE_MS);
    expect(inExternalFlow()).toBe(false);
    let endA = () => {}, endB = () => {};
    const a = duringExternalFlow(() => new Promise<string>((ok) => { endA = () => ok("a"); }));
    const b = duringExternalFlow(() => new Promise<string>((ok) => { endB = () => ok("b"); }));
    expect(inExternalFlow()).toBe(true);
    endA(); expect(await a).toBe("a");
    vi.advanceTimersByTime(EXTERNAL_FLOW_GRACE_MS * 2);
    expect(inExternalFlow()).toBe(true);                 // b is still up
    endB(); await b;
    vi.advanceTimersByTime(EXTERNAL_FLOW_GRACE_MS - 1);
    expect(inExternalFlow()).toBe(true);                 // the return that flow caused
    vi.advanceTimersByTime(1);
    expect(inExternalFlow()).toBe(false);
  });

  it("a flow that fails passes its failure on and still ends", async () => {
    await expect(duringExternalFlow(async () => { throw new Error("refused"); })).rejects.toThrow("refused");
    vi.advanceTimersByTime(EXTERNAL_FLOW_GRACE_MS);
    expect(inExternalFlow()).toBe(false);
  });
});
