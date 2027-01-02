/**
 * T1951 — ON A WEAK LINE THE SAVED READINGS COME AFTER THREE SECONDS (Dawson 2026-12-25, isbug-r58-trip-2). The phone says it is online and nothing
 * answers: the index and then the station's file could each wait 45 s twice, with only the loading fish on the page.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GAUGE_FEED_FORMAT } from "@app/core";
import type { StationId, WaterSource } from "../index";
import { fastPorts, toKeep } from "../spots/fastFail";
import { FEED_TTL_MS, type GaugeFeed, httpFeed, SAVED_AFTER_MS } from "./http";

const T0 = Date.parse("2026-12-24T20:00:00Z"), ST = "08MH001" as StationId;
const iso = (ms: number) => new Date(ms).toISOString();
const body = (name: string, flow: number, at: number) => (name === "index.json"
  ? { format: GAUGE_FEED_FORMAT, fetchedAt: iso(at), stations: { [ST]: { percentile: 0.5, discharge: 0.5, parameter: "discharge", observedAt: iso(at) } } }
  : { format: GAUGE_FEED_FORMAT, fetchedAt: iso(at), station: ST, now: { discharge: flow, level: null, at: iso(at), percentile: 0.5, parameter: "discharge" } });

/** a feed read once on a good line; then `line` "weak" holds every request until `answer()` */
function phone(read = true) {
  const s = { line: "good" as "good" | "weak", flow: 10, asked: [] as string[], late: 0, waiting: [] as (() => void)[] };
  const feed = httpFeed("http://x/g", (async (u: string) => {
    const name = u.split("/").pop()!;
    s.asked.push(name);
    if (s.line === "weak") await new Promise<void>((r) => s.waiting.push(r));
    return { ok: true, status: 200, headers: new Headers(), json: async () => body(name, s.flow, Date.now()) };
  }) as never, { onLate: () => { s.late += 1; }, limits: { firstByteMs: 45_000, stallMs: 45_000, totalMs: 45_000 } });
  const start = read ? feed.now(ST) : Promise.resolve(null);
  const answer = async () => { s.line = "good"; s.waiting.splice(0).forEach((r) => r()); await vi.advanceTimersByTimeAsync(1); };
  return { s, feed, start, answer };
}
/** how long `p` takes on the fake clock, and its answer */
async function timed<T>(p: Promise<T>, max = 100_000): Promise<{ ms: number; v: T }> {
  const t = Date.now();
  let got: { ms: number; v: T } | null = null;
  void p.then((v) => { got = { ms: Date.now() - t, v }; });
  while (!got && Date.now() - t < max) await vi.advanceTimersByTimeAsync(100);
  if (!got) throw new Error("never answered");
  return got;
}
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(T0); });
afterEach(() => { vi.useRealTimers(); });

async function weak() {
  const p = phone();
  await vi.advanceTimersByTimeAsync(1);
  await p.start;
  vi.setSystemTime(T0 + FEED_TTL_MS + 1000);   // what was read is due again
  p.s.line = "weak";
  p.s.flow = 20;
  return p;
}

