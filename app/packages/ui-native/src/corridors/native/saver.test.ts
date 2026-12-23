/**
 * (T1411 PR 2) THE PHONE'S CORRIDOR DOWNLOADS over a fake engine: the store is what the engine keeps (after a restart
 * too), progress moves it at most once a tick and never its outline, Wi-Fi only holds a download, Stop removes, a failure
 * is a failed row and a report, and the engine's cancel for a pause is expected.
 */
import { describe, expect, it, vi } from "vitest";
import { corridorShape, corridorStore, type Corridor } from "@app/core/corridors";
import { corridorRecord } from "@app/core/corridor-save";
import type { CorridorPacks, PackStatus, PackWatch } from "@app/map/corridor-packs";
import { corridorSaver, SWEPT } from "./saver";
import type { DownloadService } from "../corridorService";

const river = (id: string, over: Partial<Corridor> = {}): Corridor => ({
  id, item: `item-${id}`, name: `River ${id}`, detail: "standard", noun: "river", part: "whole", km: 15, state: "downloading",
  bytes: 0, of: 8_500_000, progress: 0, ...corridorShape([[[-123.3, 49.1], [-123.1, 49.1]]])!, ...over });

/** `cancels`: the errors the engine sends per pause (iOS: two, its tile task's and its style pack task's, each later);
 *  `wifiOnly`: the setting as the saver is told it at the start (undefined: never told) */
function engine(listed: { id: string; done: boolean; bytes: number; record: unknown }[] = [],
                o: { cancels?: number; wifiOnly?: boolean | null; create?: Promise<void>; service?: boolean; serviceThrows?: boolean; slowStart?: boolean;
                     removeFails?: boolean; freeFails?: boolean; freeMs?: number; freeHangs?: boolean;
                     freeTimeout?: number; sweep?: { read(): string | null; write(text: string): void } } = {}) {
  const calls: string[] = [];
  const frees: string[] = [];
  /** (T1581) frees running at once: now, and the most seen */
  const freeing = { now: 0, most: 0 };
  let w: PackWatch | null = null;
  const packs: CorridorPacks = {
    list: async () => listed.map((p) => ({ ...p, progress: p.done ? 1 : 0.3, required: null, completed: null })),
    create: async (id) => { calls.push(`create ${id}`); await o.create; calls.push(`made ${id}`); },
    pause: async (id) => {
      calls.push(`pause ${id}`);
      for (let i = 0; i < (o.cancels ?? 1); i++) setTimeout(() => w?.error(id, "Canceled"), i);
    },
    resume: async (id) => { calls.push(`resume ${id}`); },
    // a remove takes a moment: the pause's cancels come while the row is still listed
    remove: async (id) => { calls.push(`remove ${id}`); await new Promise((r) => setTimeout(r, 3));
                            if (o.removeFails) throw new Error(`corridor pack ${id}: removing failed: locked`); },
    // (T1581) what the free saw: the rows still listed when it ran (a free is logged apart, so the calls above stay as they were)
    free: async () => {
      frees.push(store.get().corridors.map((c) => c.id).join(",") || "-");
      if (o.freeHangs && frees.length === 1) return new Promise<number>(() => {});
      if (++freeing.now > freeing.most) freeing.most = freeing.now;
      await new Promise((r) => setTimeout(r, o.freeMs ?? 0));
      freeing.now--;
      if (o.freeFails) throw new Error("corridor pack *: freeing removed pictures failed: DatabaseError: locked");
      return 1_000;
    },
    watch: (x) => { w = x; return () => { w = null; }; },
  };
  let metered = false, on: ((m: boolean) => void) | null = null;
  const net = { metered: () => metered, watchMetered: (f: (m: boolean) => void) => { on = f; return () => {}; } };
  const reports: string[] = [];
  /** (T1696) the frees that had ended each time the saver said one had */
  const freed: number[] = [];
  const store = corridorStore([], (e) => reports.push(String(e)));
  /** (T1549) the foreground service, as a log of what it was told */
  const svc: string[] = [];
  const say = (what: string) => async () => { svc.push(what); if (o.serviceThrows) throw new Error("service is down"); };
  const service: DownloadService = {
    // slowStart: the native start takes a moment and is logged when it is done (what the service saw last)
    start: async (n) => { if (o.slowStart) await new Promise((r) => setTimeout(r, 10));
                          svc.push(`start ${n.title} | ${n.text} | ${n.percent}`); if (o.serviceThrows) throw new Error("service is down"); },
    update: async (n) => { svc.push(`update ${n.title} | ${n.text} | ${n.percent}`); },
    finish: async (n) => { svc.push(`finish ${n.title} | ${n.text}`); },
    fail: async (n) => { svc.push(`fail ${n.title} | ${n.text}`); },
    hold: async (n) => { svc.push(`hold ${n.title} | ${n.text}`); },
    stop: say("stop"), askNotifications: say("ask"),
  };
  const saver = corridorSaver({ packs, store, net, report: (e) => reports.push((e as Error).message), tick: 50, freed: () => { freed.push(frees.length - freeing.now); },
                                ...(o.service ? { service: () => service } : {}), ...(o.freeTimeout ? { freeTimeout: o.freeTimeout } : {}),
                                ...(o.sweep ? { sweep: o.sweep } : {}) });
  if (o.wifiOnly !== undefined) saver.setWifiOnly(o.wifiOnly);
  const tick = (s: Partial<PackStatus> & { id: string }) =>
    w!.progress({ done: false, bytes: 0, progress: null, required: null, completed: null, ...s });
  return { calls, frees, freed, freeing, store, saver, reports, tick, svc, fail: (id: string, m: string) => w!.error(id, m),
           net: (m: boolean) => { metered = m; on?.(m); } };
}

