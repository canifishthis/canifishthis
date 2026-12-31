/** (T211 part 2) The DFO feed reader: the fetched feed captured, the last capture offline, nothing without one. */
import { describe, expect, it, vi } from "vitest";
import { UNPLACED_RETRY_MS, httpSalmonFeed, withLiveSalmon, type SalmonOnDevice } from "./salmon";
import type { ReleaseLoader } from "../release/loader";
import { makeReleaseSource } from "../release/source";
import { SALMON_FEED_FORMAT, salmonFeedLine, salmonFeedOf, setFailureSink, type SalmonFacts } from "@app/core";
import { openMiniRelease } from "../sql/drivers/releaseDir";

/** A whole dfo-feed/3, one location (cut from core's salmonFeed.golden.ts). */
const FEED = {"format": "dfo-feed/3", "at": "2026-10-27T18:00:00Z", "verdicts": [{"s": "closed", "t": "Not opened by DFO: closed to salmon fishing", "d": 1}, {"s": "open", "t": "4 per day (Apr 1\u2013Mar 31)"}, {"s": "closed", "t": "No fishing for coho (Apr 1\u2013Mar 31)"}, {"s": "open", "t": "4 per day, only 2 over 50 cm (Aug 1\u2013Sep 15)"}], "gears": [["No natural bait"]], "locs": {"6:resort": {"r": "6", "sp": [[0, -1], [0, 2], [0, -1], [0, -1], [0, -1]], "g": [0, -1]}}, "unplaced": 0, "regions": {"6": {"name": "Skeena", "url": "https://www.pac.dfo-mpo.gc.ca/fm-gp/rec/fresh-douce/region6-eng.html", "asof": "2026-10-20", "sha256": "x", "changed": "2026-10-27T18:00:00Z", "checked": "2026-10-27T18:00:00Z", "stale": false, "held": null, "failures": 0}}};
const RELEASE = { chains: [{ r: [], w: "", l: [], sp: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], g: [0, -1], m: [0, 3] }],
                  regions: {}, unmapped: [] };
const mem = (t: string | null = null) => ({ t, read() { return this.t; }, write(x: string) { this.t = x; } });
const ok = (body: unknown, seen: string[] = []) =>
  (async (u: string) => { seen.push(u); return new Response(JSON.stringify(body)); }) as unknown as typeof fetch;
const offline = (async () => { throw new TypeError("offline"); }) as unknown as typeof fetch;

describe("httpSalmonFeed", () => {
  it("fetches the index, keeps it, and asks again only after the ttl", async () => {
    const seen: string[] = [], store = mem();
    let t = 0;
    const f = httpSalmonFeed("http://x/feeds/dfo/", store, ok(FEED, seen), { ttlMs: 10, now: () => t });
    expect((await f.latest())?.at).toBe(FEED.at);
    await f.latest();
    t = 11;
    await f.latest();
    expect(seen).toEqual(["http://x/feeds/dfo/index.json", "http://x/feeds/dfo/index.json"]);
    expect(JSON.parse(store.t!).at).toBe(FEED.at);
  });

  it("(T1762) read while the phone's clock was ahead, then put right: asked again at once", async () => {
    const seen: string[] = [];
    let t = 1_000;
    const f = httpSalmonFeed("http://x/feeds/dfo/", mem(), ok(FEED, seen), { ttlMs: 10, now: () => t });
    await f.latest();
    t = 500;
    await f.latest();
    await f.latest();
    expect(seen).toHaveLength(2);
  });

  it("offline: the last capture answers; never captured: null", async () => {
    expect((await httpSalmonFeed("http://x", mem(JSON.stringify(FEED)), offline).latest())?.at).toBe(FEED.at);
    expect(await httpSalmonFeed("http://x", mem(), offline).latest()).toBeNull();
    expect(await httpSalmonFeed("http://x", undefined, offline).latest()).toBeNull();
  });

  it("a broken or older feed is never kept over a good capture", async () => {
    const store = mem(JSON.stringify(FEED));
    expect((await httpSalmonFeed("http://x", store, ok({ format: "nope" })).latest())?.at).toBe(FEED.at);
    const older = { ...FEED, at: "2026-01-01T00:00:00Z" };
    expect((await httpSalmonFeed("http://x", store, ok(older)).latest())?.at).toBe(FEED.at);
    expect(JSON.parse(store.t!).at).toBe(FEED.at);
  });

  it("(T556) a feed in a format this app does not read is refused AND reported; the capture answers", async () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      const store = mem(JSON.stringify(FEED));
      const bumped = { ...FEED, format: "dfo-feed/4", at: "2026-12-01T00:00:00Z" };
      expect((await httpSalmonFeed("http://x", store, ok(bumped)).latest())?.at).toBe(FEED.at);
      expect(got.map((e) => (e as Error).message)).toEqual([`dfo index.json: not a readable ${SALMON_FEED_FORMAT} feed — refused`]);
      expect(SALMON_FEED_FORMAT).toBe(FEED.format);
      expect(JSON.parse(store.t!).at).toBe(FEED.at);
      // a good feed says nothing
      got.length = 0;
      await httpSalmonFeed("http://x", mem(), ok(FEED)).latest();
      expect(got).toEqual([]);
    } finally { undo(); }
  });
  it("(T676) an HTTP refusal of the index is reported (offline is not); the capture answers", async () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      const refused = (status: number) => (async () => new Response("no", { status })) as unknown as typeof fetch;
      const store = mem(JSON.stringify(FEED));
      expect((await httpSalmonFeed("http://x", store, refused(404)).latest())?.at).toBe(FEED.at);
      expect(await httpSalmonFeed("http://x", mem(), refused(503)).latest()).toBeNull();
      expect(got.map((e) => (e as Error).message)).toEqual(["dfo index.json: HTTP 404", "dfo index.json: HTTP 503"]);
      got.length = 0;
      const noLine = (async () => { throw new TypeError("Network request failed"); }) as unknown as typeof fetch;
      await httpSalmonFeed("http://x", store, noLine).latest();
      expect(got).toEqual([]);
    } finally { undo(); }
  });
});