describe("a weak line", () => {
  it("hands out the saved reading after three seconds, once for the index and the station together, said as saved", async () => {
    const { feed } = await weak();
    const got = await timed(feed.now(ST));
    expect(got.ms).toBeGreaterThanOrEqual(SAVED_AFTER_MS);
    expect(got.ms).toBeLessThan(SAVED_AFTER_MS + 500);
    expect(got.v).toMatchObject({ kept: true, value: { discharge: 10 } });
    expect((await timed(feed.now(ST))).ms).toBeLessThan(500);          // and the next ask does not wait again
  });

  it("keeps asking behind it: the same request, and its answer tells the readers and replaces the saved one", async () => {
    const { s, feed, answer } = await weak();
    const before = s.asked.length;
    await timed(feed.now(ST));
    await timed(feed.now(ST));
    expect(s.asked.slice(before)).toEqual(["index.json", `${ST}.json`]);   // one request each, however often it is asked
    expect(s.late).toBe(0);
    await answer();
    expect(s.late).toBe(2);
    const now = await timed(feed.now(ST));
    expect(now.v).toMatchObject({ value: { discharge: 20 } });
    expect(now.v).not.toHaveProperty("kept");
  });

  it("a request that fails after all tells nobody, so an open page does not ask without end", async () => {
    const { s, feed } = await weak();
    await timed(feed.now(ST));
    await vi.advanceTimersByTimeAsync(200_000);
    expect(s.late).toBe(0);
  });

  // MUTATION PIN (T2211): with nothing saved the fish turned for a minute and a half, and no press could do anything about it
  it("(T2211) what hangs past three seconds can be sent again, and whoever waits gets the new one's answer", async () => {
    const { s, feed } = phone(false);
    s.line = "weak";
    expect(feed.stuck!()).toBeNull();
    const asked = feed.index();
    await vi.advanceTimersByTimeAsync(SAVED_AFTER_MS - 100);
    expect(feed.stuck!()).toBeNull();          // not yet
    await vi.advanceTimersByTimeAsync(200);
    const again = feed.stuck!()!;
    s.line = "good";
    again();
    const got = await timed(asked);
    expect([got.ms < 1000, got.v!.stations[ST]!.percentile, s.asked, feed.stuck!()]).toEqual([true, 0.5, ["index.json", "index.json"], null]);
  });

  it("with nothing saved, the request is waited for", async () => {
    const { s, feed, answer } = phone(false);
    s.line = "weak";
    const asked = feed.index();
    await vi.advanceTimersByTimeAsync(20_000);
    await answer();
    expect((await timed(asked)).v!.stations[ST]).toMatchObject({ percentile: 0.5 });
    expect(s.late).toBe(0);
  });

  it("an answer inside three seconds is the feed's own", async () => {
    const { feed, answer } = await weak();
    const asked = feed.index();
    await vi.advanceTimersByTimeAsync(SAVED_AFTER_MS - 500);
    await answer();
    expect((await timed(asked)).v!.fetchedAt).toBe(iso(T0 + FEED_TTL_MS + 1000 + SAVED_AFTER_MS - 500));
  });

  it("readings that are hours old by then say no signal, not a silent gauge (T1950)", async () => {
    const { feed } = await weak();
    vi.setSystemTime(T0 + 10 * 3_600_000);
    const got = await timed(feed.index());
    expect(got.ms).toBeLessThan(SAVED_AFTER_MS + 500);
    expect(got.v!.stations[ST]!.noSignal).toBe(iso(T0));
  });

  // a visit holds what it read for good: the saved copy of three hours ago was kept as the visit's own (review of T1951)
  for (const before of [0, 1000, 2900, 4000]) {
    it(`a visit saved ${before} ms into the wait keeps none of it, nor does a refresh; the late answer is what it takes`, async () => {
      const { feed, answer } = await weak();
      const source = { gaugeNow: (st: StationId) => feed.now(st), toKeep: () => ({ gaugeNow: (st: StationId) => feed.toKeep!().now(st) }) } as never as WaterSource;
      void feed.now(ST);
      await vi.advanceTimersByTimeAsync(before);
      const fast = fastPorts({ source, feed }, () => true);
      const index = fast.feed!.index().catch((e: Error) => e.message);
      expect((await timed(fast.source.gaugeNow(ST))).v).toBeNull();
      expect((await timed(index)).v).toBe("offline");
      const again = toKeep(source, feed as GaugeFeed), late = again.source.gaugeNow(ST), idx = again.feed.index();
      await vi.advanceTimersByTimeAsync(6000);
      await answer();
      expect((await timed(late)).v).toMatchObject({ value: { discharge: 20 } });
      expect((await timed(idx)).v!.fetchedAt).not.toBe(iso(T0));
    });
  }
});
