// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LOST_AFTER_MS, MY_LOCATION, setFailureSink } from "@app/core";
import type { Locate } from "./mapRail";
import { appBecameActive } from "./today";
import { ANSWER_MS, OLD_PLACE_MS, OPEN_ZOOM, useMyLocation, useOpenAtMe, type Fix } from "./myLocation";

const fix = { lat: 49.1, lon: -122.3, accuracy: 30 };
const make = (here: Locate["here"]): Locate => ({ permission: async () => "prompt", here });

describe("(T303) my location", () => {
  it("has nothing without a locate, and asks nothing until pressed", () => {
    expect(renderHook(() => useMyLocation(null)).result.current).toBeNull();
    const here = vi.fn(async () => fix);
    const { result } = renderHook(() => useMyLocation(make(here)));
    expect(here).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ on: false, following: false, fix: null, notice: null });
  });

  it("steps off → on (centred) → following → on", async () => {
    const stop = vi.fn();
    const loc: Locate = { ...make(async () => fix), watch: vi.fn(() => stop) };
    const { result } = renderHook(() => useMyLocation(loc));
    await act(async () => { result.current!.press(); });
    expect(result.current).toMatchObject({ on: true, following: false, fix, centre: 1 });
    act(() => result.current!.press());
    expect(result.current).toMatchObject({ on: true, following: true, centre: 2 });
    expect(loc.watch).toHaveBeenCalledTimes(1);
    act(() => result.current!.press());
    expect(result.current).toMatchObject({ on: true, following: false });
    expect(stop).not.toHaveBeenCalled(); // (T308) the dot keeps moving; only unmount stops the watch
  });

  it("(T1093) the phone's Location switched off: a press says the existing line; a later press clears it", async () => {
    const off = Object.assign(new Error("Location request failed due to unsatisfied device settings"), { code: "ERR_LOCATION_SETTINGS_UNSATISFIED" });
    const here = vi.fn<Locate["here"]>().mockRejectedValueOnce(off).mockResolvedValueOnce(fix);
    const { result } = renderHook(() => useMyLocation(make(here)));
    await act(async () => { result.current!.press(); });
    expect(result.current!.notice).toBe(MY_LOCATION.noFix);
    await act(async () => { result.current!.press(); });
    expect(result.current).toMatchObject({ on: true, notice: null });
  });

  it("(T1093) the watch: Location switched off is said in the same line; any other failure is reported once, not dropped", async () => {
    let fail: (e: unknown) => void = () => {};
    const loc: Locate = { ...make(async () => fix), watch: vi.fn((_on, failed) => { fail = failed; return () => {}; }) };
    const { result } = renderHook(() => useMyLocation(loc));
    await act(async () => { result.current!.press(); });
    act(() => fail(new Error("Location is currently unavailable.")));
    expect(result.current!.notice).toBe(MY_LOCATION.noFix);
    const seen: unknown[] = [];
    const un = setFailureSink((e) => { seen.push(e); });
    const odd = new Error("the watch broke in its own way");
    act(() => { fail(odd); fail(odd); });
    un();
    expect(seen).toEqual([odd]);
  });

  it("(T1093) a press asks the system's prompt (ask: true); the open's own centring does not", async () => {
    const here = vi.fn<Locate["here"]>(async () => fix);
    const loc: Locate = { permission: async () => "granted", here, watch: vi.fn(() => () => {}) };
    const { result } = renderHook(() => useMyLocation(loc));
    await act(async () => { void result.current!.open(); });
    act(() => result.current!.press());   // on, not following: this press follows, no read
    const r2 = renderHook(() => useMyLocation(loc));
    await act(async () => { r2.result.current!.press(); });
    expect(here.mock.calls.map((c) => c[0]?.ask)).toEqual([false, true]);
  });

  it("(T308) the dot moves with every fix without following; unmount stops the watch", async () => {
    const stop = vi.fn();
    let push: (f: typeof fix) => void = () => {};
    const loc: Locate = { ...make(async () => fix), watch: vi.fn((on) => { push = on; return stop; }) };
    const { result, unmount } = renderHook(() => useMyLocation(loc));
    await act(async () => { result.current!.press(); });
    expect(loc.watch).toHaveBeenCalledTimes(1);
    const next = { ...fix, lat: fix.lat + 0.001 };
    act(() => push(next));
    expect(result.current).toMatchObject({ following: false, fix: next, centre: 1 });
    unmount();
    expect(stop).toHaveBeenCalled();
  });

  it("a hand drag stops following; the dot stays", async () => {
    const { result } = renderHook(() => useMyLocation(make(async () => fix)));
    await act(async () => { result.current!.press(); });
    act(() => result.current!.press());
    act(() => result.current!.release());
    expect(result.current).toMatchObject({ on: true, following: false });
  });

  it("a refusal says how to turn it on, stays off, and a second tap retries", async () => {
    const here = vi.fn().mockRejectedValueOnce(new Error("location permission refused")).mockResolvedValueOnce(fix);
    const { result } = renderHook(() => useMyLocation(make(here)));
    await act(async () => { result.current!.press(); });
    expect(result.current).toMatchObject({ on: false, notice: MY_LOCATION.denied });
    await act(async () => { result.current!.press(); });
    expect(result.current).toMatchObject({ on: true, notice: null });
  });

  it("no fix (timeout) is said differently from a refusal", async () => {
    const { result } = renderHook(() => useMyLocation(make(async () => { throw { code: 3 }; })));
    await act(async () => { result.current!.press(); });
    expect(result.current!.notice).toBe(MY_LOCATION.noFix);
  });

  describe("(T864) far from B.C.", () => {
    const TORONTO = { lat: 43.65, lon: -79.38, accuracy: 20 };
    const NULL_ISLAND = { lat: 0, lon: 0, accuracy: 20 };
    const DATE_LINE = { lat: 52, lon: 179.95 };
    const BELLINGHAM = { lat: 48.75, lon: -122.48, accuracy: 20 };

    it("a far press (Toronto, null island, over the date line): no dot, no centring, the far line once per press", async () => {
      const fixes = [TORONTO, NULL_ISLAND, DATE_LINE];
      const loc: Locate = { ...make(async () => fixes.shift()!), watch: vi.fn(() => () => {}) };
      const { result } = renderHook(() => useMyLocation(loc));
      const seen: unknown[] = [];
      for (let i = 0; i < 3; i++) {
        await act(async () => { result.current!.press(); });
        const { on, following, fix: f, centre, notice } = result.current!;
        seen.push({ on, following, fix: f, centre, notice });
        act(() => result.current!.dismiss());
      }
      const far = { on: false, following: false, fix: null, centre: 0, notice: MY_LOCATION.far };
      // dismissed after each: the line is the press's, not a standing banner
      expect([seen, result.current!.notice]).toEqual([[far, far, far], null]);
      expect(loc.watch).not.toHaveBeenCalled();
    });

    it("a border town (Bellingham) works as before", async () => {
      const { result } = renderHook(() => useMyLocation(make(async () => BELLINGHAM)));
      await act(async () => { result.current!.press(); });
      expect(result.current).toMatchObject({ on: true, fix: BELLINGHAM, centre: 1, notice: null });
    });

    it("while the dot is on, a far reading from the watch (a GPS glitch to 0,0) is dropped; the dot stays", async () => {
      let push: (f: typeof fix) => void = () => {};
      const loc: Locate = { ...make(async () => fix), watch: vi.fn((on) => { push = on; return () => {}; }) };
      const { result } = renderHook(() => useMyLocation(loc));
      await act(async () => { result.current!.press(); });
      act(() => push(NULL_ISLAND));
      act(() => push(TORONTO));
      expect(result.current).toMatchObject({ on: true, fix, centre: 1, notice: null });
    });

    it("the open's own centring from far away: the map stays, the line is said once", async () => {
      const here = vi.fn(async () => TORONTO);
      const loc: Locate = { permission: async () => "granted", here };
      const { result, rerender } = renderHook(({ ready }) => {
        const me = useMyLocation(loc);
        useOpenAtMe(me, loc, null, true, ready);
        return me;
      }, { initialProps: { ready: true } });
      await act(async () => { await Promise.resolve(); });
      await act(async () => { await Promise.resolve(); });
      rerender({ ready: true });
      expect([here.mock.calls.length, result.current!.on, result.current!.centre, result.current!.notice])
        .toEqual([1, false, 0, MY_LOCATION.far]);
    });
  });

  describe("(T982) the offer after a dismissed or refused ask", () => {
    const flush = async () => { await act(async () => { await Promise.resolve(); }); await act(async () => { await Promise.resolve(); }); };
    const run = (permission: () => Promise<"granted" | "prompt" | "denied">, here: Locate["here"], asked: string | null) => {
      const store = { read: () => asked, write: vi.fn() };
      const loc: Locate = { permission, here };
      return renderHook(() => { const me = useMyLocation(loc); useOpenAtMe(me, loc, store, true, true); return me; });
    };

    it("refused for good: the map offers it at once, with nothing asked", async () => {
      const here = vi.fn(async () => fix);
      const { result } = run(async () => "denied", here, null);
      await flush();
      expect([here.mock.calls.length, result.current!.offered]).toEqual([0, true]);
    });

    it("the first ask dismissed: offered after it; a tap asks again and the dot takes over", async () => {
      let allow = false;
      const here = vi.fn(async () => { if (!allow) throw new Error("permission denied"); return fix; });
      const { result } = run(async () => "prompt", here, null);
      await flush();
      expect([here.mock.calls.length, result.current!.offered]).toEqual([1, true]);
      allow = true;
      await act(async () => { result.current!.press(); });
      expect([here.mock.calls.length, result.current!.offered, result.current!.on]).toEqual([2, false, true]);
    });

    it("asked on an earlier open and still not granted: offered, not asked again by itself", async () => {
      const here = vi.fn(async () => fix);
      const { result } = run(async () => "prompt", here, "asked");
      await flush();
      expect([here.mock.calls.length, result.current!.offered]).toEqual([0, true]);
    });

    it("granted and found: no offer", async () => {
      const { result } = run(async () => "granted", async () => fix, null);
      await flush();
      expect([result.current!.on, result.current!.offered]).toEqual([true, false]);
    });
  });
});

