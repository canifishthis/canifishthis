// @vitest-environment jsdom
/**
 * (T385) SHARE A WATER: the link is the page's reload address on the production site, and it opens back — through the
 * web's own start link (`parseStartLink`, and `resolveStartLink` for a place) — on the same frame and day. A press sends
 * it through the platform; "Link copied" is said; a dismissed sheet says and reports nothing; a failure is said and
 * reported.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SHARE_WORDS, SITE_ORIGIN, setFailureSink } from "@app/core";
import type { ItemId, SectionId } from "@app/data";
import type { NavRows, PartRow } from "@app/data/regs";
import { resolveStartLink, type PlaceReads } from "./place";
import { HOME, reduce, waterFrame, type Route } from "./route";
import { openWater } from "./openWater";
import { parseAppLink } from "./appLink";
import { parseStartLink } from "./startLink";
import { shareLink, SLUG_WAIT_MS, useSendLink, useShare, type SharePort } from "./share";
import { appBecameActive, appBecameInactive } from "./today";

const NOW = new Date(2026, 10, 4, 9, 30);
const RIVER = "gnis:1" as ItemId, BLK = 360000001;
/** A release of one unnamed reach (section 40, a line 0–1000 m on BLK): the reads a place is made from and resolved by. */
const PLACES: PlaceReads = {
  hasLines: async () => true,
  itemOrd: async () => null,
  parts: async () => [] as PartRow[],
  navRows: async () => ({ geo: [], marks: [], exit: null, continuesAs: null, continuesFrom: null, sections: [] }) as NavRows,
  sectionPart: async () => null, siblingOrds: async (o) => [o], item: async () => ({}) as never,
  partLines: async () => [],
  entriesShown: async () => 0,
  sectionLine: async (h) => (h === 40 ? { blk: BLK, from: 0, to: 1000 } : null),
  sectionAt: async (blk, m) => (blk === BLK && m >= 0 && m < 1000 ? 40 : null),
};
const searchOf = (url: string) => { expect(url.startsWith(`${SITE_ORIGIN}/`)).toBe(true); return url.slice(SITE_ORIGIN.length + 1); };

afterEach(() => { vi.restoreAllMocks(); });

describe("(T385) the shared link is the reload address, and parses back to the same frame", () => {
  it("a named water's Conditions view on another day, at a horizon: the same frame, day and horizon", async () => {
    const r = reduce(HOME, openWater({ item: RIVER, part: null, view: "conditions" }));
    const day = new Date(2030, 6, 1, 12);
    const url = (await shareLink(null, r, { day, horizon: 3 }, undefined, NOW))!;
    expect(url).toBe(`${SITE_ORIGIN}/?regs=${RIVER}&view=conditions&date=2030-07-01&forecast=2026-11-07`);
    const back = parseStartLink(searchOf(url), NOW)!;
    expect([waterFrame(back.route), back.day?.toDateString(), back.horizon]).toEqual([waterFrame(r), day.toDateString(), 3]);
  });

  it("(T2118) a forecast day is that day whenever the link is opened; gone by, it opens on Now and says so; an old link and Change read as before", async () => {
    const r = reduce(HOME, openWater({ item: RIVER, part: null, view: "conditions" })), at = (d: number, h = 9) => new Date(2026, 10, d, h);
    const url = (await shareLink(null, r, { day: null, horizon: 3 }, undefined, NOW))!;
    const web = (now: Date, u = url) => { const l = parseStartLink(searchOf(u), now)!; return [l.horizon, l.notice]; };
    const app = (now: Date, u = url) => { const l = parseAppLink(u, now)!; return [l.days.horizon, l.days.past, l.problems]; };
    for (const [now, h] of [[at(4, 23), 3], [at(5), 2], [at(7), 0]] as const) expect([web(now), app(now)]).toEqual([[h, null], [h, false, []]]);
    expect([web(at(8)), app(at(8))]).toEqual([[null, "day-past"], [null, true, []]]);
    expect(web(at(8), url.replace("&forecast", "&date=2026-11-20&forecast"))).toEqual([null, null]);   // the rules of the 20th stand: not "today is shown"
    const old = `${SITE_ORIGIN}/?regs=${RIVER}&view=conditions&horizon=3`;
    expect([web(at(8), old), app(at(8), old)]).toEqual([[3, null], [3, false, []]]);
    expect(await shareLink(null, r, { day: null, horizon: "change" }, undefined, NOW)).toBe(`${SITE_ORIGIN}/?regs=${RIVER}&view=conditions&horizon=change`);
    expect(() => parseStartLink(searchOf(url.replace("2026-11-07", "2026-11-31")), NOW)).toThrow("forecast");
  });

  it("today is unsaid, and nothing of the sender's own (angler, theme) is in it", async () => {
    const r = reduce(HOME, openWater({ item: RIVER, part: null, view: "regs" }));
    expect(await shareLink(null, r, { day: NOW, horizon: 0 }, undefined, NOW)).toBe(`${SITE_ORIGIN}/?regs=${RIVER}`);
  });

  it("an unnamed reach shares its place, and the place opens the same reach", async () => {
    const r = reduce(HOME, openWater({ item: null, part: null, view: "regs", tapSid: 40 as SectionId, at: { lat: 49.1, lon: -122.2 } }));
    const url = (await shareLink(PLACES, r, null, undefined, NOW))!;
    expect(url).toBe(`${SITE_ORIGIN}/?blk=${BLK}&m=500&here=49.10000,-122.20000`);
    const opened = await resolveStartLink(parseStartLink(searchOf(url), NOW)!, PLACES, { itemForSection: async () => null });
    expect(waterFrame(opened.route)).toEqual(waterFrame(r));
  });

  it("browsing has no water to share; an unnamed reach with no place has no link", async () => {
    const reach = reduce(HOME, openWater({ item: null, part: null, view: "regs", tapSid: 40 as SectionId }));
    expect([await shareLink(null, HOME, null), await shareLink(null, reach, null)]).toEqual([null, null]);
  });
});

