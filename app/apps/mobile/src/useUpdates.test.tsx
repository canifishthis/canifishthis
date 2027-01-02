/** (T1795) The data's updates by the real hook: the service it makes, the restart that puts a release in use, and what the toast says. */
import { act, cleanup, renderHook } from "@testing-library/react";
import { AppState } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { duringExternalFlow, now, setFailureSink, UPDATE_WORDS } from "@app/core";
import { createNet } from "@app/data";
import { useDraft, type BootState } from "@app/ui";
import { APP_RESTART_MS, TAP_WAIT_MS, type UpdatesArgs } from "./useUpdates";

type Opts = Parameters<typeof import("@app/data").createUpdateService>[0];
const h = vi.hoisted(() => ({ opts: [] as unknown[], log: [] as string[], phase: "ready" as string | null, app: null as ((s: string) => void) | null,
  restarts: [] as { asked?: () => void; stuck: (e: Error) => void }[], notes: [] as string[], stuckSink: null as ((l: string) => void) | null,
  linkSink: null as ((l: string) => void) | null, state: null as { raise(r: unknown): void } | null, refreshed: [] as unknown[], fetch: null as unknown, newest: false, tell: () => {}, place: null as null | (() => void) }));
vi.mock("@app/data", async (o) => ({ ...(await o<object>()), createUpdateService: (opts: unknown) => {
  h.opts.push(opts);
  const say = (n: string) => (...a: unknown[]) => { h.log.push([n, ...a.map((x) => JSON.stringify(x))].join(" ")); };
  let snap: { release: { phase: string; newest: boolean } | null } = { release: null };
  const read = () => { if (snap.release?.phase !== (h.phase ?? undefined) || (snap.release && snap.release.newest !== h.newest)) snap = { release: h.phase ? { phase: h.phase, newest: h.newest } : null }; return snap; };
  return { subscribe: (f: () => void) => { h.tell = f; return () => {}; }, snapshot: read, seedRelease: say("seed"), start: say("start"), stop: say("stop"), applied: say("applied"), notApplied: say("notApplied") };
} }));
vi.mock("@app/data/spots", async (o) => ({ ...(await o<object>()), openUpdateStore: () => ({}), openUpdateLogStore: () => ({}) }));
vi.mock("@app/ui-native", () => ({ connectivity: { online: () => true }, platformLine: () => "test", setLinkFailedSink: (s: typeof h.linkSink) => { h.linkSink = s; return () => {}; } }));
vi.mock("./envStore", () => ({ restart: (o: (typeof h.restarts)[0]) => { h.restarts.push(o); return true; } }));
vi.mock("./notify", () => ({ setWakeUpdates: (u: unknown) => { h.log.push(u ? "wake on" : "wake off"); } }));
vi.mock("./restartStuck", () => ({ setRestartStuckSink: (s: typeof h.stuckSink) => { h.stuckSink = s; return () => {}; } }));
vi.mock("./resumeNote", () => ({ RESUME_OPENS: true, resumePlace: async () => { h.place?.(); return null; },
  resumeStore: { put: (n: string) => { h.notes.push(n); }, take: () => { h.notes.push("taken back"); return null; } } }));
vi.mock("./replaced", () => ({ reloadPage: () => {}, autoReload: () => { h.refreshed.push("code"); return null; },
  dataReload: (r: string | null, restart: () => void) => { h.refreshed.push(r); restart(); return null; }, installReplaced: (o: { state: typeof h.state; fetch: unknown }) => { h.state = o.state; h.fetch = o.fetch; return () => {}; } }));
const { bothOutboxes, useUpdates } = await import("./useUpdates");

const held = { release: "r2" } as never, stage = vi.fn(async () => {}), remeter = vi.fn(async () => {});
const ready = (o: object = {}) => ({ state: "ready", booted: { manifest: { data_release: "r2", generated_at: "2026-12-20T00:00:00Z" }, held, loader: null, latest: { data_release: "r3" }, rolledBack: null, applied: null, stage, remeter, ...o } }) as unknown as BootState;
const LOADING = { state: "loading", stage: "manifest", progress: null } as BootState;
const feed = { offer: vi.fn(), syncObservations: vi.fn(), asked: vi.fn() }, dfo = { offer: vi.fn() }, inSeason = { offer: vi.fn() };
const checkFetch = (() => 1) as never, dataFetch = (() => 2) as never;