describe("(T1957) a phone that is not sure where it is", () => {
  const ROUGH = { lat: 49.15, lon: -121.95, accuracy: 3000 }, GOOD = { lat: 49.12, lon: -121.93, accuracy: 12 };
  const LINE = "Your phone placed you only to about 3 km.";
  /** the hook with a watch the test speaks for, and a map that goes where it is sent (`map.at` moves it by hand) */
  const phone = (first: typeof ROUGH) => {
    let say: (f: typeof ROUGH) => void = () => {};
    const map = { at: { lat: 49.15, lon: -121.85, zoom: 10 } };
    const loc: Locate = { ...make(async () => first), watch: (on) => { say = on; return () => {}; } };
    const { result } = renderHook(() => {
      const me = useMyLocation(loc, () => map.at);
      if (me?.fix && me.centre !== me.centred.current) {
        me.centred.current = me.centre;
        map.at = { lat: me.fix.lat, lon: me.fix.lon, zoom: me.zoom ?? Math.max(map.at.zoom, 15) };
      }
      return me;
    });
    return { me: () => result.current!, map, hear: (f: typeof ROUGH) => act(() => say(f)), run: (f: () => void) => act(async () => f()) };
  };

  it("a press and the open go out until the whole circle shows, and say how far", async () => {
    const a = phone(ROUGH);
    await a.run(() => a.me().press());
    expect([a.me().notice, a.map.at.zoom.toFixed(2)]).toEqual([LINE, "11.26"]);
    const b = phone({ ...ROUGH, accuracy: 400 });
    await b.run(() => { void b.me().open(); });
    expect([b.me().notice, b.map.at.zoom]).toEqual(["Your phone placed you only to about 400 m.", OPEN_ZOOM]);   // the open's town zoom shows it already
  });

  it("a second press (follow) keeps the circle in view", async () => {
    const p = phone(ROUGH);
    await p.run(() => p.me().press());
    await p.run(() => p.me().press());
    expect([p.me().following, p.map.at.zoom.toFixed(2), p.me().notice]).toEqual([true, "11.26", LINE]);
  });

  it("a much better place: the map goes to it, at the zoom first asked for, and the line goes", async () => {
    const p = phone(ROUGH);
    await p.run(() => p.me().press());
    p.hear({ ...GOOD, accuracy: 2500 });                       // not much better: the dot alone
    expect([p.me().centre, p.me().notice]).toEqual([1, LINE]);
    p.hear({ ...GOOD, accuracy: 400 });                        // better, still rough
    expect([p.me().centre, p.me().notice]).toEqual([2, "Your phone placed you only to about 400 m."]);
    p.hear(GOOD);
    expect([p.me().centre, p.me().notice, p.map.at]).toEqual([3, null, { lat: GOOD.lat, lon: GOOD.lon, zoom: 15 }]);
    p.hear({ ...GOOD, lat: 49.13, accuracy: 4 });              // placed for good: from here only the dot moves
    expect([p.me().centre, p.me().fix!.lat]).toEqual([3, 49.13]);
  });

  it("the map was moved meanwhile: it stays there; the dot moves and the line goes", async () => {
    for (const moved of [{ lat: 49.2 }, { lon: -121.9 }, { zoom: 12 }]) {
      const p = phone(ROUGH);
      await p.run(() => p.me().press());
      p.map.at = { ...p.map.at, ...moved };
      const at = p.map.at;
      p.hear(GOOD);
      expect([p.me().centre, p.map.at, p.me().fix, p.me().notice]).toEqual([1, at, GOOD, null]);
    }
  });

  it("a better place while the map is still on its way to the rough one: the map goes on to it; a finger on the map stops that", async () => {
    for (const hand of [false, true]) {
      const p = phone(ROUGH), before = p.map.at;
      await p.run(() => p.me().press());
      p.map.at = before;                                       // the glide is not over: the map has told no new place yet
      if (hand) act(() => p.me().release());
      p.hear(GOOD);
      expect([p.me().centre, p.me().notice]).toEqual([hand ? 1 : 2, null]);
    }
  });

  it("a good first place: as before, no line, and the watch never moves the map", async () => {
    const p = phone({ ...GOOD, accuracy: 90 });
    await p.run(() => p.me().press());
    p.hear({ ...GOOD, lat: 49.13, accuracy: 5 });
    expect([p.me().zoom, p.me().notice, p.me().centre]).toEqual([null, null, 1]);
  });
});