describe("(T385) a press", () => {
  const WATER: Route = reduce(HOME, openWater({ item: RIVER, part: null, view: "regs" }));
  const mount = (port: SharePort, r: Route = WATER) =>
    renderHook(() => useShare(port, null, r, { day: null, horizon: 0 }));

  it("sends the link through the platform; copied says so", async () => {
    const send = vi.fn(async () => "copied" as const);
    const { result } = mount({ send });
    await act(async () => { result.current!.press(); });
    await waitFor(() => expect(result.current!.said).toBe(SHARE_WORDS.copied));
    expect(send).toHaveBeenCalledWith({ url: `${SITE_ORIGIN}/?regs=${RIVER}`, title: SHARE_WORDS.title });
  });

  it("a dismissed sheet (resolved, or a browser's AbortError) says nothing and reports nothing", async () => {
    const sink = vi.fn();
    const undo = setFailureSink(sink);
    const abort = Object.assign(new Error("Share canceled"), { name: "AbortError" });
    for (const send of [vi.fn(async () => "dismissed" as const), vi.fn(async () => { throw abort; })]) {
      const { result, unmount } = mount({ send });
      await act(async () => { result.current!.press(); });
      await waitFor(() => expect(send).toHaveBeenCalled());
      await waitFor(() => expect(result.current!.busy).toBe(false));
      expect(result.current!.said).toBeNull();
      unmount();
    }
    expect(sink).not.toHaveBeenCalled();
    undo();
  });

  it("a real failure is said under the control and reported", async () => {
    const sink = vi.fn();
    const undo = setFailureSink(sink);
    const boom = new Error("share: this browser has neither a share sheet nor a clipboard");
    const { result } = mount({ send: async () => { throw boom; } });
    await act(async () => { result.current!.press(); });
    await waitFor(() => expect(result.current!.said).toBe(SHARE_WORDS.failed));
    expect(sink).toHaveBeenCalledWith(boom);
    undo();
  });

  it("no control while browsing, or with no platform share", () => {
    expect(renderHook(() => useShare({ send: async () => "sent" }, null, HOME, { day: null, horizon: 0 })).result.current).toBeNull();
    expect(renderHook(() => useShare(null, null, WATER, { day: null, horizon: 0 })).result.current).toBeNull();
  });
});