describe("withLiveSalmon", () => {
  const rel = (): SalmonFacts => ({ handles: "x", chains: 1, payload: RELEASE as unknown as SalmonFacts["payload"], chainOf: () => 0, loaded: [] });
  it("lays the feed over the loader's salmon once; every other read is the loader's", async () => {
    let asked = 0;
    const loader = { salmon: async () => { asked++; return rel(); }, other: () => "own" };
    const live = withLiveSalmon(loader, httpSalmonFeed("http://x", mem(JSON.stringify(FEED)), offline));
    const [a, b] = [await live.salmon(), await live.salmon()];
    expect([a, asked, live.other(), salmonFeedOf(a)?.at]).toEqual([b, 1, "own", FEED.at]);
    expect(withLiveSalmon(loader)).toBe(loader);
  });
  it("(T1747) on the device: the release's files under the last capture, with the live feed still on its way", async () => {
    const never = (() => new Promise(() => {})) as unknown as typeof fetch;
    const at = async (store: ReturnType<typeof mem>) =>
      salmonFeedOf(await withLiveSalmon({ salmon: async () => rel() }, httpSalmonFeed("http://x", store, never)).salmonOnDevice!())?.at ?? null;
    expect([await at(mem(JSON.stringify(FEED))), await at(mem())]).toEqual([FEED.at, null]);
  });

  // MUTATION: no `chainsMade` -> the map's first render makes every chain in one go (a second or more on a slow phone)
  it("the map is handed its chains made, live or saved, in the very object a page reads; a page's stay unmade until it reads them (T716)", async () => {
    const loader = () => withLiveSalmon({ manifest: { files: {} }, salmon: async () => rel() }, httpSalmonFeed("http://x", mem(JSON.stringify(FEED)), offline)) as unknown as ReleaseLoader & Partial<SalmonOnDevice>;
    const unmade = (f: SalmonFacts | null) => Object.values(Object.getOwnPropertyDescriptors(f!.payload.chains)).filter((d) => d.get).length;
    const l = loader(), page = await l.salmon();
    expect(unmade(page)).toBeGreaterThan(0);
    const map = await makeReleaseSource(l).salmonFacts();
    expect([map === page, unmade(map), unmade(await makeReleaseSource(loader()).salmonSaved!.facts())]).toEqual([true, 0, 0]);
  });

  // MUTATION: no `sameFeed` -> the map is handed a second object for the same closures and labels every tile twice
  it("(T1949) saved closures, then a live answer: the same object when it says the same, a new one when DFO changed something", async () => {
    const one = rel(), loader = { salmon: async () => one }, saved = mem(JSON.stringify({ ...FEED, unplaced: 0, unplacedRows: [] }));
    const newer = { ...FEED, unplaced: 0, at: "2099-01-01T00:00:00Z" };
    const both = async (feed: object) => {
      const live = withLiveSalmon(loader, httpSalmonFeed("http://x", saved, (async () => new Response(JSON.stringify(feed))) as unknown as typeof fetch));
      const first = await live.salmonOnDevice!(), then = await live.salmon();
      return { first: salmonFeedOf(first)?.at, then: salmonFeedOf(then)?.at, same: first === then };
    };
    expect(await both({ ...FEED, unplaced: 0 })).toEqual({ first: FEED.at, then: FEED.at, same: true });
    expect(await both(newer)).toEqual({ first: FEED.at, then: newer.at, same: false });
  });

  // MUTATION: keep the saved answer in the live one's place -> the next update hands the map another object for the same closures
  it("(T1949) the saved closures never take the place of the live answer the map holds", async () => {
    const one = rel(), newer = { ...FEED, at: "2099-01-01T00:00:00Z" };
    let version = 1;
    const live = withLiveSalmon({ salmon: async () => one },
      { latest: async () => newer, captured: () => FEED, version: () => version } as unknown as Parameters<typeof withLiveSalmon>[1]);
    const now = await live.salmon(), saved = await live.salmonOnDevice!();
    version = 2;
    expect([salmonFeedOf(now)?.at, salmonFeedOf(saved)?.at, await live.salmon() === now]).toEqual([newer.at, FEED.at, true]);
  });

  it("(T1651) the loader's `shippedSalmon` stays the release's own: a feed that never answers does not hold it", async () => {
    const live = withLiveSalmon(openMiniRelease(), { latest: () => new Promise(() => undefined) });
    const f = await live.shippedSalmon(["2"]);
    expect([f?.loaded, salmonFeedOf(f)]).toEqual([["2"], null]);
  });

  it("(T1706) a new DFO update drops the answers kept for the older one, for every set of regions", async () => {
    let asked = 0, version = 1;
    const loader = { salmon: async (_r?: readonly string[]) => { asked++; return rel(); } };
    const live = withLiveSalmon(loader, { latest: async () => null, version: () => version } as unknown as Parameters<typeof withLiveSalmon>[1]);
    const both = async () => { await live.salmon(); await live.salmon(["2"]); };
    await both(); await both();
    expect(asked).toBe(2);
    version = 2; await both(); await both();
    expect(asked).toBe(4);
    version = 1; await both();                 // version 1's answers are gone (MUTATION: keyed by the version, they were kept)
    expect(asked).toBe(6);
  });
});