function setup(boot: BootState = ready(), o: Partial<UpdatesArgs> = {}) {
  const updatesRef = { current: null }, place = { route: null, address: null };
  const args = { web: false, feed, salmonFeed: dfo, inSeason, reportOutbox: null, net: createNet({ online: { online: () => true, subscribe: () => () => {} } }), feedGate: undefined as never,
                 checkFetch, dataFetch, place, takeRestarted: () => null, devOffline: { on: false }, appUpdater: null, updatesRef, ...o };
  const { result, rerender, unmount } = renderHook(({ b }) => useUpdates({ ...args, boot: b }), { initialProps: { b: boot } });
  return { result, updatesRef, place, unmount, boot: (b: BootState) => rerender({ b }), opts: h.opts.at(-1) as Opts };
}
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const back = async (from = "background") => { act(() => { h.app!(from); h.app!("active"); }); await act(async () => { await new Promise((r) => setTimeout(r, TAP_WAIT_MS + 50)); }); };

beforeEach(() => { vi.spyOn(AppState, "addEventListener").mockImplementation(((_e: string, on: (s: string) => void) => { h.app = on; return { remove: () => {} }; }) as never); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.clearAllMocks(); setFailureSink(null);
  Object.assign(h, { opts: [], log: [], phase: "ready", restarts: [], notes: [], refreshed: [], place: null, newest: false }); });

describe("(T231) the service it makes", () => {
  it("starts once the release is open, seeded by the boot's own read, once; the push wake-up has it until it goes", () => {
    const t = setup(LOADING);
    expect(h.log).toEqual(["wake on"]);
    t.boot(ready()); t.boot(ready());
    expect(h.log).toEqual(["wake on", 'seed {"data_release":"r3"}', "start"]);
    expect([(t.updatesRef.current as unknown) === t.result.current.updates, h.opts.length]).toEqual([true, 1]);
    t.unmount();
    expect(h.log.slice(3).sort()).toEqual(["stop", "wake off"]);
  });
  it("(T1980) kept rules are open: the service starts at once, the boot's late answer is handed to it; the line goes only when it says they are the newest", async () => {
    let come!: (m: unknown) => void;
    h.phase = "current";
    const t = setup(ready({ latest: null, kept: { at: now() - 5 * 86_400_000, fresh: new Promise((f) => { come = f; }) } }));
    const old = t.result.current.keptRules!;
    expect([old.line.endsWith(", 5 days ago. The app looks for newer rules."), old.load, h.log]).toEqual([true, null, ["start", "wake on"]]);
    come({ data_release: "r3" }); await settle();
    expect(h.log).toEqual(["start", "wake on", 'seed {"data_release":"r3"}']);
    act(() => { h.phase = "ready"; h.tell(); });
    expect(t.result.current.keptRules!.load).toBe("Apply now");
    act(() => { h.phase = "current"; h.tell(); });                              // the download failed
    expect(t.result.current.keptRules).toEqual(old);
    act(() => { h.newest = true; h.tell(); });
    expect(t.result.current.keptRules).toBe(null);
  });
  it("(T1980) the boot's own ask failed: the service has started, and asks itself", async () => {
    setup(ready({ latest: null, kept: { at: 1, fresh: Promise.reject(new Error("no")) } }));
    await settle();
    expect(h.log).toEqual(["start", "wake on"]);
  });
  it("(T1980) a set gone from the server: what is kept of it is forgotten before the restart", async () => {
    const forgetKept = vi.fn(async () => { expect(h.restarts).toHaveLength(0); });
    setup(ready({ forgetKept }));
    h.state!.raise({ kind: "data", release: "r2" });
    await settle(); await settle();
    expect([forgetKept.mock.calls.length, h.restarts.length]).toEqual([1, 1]);
  });
  it("each feed's news goes to its own reader; checks go by the fetch with a time limit", async () => {
    const { opts } = setup();
    expect([opts.fetch, h.fetch]).toEqual([checkFetch, dataFetch]);
    for (const f of opts.feeds) await f.apply!('{"a":1}', new Uint8Array());
    expect([feed.offer.mock.calls, feed.syncObservations.mock.calls.length, dfo.offer.mock.calls, inSeason.offer.mock.calls]).toEqual([[[{ a: 1 }]], 1, [['{"a":1}']], [['{"a":1}']]]);
    for (const f of opts.feeds) f.asked?.(false);
    expect(feed.asked.mock.calls).toEqual([[false]]);   // (T1950) no answer: the gauges' readings say so
  });
  it("\"simulate offline\" is the service's network down; it looks again on a return to the app", () => {
    const devOffline = { on: false }, { opts } = setup(ready(), { devOffline }), looked = vi.fn();
    const was = opts.network!.online();
    devOffline.on = true;
    expect([was, opts.network!.online()]).toEqual([true, false]);
    opts.lifecycle!.subscribe(looked);
    act(() => { h.app!("background"); h.app!("active"); h.app!("active"); });
    expect(looked).toHaveBeenCalledTimes(1);
  });
  it("a release is staged by the open one, with its rule for mobile data; none open is said", async () => {
    const t = setup(LOADING), on = vi.fn(), m = { data_release: "r3" } as never, rule = {} as never;
    await expect(t.opts.release!.stage!(m, on, rule)).rejects.toThrow(UPDATE_WORDS.sheet.notOpen);
    expect([t.opts.release!.held(), t.opts.release!.system!()]).toEqual([null, false]);
    t.boot(ready());
    await t.opts.release!.stage!(m, on, rule);
    expect(stage).toHaveBeenCalledWith(m, expect.any(Function), rule);
    await t.opts.release!.remeter!(true);
    expect([remeter.mock.calls, t.opts.release!.held(), t.opts.release!.system!()]).toEqual([[[true]], held, true]);
  });
});