describe("(T2009) the open's first place comes late, and the map is the reader's by then", () => {
  const FIRST = { lat: 53.91, lon: -122.75, accuracy: 20 }, HERE = { lat: 49.15, lon: -121.85, zoom: 10 };
  /** the open has asked, and the phone has not answered yet; `answer` is its place */
  const waiting = () => {
    let answer: (f: Fix) => void = () => {}, say: (f: Fix) => void = () => {};
    const map = { at: HERE };
    const loc: Locate = { ...make(() => new Promise<Fix>((r) => { answer = r; })), watch: (on) => { say = on; return () => {}; } };
    const { result, rerender } = renderHook(({ away }) => {
      const me = useMyLocation(loc, () => map.at, away);
      if (me?.fix && me.centre !== me.centred.current) {
        me.centred.current = me.centre;
        map.at = { lat: me.fix.lat, lon: me.fix.lon, zoom: me.zoom ?? 15 };
      }
      return me;
    }, { initialProps: { away: false } });
    let opened = Promise.resolve();
    act(() => { opened = result.current!.open(); });
    return { opened, me: () => result.current!, map, away: (away: boolean) => rerender({ away }), answer: (f: Fix = FIRST) => act(async () => answer(f)),
             hear: (f: Fix) => act(() => say(f)) };
  };

  it("nothing done meanwhile: the map goes there, as before", async () => {
    const p = waiting();
    await p.answer();
    expect([p.me().on, p.me().centre, p.map.at]).toEqual([true, 1, { lat: FIRST.lat, lon: FIRST.lon, zoom: OPEN_ZOOM }]);
  });

  it.each([
    ["the map moved", (p: ReturnType<typeof waiting>) => { p.map.at = { ...HERE, lat: 49.5 }; }],
    ["the map zoomed", (p: ReturnType<typeof waiting>) => { p.map.at = { ...HERE, zoom: 12 }; }],
    ["a finger on the map", (p: ReturnType<typeof waiting>) => act(() => p.me().release())],
    ["a search or a water open", (p: ReturnType<typeof waiting>) => p.away(true)],
    ["a water opened and left again", (p: ReturnType<typeof waiting>) => { p.away(true); p.away(false); }],
  ])("%s: the dot is shown, and the map stays", async (_name, act_) => {
    const p = waiting();
    act_(p);
    const at = p.map.at;
    await p.answer({ ...FIRST, accuracy: 3000 });
    p.hear(FIRST);
    expect([p.me().on, p.me().busy, p.me().fix, p.me().centre, p.me().notice, p.map.at]).toEqual([true, false, FIRST, 0, null, at]);
  });

  it("(T2120) the open is over when the phone answers, or when the reader goes on without answering", async () => {
    let ended = 0;
    const p = waiting(), q = waiting();
    for (const x of [p, q]) void x.opened.then(() => { ended++; });
    await act(async () => {});
    expect(ended).toBe(0);
    await p.answer();
    expect(ended).toBe(1);
    await act(async () => { q.away(true); });
    expect(ended).toBe(2);
  });

  it("the button pressed while it waits: the press is answered, at a press's zoom", async () => {
    const p = waiting();
    p.map.at = { ...HERE, lat: 49.5 };
    act(() => p.me().press());
    await p.answer();
    expect([p.me().centre, p.map.at]).toEqual([1, { lat: FIRST.lat, lon: FIRST.lon, zoom: 15 }]);
  });

  it("a water opened after a rough place: the better one no longer moves the map under it", async () => {
    const p = waiting();
    await p.answer({ ...FIRST, accuracy: 3000 });
    p.away(true); p.away(false);
    const at = p.map.at;
    p.hear({ ...FIRST, lat: 53.95 });
    expect([p.me().centre, p.map.at, p.me().notice]).toEqual([1, at, null]);
  });

  it("from 150 m to 80 m: no longer rough, so the line goes", async () => {
    const p = waiting();
    await p.answer({ ...FIRST, accuracy: 150 });
    expect(p.me().notice).toBe("Your phone placed you only to about 150 m.");
    p.hear({ ...FIRST, accuracy: 110 });
    expect(p.me().notice).toBe("Your phone placed you only to about 150 m.");
    p.hear({ ...FIRST, accuracy: 80 });
    expect(p.me().notice).toBeNull();
  });
});