// (T521) DFO's places no curated location knows: read beside the index in the same fetch, kept in the same capture;
// a failed read reported and said on the feed line, never an empty list.
describe("httpSalmonFeed: the unplaced list (T521)", () => {
  const ROW = { region: "6", items: ["gnis:9999"], water: "Babine River", scope: "below the counting fence",
                rows: ["All | Aug 1 until further notice | No fishing for salmon"], kind: "new", fingerprint: "ab" };
  const routes = (by: Record<string, () => Response>, seen: string[] = []) =>
    (async (u: string) => { seen.push(u); const k = Object.keys(by).find((x) => u.endsWith(x)); if (!k) throw new Error(`no route ${u}`); return by[k]!(); }) as unknown as typeof fetch;

  it("one unplaced: unplaced.json read beside the index and kept in the capture (offline answers with it)", async () => {
    const seen: string[] = [], store = mem();
    const fetchImpl = routes({ "/index.json": () => new Response(JSON.stringify({ ...FEED, unplaced: 1 })),
                               "/unplaced.json": () => new Response(JSON.stringify([ROW])) }, seen);
    const f = await httpSalmonFeed("http://x/feeds/dfo", store, fetchImpl).latest();
    expect(seen).toEqual(["http://x/feeds/dfo/index.json", "http://x/feeds/dfo/unplaced.json"]);
    expect(f?.unplacedRows).toEqual([{ fingerprint: "ab", region: "6", items: ["gnis:9999"], water: "Babine River", scope: "below the counting fence",
                                       rows: ["All | Aug 1 until further notice | No fishing for salmon"] }]);
    expect((await httpSalmonFeed("http://x", store, offline).latest())?.unplacedRows).toEqual(f?.unplacedRows);
  });

  it("zero unplaced: unplaced.json is not asked for", async () => {
    const seen: string[] = [];
    const f = await httpSalmonFeed("http://x", mem(), ok(FEED, seen)).latest();
    expect([seen, f?.unplacedRows]).toEqual([["http://x/index.json"], []]);
  });

  // MUTATION: never ask again -> the page keeps "could not be read" until DFO's next run
  it("(T1671) a failed read is asked again after two minutes: the page is told, and reads the rows", async () => {
    vi.useFakeTimers();
    const undo = setFailureSink(() => undefined);
    try {
      let down = true, told = 0;
      const seen: string[] = [];
      const fetchImpl = routes({ "/index.json": () => new Response(JSON.stringify({ ...FEED, unplaced: 1 })),
                                 "/unplaced.json": () => (down ? new Response("down", { status: 503 }) : new Response(JSON.stringify([ROW]))) }, seen);
      const feed = httpSalmonFeed("http://x", mem(), fetchImpl);
      feed.onMore!(() => { told += 1; });
      const live = withLiveSalmon({ salmon: async () => ({ handles: "x", chains: 1, payload: RELEASE as unknown as SalmonFacts["payload"], chainOf: () => 0, loaded: [] }) }, feed);
      expect(salmonFeedLine(await live.salmon())).toContain("could not be read");
      down = false;
      await vi.advanceTimersByTimeAsync(UNPLACED_RETRY_MS);
      expect([told, seen.filter((u) => u.endsWith("unplaced.json")).length]).toEqual([1, 2]);
      expect(salmonFeedLine(await live.salmon())).not.toContain("could not be read");
      await vi.advanceTimersByTimeAsync(10 * UNPLACED_RETRY_MS);
      expect(seen.length).toBe(3);
    } finally { undo(); vi.useRealTimers(); }
  });
  it("(T1671) still failing: asked at most five times for one feed", async () => {
    vi.useFakeTimers();
    const undo = setFailureSink(() => undefined);
    try {
      const seen: string[] = [];
      await httpSalmonFeed("http://x", mem(), routes({ "/index.json": () => new Response(JSON.stringify({ ...FEED, unplaced: 1 })),
        "/unplaced.json": () => new Response("down", { status: 503 }) }, seen)).latest();
      await vi.advanceTimersByTimeAsync(20 * UNPLACED_RETRY_MS);
      expect(seen.filter((u) => u.endsWith("unplaced.json")).length).toBe(5);
    } finally { undo(); vi.useRealTimers(); }
  });

  // MUTATION: write whatever is kept -> an offline start answers from the older rules
  it("(T1671) a retry still open when a newer feed is taken never puts the older one back in the capture", async () => {
    vi.useFakeTimers();
    const undo = setFailureSink(() => undefined);
    try {
      let asks = 0, end: (r: Response) => void = () => undefined;
      const store = mem(), newer = { ...FEED, at: `9${FEED.at.slice(1)}`, unplaced: 0 };
      const feed = httpSalmonFeed("http://x", store, (async (u: string) => {
        if (u.endsWith("index.json")) return new Response(JSON.stringify({ ...FEED, unplaced: 1 }));
        return ++asks === 1 ? new Response("down", { status: 503 }) : new Promise<Response>((r) => { end = r; });
      }) as typeof fetch);
      await feed.latest();
      await vi.advanceTimersByTimeAsync(UNPLACED_RETRY_MS);
      feed.offer!(JSON.stringify(newer));
      await vi.advanceTimersByTimeAsync(0);
      end(new Response(JSON.stringify([ROW])));
      await vi.advanceTimersByTimeAsync(0);
      expect([(await feed.latest())?.at, (JSON.parse(store.read()!) as { at: string }).at]).toEqual([newer.at, newer.at]);
    } finally { undo(); vi.useRealTimers(); }
  });

  it("a failed read is reported, and the card's feed line says it", async () => {
    const got: unknown[] = [];
    const undo = setFailureSink((e) => got.push(e));
    try {
      const fetchImpl = routes({ "/index.json": () => new Response(JSON.stringify({ ...FEED, unplaced: 1 })),
                                 "/unplaced.json": () => new Response("down", { status: 503 }) });
      const live = withLiveSalmon({ salmon: async () => ({ handles: "x", chains: 1, payload: RELEASE as unknown as SalmonFacts["payload"], chainOf: () => 0, loaded: [] }) },
                                  httpSalmonFeed("http://x", mem(), fetchImpl));
      const s = await live.salmon();
      expect(got.map((e) => (e as Error).message)).toEqual(["dfo unplaced.json: HTTP 503"]);
      expect(salmonFeedLine(s)).toMatch(/^Checked with DFO Oct 27, 2026, \d{1,2}:\d\d [ap]m PT \(1 DFO place not yet on the map could not be read\)$/);
    } finally { undo(); }
  });

  it("offer: a feed the update service took reads its unplaced list too", async () => {
    const seen: string[] = [];
    const src = httpSalmonFeed("http://x", mem(), routes({ "/unplaced.json": () => new Response(JSON.stringify([ROW])) }, seen));
    src.offer!(JSON.stringify({ ...FEED, unplaced: 1 }));
    expect((await src.latest())?.unplacedRows?.length).toBe(1);
    expect(seen).toEqual(["http://x/unplaced.json"]);
  });
});