const flush = () => new Promise((r) => setTimeout(r, 5));
const row = (e: ReturnType<typeof engine>) => e.store.get().corridors.map((c) => [c.id, c.state, c.bytes, c.progress]);

describe("(T1696) a failed area tried again", () => {
  it("the same area goes on, its stretch and detail kept; no second one beside it", async () => {
    const e = engine([], { wifiOnly: false });
    await e.saver.start();
    const c = river("a", { detail: "standard", part: "middle", km: 12, stretch: { from: 3, to: 15, total: 40 } });
    await e.saver.save(c);
    e.fail("a", "network");
    expect(e.store.get().corridors.map((x) => [x.id, x.state, x.failure])).toEqual([["a", "failed", "network"]]);
    await e.saver.retry("a");
    expect([e.store.get().corridors, e.calls]).toEqual([[{ ...c, state: "downloading", bytes: 0, progress: 0, failure: null }],
      ["create a", "made a", "create a", "made a"]]);
  });

  it("on mobile data it waits for Wi-Fi like any other; an area that did not fail, or cannot be read, is left alone", async () => {
    const e = engine([{ id: "c", done: true, bytes: 1_000, record: { v: 9 } }], { wifiOnly: true });
    await e.saver.start();
    await e.saver.save(river("a"));
    await e.saver.retry("a");
    await e.saver.retry("c");
    expect(e.calls).toEqual(["create a", "made a"]);
    e.fail("a", "network");
    e.net(true); await flush();
    await e.saver.retry("a");
    expect([row(e).find((r) => r[0] === "a")![1], e.calls.at(-1)]).toEqual(["waiting-wifi", "pause a"]);
  });
});

