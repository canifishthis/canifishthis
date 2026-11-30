import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setFailureSink } from "./failure";
import { RESTART_WATCH_MS, watchRestart } from "./restart";

let reported: string[] = [];
let undo = () => {};
beforeEach(() => { vi.useFakeTimers(); reported = []; undo = setFailureSink((e) => reported.push((e as Error).message)); });
afterEach(() => { undo(); vi.useRealTimers(); });

describe("the restart is watched (T1330)", () => {
  it("still running after the wait: reported, and the reader is told", () => {
    const stuck: string[] = [];
    watchRestart(() => new Promise(() => {}), (e) => stuck.push(e.message));
    vi.advanceTimersByTime(RESTART_WATCH_MS - 1);
    expect([stuck, reported]).toEqual([[], []]);
    vi.advanceTimersByTime(1);
    const said = `restart: the app was still running ${RESTART_WATCH_MS} ms after it asked to restart`;
    expect([stuck, reported]).toEqual([[said], [said]]);
  });

  it("a reload that resolves without restarting (the native call's quiet no-op) is the same failure", async () => {
    const stuck: string[] = [];
    watchRestart(() => Promise.resolve(), (e) => stuck.push(e.message), 100);
    await vi.advanceTimersByTimeAsync(100);
    expect(stuck).toEqual(["restart: the app was still running 100 ms after it asked to restart"]);
  });

  it("a refused reload is said at once, once (the timer is cleared)", async () => {
    const stuck: string[] = [];
    watchRestart(() => Promise.reject(new Error("no activity")), (e) => stuck.push(e.message));
    await vi.advanceTimersByTimeAsync(0);
    expect(stuck).toEqual(["restart: the reload was refused: no activity"]);
    await vi.advanceTimersByTimeAsync(RESTART_WATCH_MS * 2);
    expect([stuck.length, reported]).toEqual([1, ["restart: the reload was refused: no activity"]]);
  });
});