describe("(T624) a water with a page is shared as that page; one without says so", () => {
  const WATER: Route = reduce(HOME, openWater({ item: RIVER, part: null, view: "conditions" }));
  const DAY = new Date(2030, 6, 1, 12);
  it("shareLink: the water page with the query the page reads (no regs), else the app's start link", async () => {
    expect(await shareLink(null, WATER, { day: DAY, horizon: 3 }, undefined, NOW, "chilliwack-river"))
      .toBe(`${SITE_ORIGIN}/water/chilliwack-river?view=conditions&date=2030-07-01&forecast=2026-11-07`);
    expect(await shareLink(null, WATER, { day: DAY, horizon: 3 }, undefined, NOW, null))
      .toBe(`${SITE_ORIGIN}/?regs=${RIVER}&view=conditions&date=2030-07-01&forecast=2026-11-07`);
    expect(await shareLink(null, reduce(HOME, openWater({ item: RIVER, part: null, view: "regs" })), null, undefined, NOW, "chilliwack-river"))
      .toBe(`${SITE_ORIGIN}/water/chilliwack-river`);
  });
  it("the press sends the page when the platform knows the slug", async () => {
    const send = vi.fn(async () => "sent" as const);
    const port: SharePort = { send, slugOf: async () => "chilliwack-river" };
    const { result } = renderHook(() => useShare(port, null, WATER, { day: null, horizon: 0 }));
    await act(async () => { await Promise.resolve(); result.current!.press(); });
    await waitFor(() => expect(send).toHaveBeenCalled());
    expect(send).toHaveBeenCalledWith({ url: `${SITE_ORIGIN}/water/chilliwack-river?view=conditions`, title: SHARE_WORDS.title });
    expect(result.current!.said).toBeNull();
  });
  it("a water with no page: the app's link, and it says so (beside Link copied; alone when the sheet took it)", async () => {
    for (const [how, said] of [["copied", `${SHARE_WORDS.copied}. ${SHARE_WORDS.noPage}`], ["sent", SHARE_WORDS.noPage]] as const) {
      const send = vi.fn(async () => how);
      const port: SharePort = { send, slugOf: async () => null };
      const { result } = renderHook(() => useShare(port, null, WATER, { day: null, horizon: 0 }));
      await act(async () => { await Promise.resolve(); result.current!.press(); });
      await waitFor(() => expect(result.current!.said).toBe(said));
      expect(send).toHaveBeenCalledWith({ url: `${SITE_ORIGIN}/?regs=${RIVER}&view=conditions`, title: SHARE_WORDS.title });
    }
  });
  it("(T1925) a slug ask that fails is reported, and the app's link is shared without a word about its page: nobody said it has none", async () => {
    const sink = vi.fn(), undo = setFailureSink(sink), boom = new Error("slug shard: offline");
    const send = vi.fn(async () => "copied" as const);
    const port: SharePort = { send, slugOf: async () => { throw boom; } };
    const { result } = renderHook(() => useShare(port, null, WATER, { day: null, horizon: 0 }));
    await act(async () => { await Promise.resolve(); result.current!.press(); });
    await waitFor(() => expect(result.current!.said).toBe(SHARE_WORDS.copied));
    expect(send.mock.calls).toEqual([[{ url: `${SITE_ORIGIN}/?regs=${RIVER}&view=conditions`, title: SHARE_WORDS.title }]]);
    expect(sink).toHaveBeenCalledWith(boom);
    undo();
  });
  it("(T1925) a site that does not answer: the press waits SLUG_WAIT_MS, then the app's link goes out; a slug that comes later is the next press's page", async () => {
    vi.useFakeTimers();
    try {
      let say!: (s: string) => void;
      const send = vi.fn(async (_: { url: string; title: string }) => "copied" as const);
      const port: SharePort = { send, slugOf: () => new Promise((ok) => { say = ok; }) };
      const { result } = renderHook(() => useShare(port, null, WATER, { day: null, horizon: 0 }));
      await act(async () => { result.current!.press(); await vi.advanceTimersByTimeAsync(SLUG_WAIT_MS - 1); });
      expect(send).not.toHaveBeenCalled();
      await act(async () => { await vi.advanceTimersByTimeAsync(1); });
      expect([send.mock.calls.map((c) => c[0].url), result.current!.said]).toEqual([[`${SITE_ORIGIN}/?regs=${RIVER}&view=conditions`], SHARE_WORDS.copied]);
      await act(async () => { say("chilliwack-river"); await vi.advanceTimersByTimeAsync(0); });
      await act(async () => { result.current!.press(); await vi.advanceTimersByTimeAsync(0); });
      expect(send.mock.calls[1]![0].url).toBe(`${SITE_ORIGIN}/water/chilliwack-river?view=conditions`);
    } finally { vi.useRealTimers(); }
  });
});

describe("(T737, 2026-11-15) an unnamed reach's link: its lines fetched AHEAD first (the web's lane: after the page's files)", () => {
  it("asks loader.prefetch('lines') for an unnamed reach, never for a named water", async () => {
    const undo = setFailureSink(() => {});                       // the fake loader has no store: its open fails, reported
    try {
      for (const [r, want] of [
        [reduce(HOME, openWater({ item: null, part: null, view: "regs", tapSid: 40 as SectionId })), ["lines"]],
        [reduce(HOME, openWater({ item: RIVER, part: null, view: "regs" })), []],
      ] as const) {
        const asked: string[] = [];
        const loader = { release: `r-${want.length}-${Math.random()}`, manifest: { files: { lines: {} } },
                         prefetch: async (n: string) => { asked.push(n); }, db: async () => { throw new Error("no store"); } };
        renderHook(() => useShare({ send: async () => "sent" }, loader as never, r, { day: null, horizon: 0 }));
        await act(async () => { await Promise.resolve(); });
        expect(asked).toEqual(want);
      }
    } finally { undo(); }
  });
});

describe("(T1572) a share sheet closed with no pick frees the press", () => {
  it("Android's chooser may never settle: the app coming back to the front clears busy, and the next press sends", async () => {
    const send = vi.fn(() => new Promise<never>(() => {}));   // never settles, as a closed Android chooser can
    const port: SharePort = { send };
    const { result } = renderHook(() => useSendLink(port));
    act(() => result.current.send("https://x.test/a"));
    expect(result.current.busy).toBe(true);
    act(() => result.current.send("https://x.test/b"));
    expect(send).toHaveBeenCalledTimes(1);   // busy: a second press waits
    act(() => { appBecameInactive(); appBecameActive(); });
    expect(result.current.busy).toBe(false);
    act(() => result.current.send("https://x.test/c"));
    expect(send).toHaveBeenCalledTimes(2);
  });
});