describe("(T1411 PR 2) a phone's corridor downloads", () => {
  it.each([false, true])("(T1696) says when the pictures of a removed area are gone, not before (the free fails: %s)", async (freeFails) => {
    const e = engine([{ id: "a", done: true, bytes: 5, record: corridorRecord(river("a")) }], { wifiOnly: false, freeMs: 20, freeFails });
    await e.saver.start();
    const gone = e.saver.remove("a");
    await new Promise((r) => setTimeout(r, 10));
    expect([row(e), e.freed]).toEqual([[], []]);
    await gone;
    expect(e.freed).toEqual([1]);
  });

  it("after a restart the store is what the engine keeps; one the app was closed in goes on; an unreadable record is reported", async () => {
    const e = engine([{ id: "a", done: true, bytes: 5, record: corridorRecord(river("a")) },
                      { id: "b", done: false, bytes: 2, record: corridorRecord(river("b")) }], { wifiOnly: false });
    await e.saver.start();
    expect([row(e), e.calls, e.reports]).toEqual([[["a", "kept", 5, 1], ["b", "downloading", 2, 0.3]], ["resume b"], []]);
  });

  it("(W46) a region whose record does not read is reported and listed as a failed row, and Remove deletes it", async () => {
    const e = engine([{ id: "c", done: true, bytes: 1_000, record: { v: 9 } }], { wifiOnly: false });
    await e.saver.start();
    expect([e.store.get().corridors.map((c) => [c.id, c.name, c.state, c.bytes]), e.reports]).toEqual([
      [["c", "Unknown satellite area", "failed", 1_000]], ["corridor c: its record is version 9, not 1"]]);
    await e.saver.remove("c");
    expect([row(e), e.calls]).toEqual([[], ["remove c"]]);
  });

  it("the Wi-Fi setting not known yet holds a download the app was closed in on mobile data, till it is known", async () => {
    const e = engine([{ id: "b", done: false, bytes: 2, record: corridorRecord(river("b")) }]);
    e.net(true);
    await e.saver.start();
    expect([row(e), e.calls]).toEqual([[["b", "waiting-wifi", 2, 0.3]], []]);
    e.saver.setWifiOnly(null); await flush();
    expect(e.calls).toEqual([]);
    e.saver.setWifiOnly(false); await flush();
    expect([row(e)[0]![1], e.calls]).toEqual(["downloading", ["resume b"]]);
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

  it.each([1, 2])("Wi-Fi only on a metered connection: made and held; goes on with Wi-Fi; held again (%i cancels per pause)", async (cancels) => {
    const e = engine([], { cancels });
    await e.saver.start();
    e.saver.setWifiOnly(true);
    e.net(true);
    await e.saver.save(river("a"));
    await flush();
    expect([row(e), e.calls, e.reports]).toEqual([[["a", "waiting-wifi", 0, 0]], ["create a", "made a", "pause a"], []]);
    e.net(false); await flush();
    expect([row(e)[0]![1], e.calls.at(-1)]).toEqual(["downloading", "resume a"]);
    e.net(true); await flush();
    expect([row(e)[0]![1], e.calls.at(-1), e.reports]).toEqual(["waiting-wifi", "pause a", []]);
    e.net(false); await flush();
    expect([row(e)[0]![1], e.calls.at(-1), e.reports]).toEqual(["downloading", "resume a", []]);
    e.net(true); await flush();
    e.saver.setWifiOnly(false); await flush();
    expect([row(e)[0]![1], e.calls.at(-1)]).toEqual(["downloading", "resume a"]);
  });

  it.each([1, 2])("Stop removes what came; Remove deletes the region and the row (%i cancels per pause)", async (cancels) => {
    const e = engine([{ id: "k", done: true, bytes: 5, record: corridorRecord(river("k")) }], { cancels, wifiOnly: false });
    await e.saver.start();
    await e.saver.save(river("a"));
    await e.saver.stop("a");
    await e.saver.remove("k");
    await flush();
    expect([row(e), e.calls, e.reports]).toEqual([[], ["create a", "made a", "pause a", "remove a", "remove k"], []]);
  });

  it("(T1581) Remove, Stop and a replaced part each free the pictures at once, after the region and its row are gone", async () => {
    const e = engine([{ id: "k", done: true, bytes: 5, record: corridorRecord(river("k")) },
                      { id: "keep", done: true, bytes: 7, record: corridorRecord(river("keep")) }], { wifiOnly: false });
    await e.saver.start();
    await e.saver.remove("k");
    expect([row(e).map((r) => r[0]), e.frees, e.reports]).toEqual([["keep"], ["keep"], []]);
    await e.saver.save(river("a"));
    await e.saver.stop("a");
    expect([row(e).map((r) => r[0]), e.frees]).toEqual([["keep"], ["keep", "keep"]]);
    await e.saver.save(river("new", { item: "item-keep", replaces: "keep" }));
    e.tick({ id: "new", done: true, bytes: 6, progress: 1 });
    await flush();
    expect([row(e).map((r) => r[0]), e.calls.filter((c) => c.startsWith("remove")), e.frees, e.reports])
      .toEqual([["new"], ["remove k", "remove a", "remove keep"], ["keep", "keep", "new"], []]);
  });

  it("(T1584 step 2) the launch sweep frees once at start, with the kept areas listed and none touched; marked, never again", async () => {
    const kept = [{ id: "k", done: true, bytes: 5, record: corridorRecord(river("k")) },
                  { id: "w", done: false, bytes: 2, record: corridorRecord(river("w")) }];
    let mark: string | null = null;
    const sweep = { read: () => mark, write: (t: string) => { mark = t; } };
    const e = engine(kept, { wifiOnly: false, sweep });
    await e.saver.start();
    await e.saver.start();
    await flush();
    expect([e.frees, mark, e.calls, row(e).map((r) => [r[0], r[1]]), e.reports])
      .toEqual([["k,w"], SWEPT, ["resume w"], [["k", "kept"], ["w", "downloading"]], []]);
    const next = engine(kept, { wifiOnly: false, sweep });   // the next launch: marked, no sweep
    await next.saver.start();
    await flush();
    expect([next.frees, next.reports]).toEqual([[], []]);
  });

  it("(T1584 step 2, W46) a sweep that fails or never answers is reported and leaves no mark: the next launch sweeps again", async () => {
    let mark: string | null = null;
    const sweep = { read: () => mark, write: (t: string) => { mark = t; } };
    const a = engine([], { sweep, freeFails: true });
    await a.saver.start(); await flush();
    expect([a.frees, mark, a.reports]).toEqual([["-"], null, ["corridor pack *: freeing removed pictures failed: DatabaseError: locked"]]);
    const b = engine([], { sweep, freeHangs: true, freeTimeout: 20 });
    await b.saver.start(); await new Promise((r) => setTimeout(r, 40));
    expect([b.frees, mark, b.reports]).toEqual([["-"], null, ["corridor pack *: freeing removed pictures did not answer in 0.02 s"]]);
    const c = engine([], { sweep });
    await c.saver.start(); await flush();
    expect([c.frees, mark, c.reports]).toEqual([["-"], SWEPT, []]);
  });

  it("(T1584 step 2, W46) a mark that cannot be read is reported and nothing is swept; one that cannot be written is reported", async () => {
    const a = engine([], { sweep: { read: () => { throw new Error("mark: unreadable"); }, write: () => {} } });
    await a.saver.start(); await flush();
    expect([a.frees, a.reports]).toEqual([[], ["mark: unreadable"]]);
    const b = engine([], { sweep: { read: () => null, write: () => { throw new Error("mark: disk full"); } } });
    await b.saver.start(); await flush();
    expect([b.frees, b.reports]).toEqual([["-"], ["mark: disk full"]]);
  });

  it("(T1584 review) a sweep that hangs never holds start(): the resume and a replaced part's removal go on at once", async () => {
    let mark: string | null = null;
    const e = engine([{ id: "old", done: true, bytes: 5, record: corridorRecord(river("old")) },
                      { id: "new", done: true, bytes: 6, record: corridorRecord(river("new", { item: "item-old", replaces: "old" })) },
                      { id: "w", done: false, bytes: 2, record: corridorRecord(river("w")) }],
                     { wifiOnly: false, freeHangs: true, freeTimeout: 60_000, sweep: { read: () => mark, write: (t) => { mark = t; } } });
    const done = await Promise.race([e.saver.start().then(() => "started"), new Promise((r) => setTimeout(() => r("held"), 200))]);
    await flush();
    expect([done, e.calls, row(e).map((r) => r[0]), mark]).toEqual(["started", ["resume w", "remove old"], ["new", "w"], null]);
  });

  it("(T1584 step 2) a Remove right after start frees after the sweep, one clear at a time", async () => {
    let mark: string | null = null;
    const e = engine([{ id: "k", done: true, bytes: 5, record: corridorRecord(river("k")) }],
                     { wifiOnly: false, freeMs: 20, sweep: { read: () => mark, write: (t) => { mark = t; } } });
    await e.saver.start();
    await e.saver.remove("k");
    expect([e.frees, e.freeing.most, mark, e.reports]).toEqual([["k", "-"], 1, SWEPT, []]);
  });

  it("(T1581) Removes in a row free one after another, never two clears at once; each frees", async () => {
    const e = engine([{ id: "a", done: true, bytes: 5, record: corridorRecord(river("a")) },
                      { id: "b", done: true, bytes: 7, record: corridorRecord(river("b")) },
                      { id: "c", done: true, bytes: 9, record: corridorRecord(river("c")) }], { wifiOnly: false, freeMs: 20 });
    await e.saver.start();
    await Promise.all([e.saver.remove("a"), e.saver.remove("b"), e.saver.remove("c")]);
    expect([row(e), e.frees.length, e.freeing.most, e.reports]).toEqual([[], 3, 1, []]);
  });

  it("(T1581 review, W46) a free that never answers is reported by name after its timeout; the Remove ends and the next free runs", async () => {
    const e = engine([{ id: "a", done: true, bytes: 5, record: corridorRecord(river("a")) },
                      { id: "b", done: true, bytes: 7, record: corridorRecord(river("b")) }], { wifiOnly: false, freeHangs: true, freeTimeout: 30 });
    await e.saver.start();
    await e.saver.remove("a");
    await e.saver.remove("b");
    expect([row(e), e.frees, e.reports]).toEqual([[], ["b", "-"], ["corridor pack *: freeing removed pictures did not answer in 0.03 s"]]);
  });

  it("(T1581, W46) a free that fails is reported; the area is removed all the same. A remove that fails frees nothing", async () => {
    const e = engine([{ id: "k", done: true, bytes: 5, record: corridorRecord(river("k")) }], { wifiOnly: false, freeFails: true });
    await e.saver.start();
    await e.saver.remove("k");
    expect([row(e), e.reports]).toEqual([[], ["corridor pack *: freeing removed pictures failed: DatabaseError: locked"]]);
    const f = engine([{ id: "k", done: true, bytes: 5, record: corridorRecord(river("k")) }], { wifiOnly: false, removeFails: true });
    await f.saver.start();
    await f.saver.remove("k");
    expect([row(f).map((r) => r[0]), f.frees, f.reports]).toEqual([["k"], [], ["corridor pack k: removing failed: locked"]]);
  });

  it("a Stop or Remove while the region is still being made waits for it: no region is left without a row", async () => {
    let made: () => void = () => {};
    const e = engine([], { wifiOnly: false, create: new Promise<void>((r) => { made = r; }) });
    await e.saver.start();
    const save = e.saver.save(river("a"));
    const stop = e.saver.stop("a");
    await flush();
    expect(e.calls).toEqual(["create a"]);
    made();
    await Promise.all([save, stop]);
    await flush();
    expect([row(e), e.calls, e.reports]).toEqual([[], ["create a", "made a", "pause a", "remove a"], []]);
  });

  it("a load the engine fails is a failed row, reported by name", async () => {
    const e = engine([], { wifiOnly: false });
    await e.saver.start();
    await e.saver.save(river("a"));
    e.fail("a", "Tile pack limit exceeded");
    expect([row(e), e.reports]).toEqual([[["a", "failed", 0, 0]],
      ["corridor a: the download failed: Tile pack limit exceeded"]]);
  });

  it("(T1549) a failed save keeps the engine's words for the window (DISK_FULL), and a save again clears them", async () => {
    const full = Promise.reject(new Error("DISK_FULL: no space left on the device"));
    full.catch(() => {});
    const e = engine([], { wifiOnly: false, create: full });
    await e.saver.start();
    await e.saver.save(river("a"));
    const failure = () => e.store.get().corridors.map((c) => [c.id, c.state, c.failure ?? null]);
    expect([failure(), e.reports]).toEqual([[["a", "failed", "DISK_FULL: no space left on the device"]],
      ["corridor a: the download failed: DISK_FULL: no space left on the device"]]);
    const again = engine([], { wifiOnly: false, create: new Promise<void>(() => {}) });
    again.store.put({ ...river("a"), state: "failed", failure: "DISK_FULL" });
    await again.saver.start();
    void again.saver.save(river("a", { failure: "DISK_FULL" }));
    await flush();
    expect(again.store.get().corridors.map((c) => [c.id, c.state, c.failure ?? null])).toEqual([["a", "downloading", null]]);
  });

  it("(owner 2026-12-06) a part chosen again takes the old part's place once it is kept, never before; a failed one leaves it", async () => {
    const e = engine([{ id: "old", done: true, bytes: 5, record: corridorRecord(river("old")) }], { wifiOnly: false });
    await e.saver.start();
    await e.saver.save(river("new", { item: "item-old", replaces: "old" }));
    e.tick({ id: "new", bytes: 3, progress: 0.5 });
    await flush();
    expect(e.calls).not.toContain("remove old");
    e.tick({ id: "new", done: true, bytes: 6, progress: 1 });
    await flush();
    expect([row(e), e.calls.filter((c) => c.startsWith("remove"))]).toEqual([[["new", "kept", 6, 1]], ["remove old"]]);

    const f = engine([{ id: "old", done: true, bytes: 5, record: corridorRecord(river("old")) }], { wifiOnly: false });
    await f.saver.start();
    await f.saver.save(river("new", { replaces: "old" }));
    f.fail("new", "no connection");
    await flush();
    expect(row(f).map((r) => r.slice(0, 2))).toEqual([["old", "kept"], ["new", "failed"]]);
  });

  it("(owner 2026-12-06) a new part kept while the app was closed removes the old one after a restart", async () => {
    const e = engine([{ id: "old", done: true, bytes: 5, record: corridorRecord(river("old")) },
                      { id: "new", done: true, bytes: 6, record: corridorRecord(river("new", { replaces: "old" })) }], { wifiOnly: false });
    await e.saver.start();
    await flush();
    expect([row(e).map((r) => r[0]), e.calls]).toEqual([["new"], ["remove old"]]);
  });
});

describe("(T1549) the background job (Android 14+; none on older phones and the iPhone: resume on open) keeps a download going after the app is left", () => {
  const svcEngine = (listed: Parameters<typeof engine>[0] = [], o: Parameters<typeof engine>[1] = {}) =>
    engine(listed, { wifiOnly: false, service: true, ...o });

  it("a download asks for notices once, starts the service, shows its progress and says saved", async () => {
    vi.useFakeTimers();
    try {
      const e = svcEngine();
      await e.saver.start();
      await e.saver.save(river("a"));
      await vi.advanceTimersByTimeAsync(1);
      expect(e.svc).toEqual(["ask", "start Downloading River a | 0% · 1 of 9 MB | 0"]);
      e.tick({ id: "a", bytes: 3_570_000, progress: 0.42 });
      await vi.advanceTimersByTimeAsync(50);
      expect(e.svc.at(-1)).toBe("update Downloading River a | 42% · 4 of 9 MB | 42");
      e.tick({ id: "a", done: true, bytes: 8_000_000, progress: 1 });
      await vi.advanceTimersByTimeAsync(1);
      expect(e.svc.slice(2)).toEqual(["update Downloading River a | 42% · 4 of 9 MB | 42",
                                      "finish River a is saved | You can use the satellite map with no connection."]);
    } finally { vi.useRealTimers(); }
  });

  it("a download the engine fails says it did not finish", async () => {
    const e = svcEngine();
    await e.saver.start();
    await e.saver.save(river("a"));
    e.fail("a", "no connection");
    await flush();
    expect(e.svc.at(-1)).toBe("fail The download did not finish | Open the app to try again.");
    expect(e.svc.some((x) => x.startsWith("finish"))).toBe(false);
  });

  it("a Stop ends the service with no notice", async () => {
    const e = svcEngine();
    await e.saver.start();
    await e.saver.save(river("a"));
    await e.saver.stop("a");
    await flush();
    expect(e.svc.at(-1)).toBe("stop");
    expect(e.svc.filter((x) => x.startsWith("start")).length).toBe(1);
  });

  it("two downloads are one bar, weighted by size; it ends once, when the last one does", async () => {
    const e = svcEngine();
    await e.saver.start();
    await e.saver.save(river("a", { of: 10_000_000 }));
    await e.saver.save(river("b", { of: 30_000_000 }));
    await flush();
    expect(e.svc.filter((x) => x.startsWith("start")).length).toBe(1);
    e.tick({ id: "a", done: true, bytes: 10_000_000, progress: 1 });
    await new Promise((r) => setTimeout(r, 60));
    expect(e.svc.at(-1)).toBe("update Downloading River b | 0% · 1 of 30 MB | 0");
    e.tick({ id: "b", done: true, bytes: 30_000_000, progress: 1 });
    await new Promise((r) => setTimeout(r, 60));
    expect(e.svc.filter((x) => /^(finish|fail|stop)/.test(x))).toEqual([
      "finish 2 satellite areas are saved | You can use the satellite map with no connection."]);
  });

  it("(review) one that failed, tried again and saved while another runs ends saved, never 'did not finish'", async () => {
    const e = svcEngine();
    await e.saver.start();
    await e.saver.save(river("a", { of: 10_000_000 }));
    await e.saver.save(river("b", { of: 30_000_000 }));
    e.fail("a", "no connection");
    await flush();
    await e.saver.save(river("a", { of: 10_000_000 }));
    e.tick({ id: "a", done: true, bytes: 10_000_000, progress: 1 });
    e.tick({ id: "b", done: true, bytes: 30_000_000, progress: 1 });
    await new Promise((r) => setTimeout(r, 60));
    expect(e.svc.filter((x) => /^(finish|fail|stop)/.test(x))).toEqual([
      "finish 2 satellite areas are saved | You can use the satellite map with no connection."]);
  });

  it("(review) the service is told in the order the store changed: a stop and the start after it never swap", async () => {
    const e = svcEngine([], { slowStart: true });
    await e.saver.start();
    await e.saver.save(river("a"));
    await e.saver.stop("a");
    await e.saver.save(river("b"));
    await new Promise((r) => setTimeout(r, 40));
    expect(e.svc.filter((x) => /^(start|stop)/.test(x)).map((x) => x.split(" |")[0]))
      .toEqual(["start Downloading River a", "stop", "start Downloading River b"]);
  });

  it("a download the app was closed in goes on, and starts the job again, after a restart", async () => {
    const e = svcEngine([{ id: "b", done: false, bytes: 2, record: corridorRecord(river("b")) }]);
    await e.saver.start();
    await flush();
    expect(e.svc[0]).toMatch(/^start Downloading River b \| /);
  });

  it("(T1549, 1.0.1) a download held for Wi-Fi ends the bar and leaves the waiting notice; it goes when the download goes on", async () => {
    const e = svcEngine([], { wifiOnly: true });
    e.net(true);
    await e.saver.start();
    await e.saver.save(river("a"));
    await flush();
    expect(e.svc.at(-1)).toBe("hold Waiting for Wi-Fi | Open the app on Wi-Fi and the download goes on.");
    e.net(false); await flush();
    expect(e.svc.filter((x) => x.startsWith("start")).length).toBe(2);
  });

  it("(T1549, 1.0.1) the waiting notice goes when the held area is removed", async () => {
    const e = svcEngine([], { wifiOnly: true });
    e.net(true);
    await e.saver.start();
    await e.saver.save(river("a"));
    await flush();
    await e.saver.remove("a");
    await flush();
    expect(e.svc.at(-1)).toBe("stop");
  });

  it("(W46) a service that throws is reported and never stops the download", async () => {
    const e = svcEngine([], { serviceThrows: true });
    await e.saver.start();
    await e.saver.save(river("a"));
    await flush();
    expect(row(e)).toEqual([["a", "downloading", 0, 0]]);
    expect(e.reports).toEqual(["service is down", "service is down"]);
  });
});
