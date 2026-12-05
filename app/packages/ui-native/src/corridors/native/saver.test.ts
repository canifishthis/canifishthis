/**
 * (T1411 PR 2) THE PHONE'S CORRIDOR DOWNLOADS over a fake engine: the store is what the engine keeps (after a restart
 * too), progress moves it at most once a tick and never its outline, Wi-Fi only holds a download, Stop removes, a failure
 * is a failed row and a report, and the engine's cancel for a pause is expected.
 */
import { describe, expect, it, vi } from "vitest";
import { corridorShape, corridorStore, type Corridor } from "@app/core/corridors";
import { corridorRecord } from "@app/core/corridor-save";
import type { CorridorPacks, PackStatus, PackWatch } from "@app/map/corridor-packs";
import { corridorSaver } from "./saver";

const river = (id: string, over: Partial<Corridor> = {}): Corridor => ({
  id, item: `item-${id}`, name: `River ${id}`, detail: "standard", noun: "river", part: "whole", km: 15, state: "downloading",
  bytes: 0, of: 8_500_000, progress: 0, ...corridorShape([[[-123.3, 49.1], [-123.1, 49.1]]])!, ...over });

function engine(listed: { id: string; done: boolean; bytes: number; record: unknown }[] = []) {
  const calls: string[] = [];
  let w: PackWatch | null = null;
  const packs: CorridorPacks = {
    list: async () => listed.map((p) => ({ ...p, progress: p.done ? 1 : 0.3, required: null, completed: null })),
    create: async (id) => { calls.push(`create ${id}`); },
    pause: async (id) => { calls.push(`pause ${id}`); w?.error(id, "Canceled"); },
    resume: async (id) => { calls.push(`resume ${id}`); },
    remove: async (id) => { calls.push(`remove ${id}`); },
    watch: (x) => { w = x; return () => { w = null; }; },
  };
  let metered = false, on: ((m: boolean) => void) | null = null;
  const net = { metered: () => metered, watchMetered: (f: (m: boolean) => void) => { on = f; return () => {}; } };
  const reports: string[] = [];
  const store = corridorStore([], (e) => reports.push(String(e)));
  const saver = corridorSaver({ packs, store, net, report: (e) => reports.push((e as Error).message), tick: 50 });
  const tick = (s: Partial<PackStatus> & { id: string }) =>
    w!.progress({ done: false, bytes: 0, progress: null, required: null, completed: null, ...s });
  return { calls, store, saver, reports, tick, fail: (id: string, m: string) => w!.error(id, m),
           net: (m: boolean) => { metered = m; on?.(m); } };
}

const flush = () => new Promise((r) => setTimeout(r, 0));
const row = (e: ReturnType<typeof engine>) => e.store.get().corridors.map((c) => [c.id, c.state, c.bytes, c.progress]);

describe("(T1411 PR 2) a phone's corridor downloads", () => {
  it("after a restart the store is what the engine keeps; one the app was closed in goes on; an unreadable record is reported", async () => {
    const e = engine([{ id: "a", done: true, bytes: 5, record: corridorRecord(river("a")) },
                      { id: "b", done: false, bytes: 2, record: corridorRecord(river("b")) },
                      { id: "c", done: true, bytes: 1, record: { v: 9 } }]);
    await e.saver.start();
    expect([row(e), e.calls, e.reports]).toEqual([
      [["a", "kept", 5, 1], ["b", "downloading", 2, 0.3]], ["resume b"], ["corridor c: its record is version 9, not 1"]]);
  });

  it("progress moves the row at most once a tick, never its outline; done at once", async () => {
    vi.useFakeTimers();
    try {
      const e = engine();
      await e.saver.start();
      await e.saver.save(river("a"));
      const shape = e.store.get().corridors[0]!.shape, plain = e.store.get().plain;
      let writes = 0;
      e.store.subscribe(() => { writes++; });
      for (let i = 1; i <= 10; i++) e.tick({ id: "a", bytes: i * 10, progress: i / 100 });
      expect(writes).toBe(0);
      vi.advanceTimersByTime(50);
      expect([writes, row(e)]).toEqual([1, [["a", "downloading", 100, 0.1]]]);
      e.tick({ id: "a", bytes: 500, progress: 0.2 });
      e.tick({ id: "a", done: true, bytes: 900, progress: 1 });
      vi.advanceTimersByTime(50);
      expect([writes, row(e), e.store.get().corridors[0]!.shape === shape, e.store.get().plain === plain])
        .toEqual([2, [["a", "kept", 900, 1]], true, true]);
    } finally { vi.useRealTimers(); }
  });

  it("Wi-Fi only on a metered connection: made and held; goes on with Wi-Fi; held again on mobile data", async () => {
    const e = engine();
    await e.saver.start();
    e.saver.setWifiOnly(true);
    e.net(true);
    await e.saver.save(river("a"));
    expect([row(e), e.calls, e.reports]).toEqual([[["a", "waiting-wifi", 0, 0]], ["create a", "pause a"], []]);
    e.net(false); await flush();
    expect([row(e)[0]![1], e.calls.at(-1)]).toEqual(["downloading", "resume a"]);
    e.net(true); await flush();
    expect([row(e)[0]![1], e.calls.at(-1), e.reports]).toEqual(["waiting-wifi", "pause a", []]);
    e.saver.setWifiOnly(false); await flush();
    expect([row(e)[0]![1], e.calls.at(-1)]).toEqual(["downloading", "resume a"]);
  });

  it("Stop removes what came; Remove deletes the region and the row", async () => {
    const e = engine([{ id: "k", done: true, bytes: 5, record: corridorRecord(river("k")) }]);
    await e.saver.start();
    await e.saver.save(river("a"));
    await e.saver.stop("a");
    await e.saver.remove("k");
    expect([row(e), e.calls, e.reports]).toEqual([[], ["create a", "pause a", "remove a", "remove k"], []]);
  });

  it("a load the engine fails is a failed row, reported by name", async () => {
    const e = engine();
    await e.saver.start();
    await e.saver.save(river("a"));
    e.fail("a", "Tile pack limit exceeded");
    expect([row(e), e.reports]).toEqual([[["a", "failed", 0, 0]],
      ["corridor a (River a): the download failed: Tile pack limit exceeded"]]);
  });
});