describe("(T1330) a downloaded release is put in use by the one restart", () => {
  it("asked: only with one ready; the note is kept once the restart is really asked", async () => {
    const t = setup();
    h.phase = "downloading";
    act(() => t.result.current.restartForUpdate()); await settle();
    expect(h.restarts).toEqual([]);
    h.phase = "ready";
    act(() => t.result.current.restartForUpdate()); await settle();
    expect([h.restarts.length, h.notes]).toEqual([1, []]);
    h.restarts[0]!.asked!();
    expect(h.notes.map((n) => JSON.parse(n).before)).toEqual([held]);
  });
  it("one that does not happen: its note is taken back, and the toast says to close and reopen", async () => {
    const t = setup();
    act(() => t.result.current.restartForUpdate()); await settle();
    act(() => h.restarts[0]!.stuck(new Error("no")));
    expect([h.notes, t.result.current.toast]).toEqual([["taken back"], UPDATE_WORDS.restartStuck]);
    act(() => t.result.current.clearToast());
    expect(t.result.current.toast).toBeNull();
  });
  it("on a return from the background; not from \"inactive\", the phone's own screens, or while something is being written", async () => {
    setup();
    await back("inactive");
    let end!: () => void;
    void duringExternalFlow(() => new Promise<void>((r) => { end = r; }));
    await back();
    end(); await settle();
    await back();   // and for a moment after one has ended
    const later = Date.now() + 600_000;
    vi.spyOn(Date, "now").mockImplementation(() => later);
    const draft = renderHook(() => useDraft(true));
    await back();
    expect(h.restarts).toEqual([]);
    draft.unmount();
    await back();
    expect(h.restarts.length).toBe(1);
  });
  it("(T2090) and once: leaving again within the wait for a late link starts no restart behind the reader's back", async () => {
    const later = Date.now() + 900_000;
    vi.spyOn(Date, "now").mockImplementation(() => later);
    setup();
    act(() => { h.app!("background"); h.app!("active"); h.app!("background"); });
    await act(async () => { await new Promise((r) => setTimeout(r, TAP_WAIT_MS + 50)); });
    expect(h.restarts).toEqual([]);
    await back();
    expect(h.restarts.length).toBe(1);
  });
  it("(T1926) nor while a problem report is in memory only; once the device has stored it, it does", async () => {
    let unsaved = true;
    const later = Date.now() + 1_200_000;                 // long after the test above came back from one of the phone's screens
    vi.spyOn(Date, "now").mockImplementation(() => later);
    setup(ready(), { reportOutbox: { pending: () => 1, flush: async () => 0, unsaved: () => unsaved } });
    await back();
    const first = h.restarts.length;
    unsaved = false;
    await back();
    expect([first, h.restarts.length]).toEqual([0, 1]);
  });
});