describe("(T2020) the phone loses its place after it was sure", () => {
  const SURE: Fix = { lat: 49.0965, lon: -121.9665, accuracy: 8 }, ROUND: Fix = { lat: 49.125, lon: -122.02, accuracy: 3000 }, AWAY: Fix = { lat: 49.3, lon: -122.02, accuracy: 3000 };
  const LOST = "Weak GPS signal. You were here at 2:14 p.m. PT.";
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 25, 21, 14) }); });
  afterEach(() => { vi.useRealTimers(); });
  const placed = async (follow: boolean) => {
    let say: (f: Fix) => void = () => {};
    const { result } = renderHook(() => useMyLocation({ ...make(async () => SURE), watch: (on) => { say = on; return () => {}; } }));
    await act(async () => result.current!.press());
    if (follow) act(() => result.current!.press());
    const n = result.current!.centre;
    return { me: () => result.current!, moves: () => result.current!.centre - n, hear: (f: Fix) => act(() => say(f)),
             /** rough readings for as long as it takes to be lost */
             lose: () => { act(() => say(ROUND)); vi.setSystemTime(Date.now() + LOST_AFTER_MS); act(() => say(ROUND)); } };
  };

  // MUTATION: the first rough reading sets the line -> "I keep getting weak signal", indoors, with a good place a second before
  it("one rough reading, or some for less than half a minute, is no loss; a good one between starts the count again", async () => {
    const p = await placed(false), quiet = () => expect([p.me().fix, p.me().notice]).toEqual([SURE, null]);
    p.hear(ROUND); quiet();
    vi.setSystemTime(Date.now() + LOST_AFTER_MS - 1);
    p.hear(ROUND); quiet();
    p.hear(SURE);
    vi.setSystemTime(Date.now() + 1);
    p.hear(ROUND); quiet();
    vi.setSystemTime(Date.now() + LOST_AFTER_MS);
    p.hear(ROUND);
    expect([p.me().fix, p.me().notice]).toEqual([{ ...SURE, old: true }, LOST]);
  });

  it.each([[true], [false]])("following %s: the dot stays, old, and the line says since when; a good reading ends it", async (follow) => {
    const p = await placed(follow);
    p.lose();
    expect([p.me().fix, p.me().notice, p.me().following, p.moves()]).toEqual([{ ...SURE, old: true }, LOST, follow, 0]);
    act(() => p.me().dismiss());
    p.hear({ ...ROUND, lat: 49.12 });                          // put away, it is not said again of the same loss
    expect(p.me().notice).toBeNull();
    p.hear({ ...SURE, lat: 49.097 });
    expect([p.me().fix, p.me().notice, p.moves()]).toEqual([{ ...SURE, lat: 49.097 }, null, 0]);
    p.lose();
    expect(p.me().notice).toBe(LOST);
    p.hear(SURE);
    expect([p.me().fix, p.me().notice]).toEqual([SURE, null]);
  });

  it("a press while it is lost keeps the line", async () => {
    const p = await placed(false);
    p.lose();
    act(() => p.me().press());
    expect([p.me().following, p.me().notice, p.me().fix]).toEqual([true, LOST, { ...SURE, old: true }]);
  });

  it("too far off to be the same place: the reader moved; following, the map goes out to the whole circle and says how far", async () => {
    const p = await placed(true);
    p.hear(ROUND); p.hear(AWAY);
    expect([p.me().fix, p.me().zoom!.toFixed(2), p.me().notice, p.moves()]).toEqual([AWAY, "11.26", "Your phone placed you only to about 3 km.", 1]);
    const q = await placed(false);
    q.hear(AWAY);
    expect([q.me().fix, q.me().notice, q.moves()]).toEqual([AWAY, null, 0]);
  });
});

