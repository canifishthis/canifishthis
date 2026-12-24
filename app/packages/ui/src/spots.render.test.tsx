/** P01: useSpots awaits every write and hands a failure back, said whole; the list never empties on a bad file. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { leadUpDays, setFailureSink } from "@app/core";
import type { WaterSource } from "@app/data";
import { needsRefresh, openSpotsWith, refreshSpot, spotOf, type Spot, type SpotsFs } from "@app/data/spots";
import { spotSaveFailed, usePressedRefresh, useRefreshOnReconnect, useSpots, type OnlineLike, type SpotsStoreLike } from "./spots";

afterEach(cleanup);
const settle = () => act(async () => { for (let i = 0; i < 4; i++) await Promise.resolve(); });

function Probe({ store, out }: { store: SpotsStoreLike; out: { api?: ReturnType<typeof useSpots> } }) {
  out.api = useSpots(store);
  const s = out.api.spots;
  return <p>{s.state}:{s.state === "ready" ? s.value.length : ""}|{out.api.error ?? ""}</p>;
}

const store = (over: Partial<SpotsStoreLike> = {}): SpotsStoreLike => {
  let all: Spot[] = [];
  return { list: async () => all, put: async (s) => { all = [s, ...all]; }, remove: async () => {},
           patch: async () => {}, ...over };
};

describe("useSpots (P01)", () => {
  it("a rejected save rejects its caller and says why, whole", async () => {
    const out: { api?: ReturnType<typeof useSpots> } = {};
    const { container } = render(<Probe store={store({ put: async () => { throw new Error("disk full"); } })} out={out} />);
    await settle();
    let thrown: unknown = null;
    await act(async () => { await out.api!.save({ id: "a" } as Spot).catch((e) => { thrown = e; }); });
    await settle();
    expect((thrown as Error).message).toBe("disk full");
    expect(container.textContent).toBe("ready:0|This spot was not saved (disk full). It is still on screen; try again.");
  });

  it("a saved spot is in the list after the save resolves", async () => {
    const out: { api?: ReturnType<typeof useSpots> } = {};
    const { container } = render(<Probe store={store()} out={out} />);
    await settle();
    await act(async () => { await out.api!.save({ id: "a" } as Spot); });
    await settle();
    expect(container.textContent).toBe("ready:1|");
  });

  it("the refresh fills a spot's week-before days not out yet, writes them, and the list reads them back (owner bug)",
     async () => {
    // a real store over memory "files", the real refreshSpot, mocked sources: the week was saved with its last two
    // gauge days not published yet; the feed now has them
    const files = new Map<string, string>();
    const fs: SpotsFs = { exists: (n) => files.has(n), read: (n) => files.get(n)!, write: (n, t) => { files.set(n, t); },
                          rename: (a, b) => { files.set(b, files.get(a)!); files.delete(a); },
                          remove: (n) => { files.delete(n); } };
    const visit = new Date(2026, 7, 30, 9).getTime();
    const days = leadUpDays(visit);
    const saved = spotOf({
      id: "s1", visitId: "s1", createdAt: visit, updatedAt: visit, visitedAt: visit, lat: 49.1, lon: -121.96, item: null,
      waterName: null, title: "", about: "", folder: null, rating: null, clarity: null, notes: "", photos: [], trace: null,
      panel: null,
      // a reading taken on the visit day (T170): what is outstanding here is the week alone
      reading: { station: "08MH001", discharge: 40, level: null, percentile: 0.5, at: new Date(visit).toISOString() },
      weather: { tempC: 14, windKph: 8, windDir: 210, rain3h: 0, pressureHpa: 1014, code: 3, window: null, at: "x" },
      leadUp: {
        weather: days.map((date) => ({ date, maxC: 20, minC: 9, precipMm: 0, windMaxKph: 10, code: 1 })),
        station: "08MH001",
        gauge: days.map((date, i) => ({ date, discharge: i < 5 ? 40 : null, level: null,
                                        dischargePlace: i < 5 ? 0.5 : null, levelPlace: null })),
      },
    });
    files.set("s.json", JSON.stringify([saved]));
    const values = Array.from({ length: 300 }, () => null as number | null);
    for (const d of days) values[Math.round((Date.parse(d) - Date.parse("2026-01-01")) / 86_400_000)] = 33;
    const source = {
      gaugeParameters: async () => ["discharge"],
      gaugeSeries: async () => ({ fetchedAt: visit, value: { step: "1d", from: "2026-01-01", parameter: "discharge",
        at: [], values, band: values.map(() => [10, 20, 40, 60, 100]), now: null, forecast: null, forecasts: [],
        priorYears: [] } }),
    } as unknown as WaterSource;
    const weather = { at: async () => null, days: async () => { throw new Error("the weather was whole"); } };
    const out: { api?: ReturnType<typeof useSpots> } = {};
    render(<Probe store={openSpotsWith(fs, "s.json")} out={out} />);
    await settle();
    expect(needsRefresh(saved)).toBe(true);
    await act(async () => { await out.api!.refresh((s) => refreshSpot(s, weather, source)); });
    await settle();
    const back = JSON.parse(files.get("s.json")!)[0] as Spot;
    expect(back.visits[0]!.leadUp!.gauge!.map((d) => d.discharge)).toEqual([40, 40, 40, 40, 40, 33, 33]);
    expect(back.visits[0]!.leadUp!.backfilled).toBe(true);
    const listed = out.api!.spots;
    expect(listed.state === "ready" && needsRefresh(listed.value[0]!)).toBe(false);
  });

  it("(T1317) a patch the store refuses is reported, and the refresh goes on with the next spot", async () => {
    const reported: unknown[] = [];
    const stop = setFailureSink((e) => { reported.push(e); });
    const all = [{ id: "a", updatedAt: 1 }, { id: "b", updatedAt: 1 }] as Spot[];
    const patched: string[] = [];
    const out: { api?: ReturnType<typeof useSpots> } = {};
    render(<Probe store={store({ list: async () => all, patch: async (id) => {
      if (id === "a") throw new Error("a spot must hold its visits as a list (it may be empty), each with an id, a day and its photos");
      patched.push(id);
    } })} out={out} />);
    await settle();
    await act(async () => { await out.api!.refresh(async (s) => ({ ...s, updatedAt: 2 })); });
    expect(patched).toEqual(["b"]);
    expect(reported.map((e) => (e as Error).message)).toEqual(["a spot must hold its visits as a list (it may be empty), each with an id, a day and its photos"]);
    stop();
  });

  it("a corrupt store is an error the reader sees, never an empty list", async () => {
    const corrupt = Object.assign(new Error("The saved spots could not be read. The file was kept as s.corrupt-1 and nothing was overwritten."), { name: "SpotsCorrupt" });
    const { container } = render(<Probe store={store({ list: async () => { throw corrupt; } })} out={{}} />);
    await settle();
    expect(container.textContent).toBe("failed:|" + corrupt.message);
    expect(spotSaveFailed(corrupt)).toBe(corrupt.message);
  });
});

describe("(T1732) what could not be done is said as what it was", () => {
  it("a delete, a removed visit and a move have their own sentences; a damaged file keeps the store's", () => {
    const full = new Error("disk full"), corrupt = Object.assign(new Error("The saved spots could not be read."), { name: "SpotsCorrupt" });
    expect([spotSaveFailed(full, "deleted"), spotSaveFailed(full, "visitDeleted"), spotSaveFailed(full, "moved"), spotSaveFailed(full), spotSaveFailed(corrupt, "deleted")])
      .toEqual(["This spot was not deleted. Try again.", "This visit was not deleted. Try again.", "This spot was not moved. Try again.",
                "This spot was not saved (disk full). It is still on screen; try again.", "The saved spots could not be read."]);
  });

  // MUTATION: answer nothing when no spot was filled in -> the pressed Refresh is silent again
  it("a pressed Refresh that got nothing says why; one that filled a spot in does not, and the next press clears it", async () => {
    let online = false, got = 0, now: ReturnType<typeof usePressedRefresh> | null = null;
    function P() { now = usePressedRefresh(async () => got, () => online); return null; }
    render(<P />);
    const press = async () => { await act(async () => { await now!.refresh(); }); return now!.none; };
    const said = [await press()];
    online = true; said.push(await press());
    got = 1; said.push(await press());
    expect(said).toEqual(["offline", "failed", null]);
    // (T1813) the app's own refresh, which nobody pressed, says nothing, and keeps a press's answer until something comes
    const fill = async () => { await act(async () => { await now!.fill(); }); return now!.none; };
    got = 0; const quiet = [await fill()];
    await press(); quiet.push(await fill());
    got = 1; quiet.push(await fill());
    expect(quiet).toEqual([null, "failed", null]);
  });
});

describe("useRefreshOnReconnect (T255)", () => {
  function net(start: boolean) {
    let online = start;
    const subs = new Set<(o: boolean) => void>();
    const c: OnlineLike = { online: () => online, subscribe: (f) => { subs.add(f); return () => { subs.delete(f); }; } };
    return { c, set(o: boolean) { online = o; subs.forEach((f) => f(o)); } };
  }
  function R({ c, pending, refresh }: { c: OnlineLike; pending: boolean; refresh: () => Promise<void> }) {
    useRefreshOnReconnect(c, pending, refresh, [100, 1000]);
    return null;
  }
  const tick = (ms: number) => act(async () => { vi.advanceTimersByTime(ms); for (let i = 0; i < 4; i++) await Promise.resolve(); });
  afterEach(() => vi.useRealTimers());

  it("offline with a spot waiting: nothing; back online: a try after the line settles, a retry while it still waits", async () => {
    vi.useFakeTimers();
    const n = net(false);
    let calls = 0;
    const refresh = async () => { calls++; };
    render(<R c={n.c} pending refresh={refresh} />);
    await tick(5000);
    expect(calls).toBe(0);
    await act(async () => { n.set(true); });
    expect(calls).toBe(0);                                       // not at the instant the phone says "connected"
    await tick(100);
    expect(calls).toBe(1);
    await tick(1000);
    expect(calls).toBe(2);                                       // still waiting: tried again
    await tick(60_000);
    expect(calls).toBe(2);                                       // the tries are spent until the next reconnect
    await act(async () => { n.set(true); });                     // still online: no new round
    await tick(2000);
    expect(calls).toBe(2);
    await act(async () => { n.set(false); });
    await act(async () => { n.set(true); });
    await tick(100);
    expect(calls).toBe(3);
  });

  it("filled in: no retry; offline again: the pending try is dropped", async () => {
    vi.useFakeTimers();
    const n = net(false);
    let calls = 0;
    const refresh = async () => { calls++; };
    const { rerender } = render(<R c={n.c} pending refresh={refresh} />);
    await act(async () => { n.set(true); });
    await tick(100);
    expect(calls).toBe(1);
    rerender(<R c={n.c} pending={false} refresh={refresh} />);  // the refresh filled it
    await tick(5000);
    expect(calls).toBe(1);
    rerender(<R c={n.c} pending refresh={refresh} />);           // another spot made, while online: at once
    await tick(0);
    expect(calls).toBe(2);
    await act(async () => { n.set(false); });
    await act(async () => { n.set(true); });
    await act(async () => { n.set(false); });                   // dropped before its try
    await tick(5000);
    expect(calls).toBe(2);
  });

  it("nothing waits: a reconnect asks nothing", async () => {
    vi.useFakeTimers();
    const n = net(true);
    let calls = 0;
    render(<R c={n.c} pending={false} refresh={async () => { calls++; }} />);
    await act(async () => { n.set(false); });
    await act(async () => { n.set(true); });
    await tick(5000);
    expect(calls).toBe(0);
  });

  // MUTATION: the effect on `c` itself -> a try at every render, 200 of them here
  it("(T1813) a visit that waits for its gauge: one try, then one every 10 minutes, though every render hands in a new object", async () => {
    vi.useFakeTimers();
    const n = net(true);
    let calls = 0, subs = 0;
    const fresh = (): OnlineLike => ({ online: () => n.c.online(), subscribe: (f) => { subs++; return n.c.subscribe(f); } });
    const refresh = async () => { calls++; };
    const { rerender } = render(<R c={fresh()} pending refresh={refresh} />);
    for (let i = 0; i < 200; i++) { rerender(<R c={fresh()} pending refresh={refresh} />); await tick(0); }
    expect([calls, subs]).toEqual([1, 1]);
    await tick(10 * 60_000);
    expect(calls).toBe(2);
    await act(async () => { n.set(false); });
    await tick(10 * 60_000);
    expect(calls).toBe(2);                                       // offline: nothing is asked
    rerender(<R c={fresh()} pending={false} refresh={refresh} />);
    await act(async () => { n.set(true); });
    await tick(60 * 60_000);
    expect(calls).toBe(2);                                       // the reading came: the clock is off
  });

  it("one at a time: a try while a refresh runs does not start another", async () => {
    vi.useFakeTimers();
    const n = net(false);
    let calls = 0;
    let finish: () => void = () => {};
    const refresh = () => { calls++; return new Promise<void>((ok) => { finish = ok; }); };
    render(<R c={n.c} pending refresh={refresh} />);
    await act(async () => { n.set(true); });
    await tick(100);
    expect(calls).toBe(1);
    await tick(1000);                                            // the retry lands while the first still runs
    expect(calls).toBe(1);
    await act(async () => { finish(); });
    await act(async () => { n.set(false); });
    await act(async () => { n.set(true); });
    await tick(100);
    expect(calls).toBe(2);
  });
});