describe("(T2046) a newer app from Google Play restarts the app too", () => {
  const play = (finish: () => Promise<void>) => ({ channel: "play", installed: "1.0.0", check: async () => ({ available: false, version: null }), start: async () => "downloading", finish }) as never;
  it("the place is kept before the install is asked, and taken back only when the app still stands a minute later", async () => {
    let atInstall: string[] = [];
    const t = setup(ready(), { appUpdater: play(async () => { atInstall = [...h.notes]; }) });
    vi.useFakeTimers();
    try {
      await t.result.current.appUpdater!.finish!();
      vi.advanceTimersByTime(APP_RESTART_MS - 1);
      expect([atInstall.map((n) => JSON.parse(n).before), h.notes]).toEqual([[held], atInstall]);
      vi.advanceTimersByTime(1);
      expect(h.notes.slice(1)).toEqual(["taken back"]);
    } finally { vi.useRealTimers(); }
  });
  it("Play refuses the install: the note is taken back at once, and the refusal goes on to its own words", async () => {
    const t = setup(ready(), { appUpdater: play(() => Promise.reject(new Error("no"))) });
    await expect(t.result.current.appUpdater!.finish!()).rejects.toThrow("no");
    expect(h.notes.slice(1)).toEqual(["taken back"]);
  });
  it("a way with no install of its own (the App Store page) is given on as it is", () => {
    const port = { channel: "app-store", installed: "1.0.0" } as never;
    expect(setup(ready(), { appUpdater: port }).result.current.appUpdater).toBe(port);
  });
  it("the popup's Update began a download: said on the toast", () => {
    const t = setup();
    act(() => t.result.current.appUpdateStarted());
    expect(t.result.current.toast).toBe("Downloading the update. The app restarts when it is ready.");
  });
});

describe("the launch that applied a set, said once", () => {
  it("(T2045) the toast's day is the rules', not the street map's", () => {
    const sources = { synopsis: { date: "2026-12-02" }, dfo: { date: "2026-12-14" }, osm: { date: "2026-12-20" } };
    const said = (m: object) => { const t = setup(ready({ applied: { from: "r1" }, manifest: { data_release: "r2", sources, ...m } })), w = t.result.current.toast; t.unmount(); return w; };
    expect([said({ published: "2026-12-21" }), said({})]).toEqual(["Updated to Dec 21, 2026", "Updated to Dec 14, 2026"]);
  });
  it("a phone's own word: told to the service with the restart's time, and on the toast", () => {
    let kept: { before: never; at: number } | null = { before: { release: "r1" } as never, at: Date.now() - 5000 };
    const b = ready({ applied: { from: "r1" } });
    const t = setup(b, { takeRestarted: () => { const r = kept; kept = null; return r; } });
    t.boot(ready({ applied: { from: "r1" } }));
    const said = h.log.filter((l) => l.startsWith("applied"));
    expect([said.length, kept, t.result.current.toast]).toEqual([1, null, "Data updated"]);
    expect(said[0]).toMatch(/^applied "r2" \{"from":"r1","ms":\d{4}\}$/);
  });
  it("a set that was refused: named to the service, and no \"Updated to\"", () => {
    const t = setup(ready({ rolledBack: { refused: "r3", reason: "broken" } }));
    expect([h.log.filter((l) => /pplied/.test(l)), t.result.current.toast]).toEqual([['notApplied "r3" "broken"'], null]);
  });
  it("an ordinary start says nothing", () => { expect(setup().result.current.toast).toBeNull(); });
});

describe("what else the toast says, and a page the server has moved on from", () => {
  it("a restart stuck outside React, and a link the phone would not open", () => {
    const t = setup();
    act(() => h.stuckSink!("stuck")); expect(t.result.current.toast).toBe("stuck");
    act(() => h.linkSink!("no link")); expect(t.result.current.toast).toBe("no link");
  });
  it("(T1016) the release in use is gone from the server: the one restart, once; another release's 404 is not this page's", async () => {
    setup();
    act(() => h.state!.raise({ kind: "data", release: "r1" }));
    act(() => h.state!.raise({ kind: "data", release: "r2" }));
    act(() => h.state!.raise({ kind: "data", release: "r2" }));
    await settle(); await settle();
    expect([h.refreshed, h.restarts.length]).toEqual([["r2"], 1]);
  });
});

describe("bothOutboxes (T2171)", () => {
  it("flushes both, the second whether or not the first could, and counts what waits in both", async () => {
    const box = (n: number, flush: () => Promise<number>) => ({ pending: () => n, flush: vi.fn(flush) });
    const a = box(2, async () => { throw new Error("no"); }), b = box(3, async () => 3), both = bothOutboxes(a, b)!;
    await both.flush();
    expect([both.pending(), a.flush.mock.calls.length, b.flush.mock.calls.length]).toEqual([5, 1, 1]);
    expect([bothOutboxes(null, b), bothOutboxes(a, null), bothOutboxes(null, null)]).toEqual([b, a, null]);
  });
});