describe("(T2029) a place the phone has said nothing of for a while", () => {
  const RIVER: Fix = { lat: 49.0965, lon: -121.9665, accuracy: 8 }, VALLEY: Fix = { lat: 49.9, lon: -121.4, accuracy: 12 };
  const LINE = "Weak GPS signal. You were here at 10:10 a.m. PT.", REFUSED = new Error("Location permission is required to do this operation");
  beforeEach(() => { vi.useFakeTimers({ now: Date.UTC(2026, 11, 25, 17, 10) }); });
  afterEach(() => { vi.useRealTimers(); });
  /** the dot on at the river; then `later` ms with no reading. The second and later asks answer with `next`. */
  const placed = async (later: number, next: () => Promise<Fix> = () => new Promise(() => {})) => {
    let say: (f: Fix) => void = () => {}, fail: (e: unknown) => void = () => {};
    const here = vi.fn<Locate["here"]>().mockResolvedValueOnce(RIVER).mockImplementation(next), stop = vi.fn();
    const watch = vi.fn((on: (f: Fix) => void, failed: (e: unknown) => void) => { say = on; fail = failed; return stop; });
    const { result } = renderHook(() => useMyLocation({ ...make(here), watch }));
    await act(async () => result.current!.press());
    await act(async () => { await vi.advanceTimersByTimeAsync(later); });
    return { me: () => result.current!, asks: () => here.mock.calls.length, watches: () => watch.mock.calls.length, stop,
             press: () => act(async () => result.current!.press()), back: () => act(() => appBecameActive()),
             wait: () => act(async () => { await vi.advanceTimersByTimeAsync(ANSWER_MS); }),
             hear: (f: Fix) => act(() => say(f)), fail: (e: unknown) => act(() => fail(e)) };
  };
  const look = (p: Awaited<ReturnType<typeof placed>>) => [p.me().on, p.me().fix, p.me().notice, p.me().following];

  // MUTATION: a press centres on the place it holds, however old -> a blue dot on the river of the morning, and no word
  it("a press shows it grey, asks the phone again, and says since when if nothing comes", async () => {
    const p = await placed(3 * 3_600_000);
    await p.press();
    const atOnce = look(p);
    await p.wait();
    expect([atOnce, look(p), p.asks(), p.me().busy]).toEqual([[true, { ...RIVER, old: true }, null, true], [true, { ...RIVER, old: true }, LINE, true], 2, true]);
    p.hear(VALLEY);                                             // the watch finds it first: the map follows it there
    expect([look(p), p.me().busy]).toEqual([[true, VALLEY, null, true], false]);
  });
  it("the ask's own answer ends it too, with no line; a phone that finds nothing leaves the grey dot and its line", async () => {
    const p = await placed(3_600_000, async () => VALLEY);
    await p.press(); await p.wait();
    expect([look(p), p.me().busy]).toEqual([[true, VALLEY, null, true], false]);
    const q = await placed(3_600_000, async () => { throw new Error("Cannot obtain current location"); });
    vi.setSystemTime(Date.UTC(2026, 11, 25, 21, 10));
    await q.press(); await q.wait();
    expect([q.me().fix!.old, q.me().notice, q.me().busy]).toEqual([true, "Weak GPS signal. You were here at 11:10 a.m. PT.", false]);
  });
  // MUTATION: only a press looks at the age -> the app opened again in the valley shows the river in blue
  it("the app back at the front: grey, a new watch, and the line only if the phone stays silent", async () => {
    const p = await placed(OLD_PLACE_MS);
    p.back();
    expect([look(p), p.watches(), p.asks()]).toEqual([[true, { ...RIVER, old: true }, null, false], 2, 1]);
    p.hear(RIVER); await p.wait();                              // a reader who never left: no word
    expect(look(p)).toEqual([true, RIVER, null, false]);
    const q = await placed(OLD_PLACE_MS);
    q.back(); await q.wait();
    expect([q.me().fix!.old, q.me().notice]).toEqual([true, "Weak GPS signal. You were here at 10:13 a.m. PT."]);
  });
  // MUTATION: the half minute is only looked at when a reading comes -> a phone lying still in a canyon keeps a sharp blue dot
  it("(T1910) one rough reading and then silence: lost after half a minute; a good one before that, and nothing is said", async () => {
    const ROUGH: Fix = { ...RIVER, lat: 49.12, accuracy: 3000 }, wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
    const p = await placed(0);
    p.hear(ROUGH); await wait(LOST_AFTER_MS - 1);
    expect(look(p)).toEqual([true, RIVER, null, false]);
    await wait(1);
    expect(look(p)).toEqual([true, { ...RIVER, old: true }, LINE, false]);
    const q = await placed(0);
    q.hear(ROUGH); await wait(LOST_AFTER_MS - 1);
    q.hear(RIVER); await wait(LOST_AFTER_MS);
    expect(look(q)).toEqual([true, RIVER, null, false]);
  });
  it("a place just heard of is as it was, on a press and on a return", async () => {
    const p = await placed(OLD_PLACE_MS - 1);
    p.back(); await p.press(); await p.wait();
    expect([look(p), p.asks(), p.watches()]).toEqual([[true, RIVER, null, true], 1, 1]);
  });

  // MUTATION: a refusal that only puts up its line -> "tap again", and no tap asks
  it("(r109-less-6) the permission is gone: no dot, the line, and the next press asks", async () => {
    const p = await placed(60_000, async () => VALLEY);
    p.fail(REFUSED);
    const gone = look(p), stopped = p.stop.mock.calls.length;
    await p.press();
    expect([gone, stopped, p.asks(), look(p)]).toEqual([[false, null, MY_LOCATION.denied, false], 1, 2, [true, VALLEY, null, false]]);
  });
  it("a press on an old place that the phone refuses: the same", async () => {
    const p = await placed(3_600_000, async () => { throw REFUSED; });
    await p.press(); await p.wait();
    expect([look(p), p.me().busy]).toEqual([[false, null, MY_LOCATION.denied, false], false]);
  });
});
