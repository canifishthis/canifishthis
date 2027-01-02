/** With no signal a saved copy answers for a gauge; the moment the device is back online its readers ask again, and a try that fails is not the last. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { GAUGE_FEED_FORMAT } from "@app/core";
import { httpFeed, type StationId } from "@app/data";
import { useGaugesBackOnline } from "./backOnline";
import { feedMoved, resetFeedVersions } from "./feedVersion";
import { clearAnswers } from "./answers";
import { useStationReading } from "./hooks/gauge";
import type { OnlineLike } from "./spots";

const T0 = Date.parse("2026-12-24T20:00:00Z"), ST = "08MH001" as StationId;
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(T0); clearAnswers(); resetFeedVersions(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

function phone() {
  const s = { online: true, works: true, hangs: false, flow: 10, asked: 0 }, subs = new Set<(on: boolean) => void>();
  const net: OnlineLike = { online: () => s.online, subscribe: (f) => { subs.add(f); return () => { subs.delete(f); }; } };
  const week = { file: null as unknown };
  const at = () => new Date(Date.now()).toISOString();
  const feed = httpFeed("http://x/g", (async (u: string, o?: { signal?: AbortSignal }) => {
    if (s.hangs) return new Promise((_, no) => { o?.signal?.addEventListener("abort", () => { no(Object.assign(new Error("Aborted"), { name: "AbortError" })); }); });
    if (!s.works) throw new TypeError("Network request failed");
    if (!u.endsWith("index.json")) s.asked += 1;
    return { ok: true, status: 200, headers: new Headers(), json: async () => (u.endsWith("index.json")
      ? { format: GAUGE_FEED_FORMAT, fetchedAt: at(), stations: { [ST]: { percentile: 0.5, discharge: 0.5, parameter: "discharge", observedAt: at() } } }
      : { format: GAUGE_FEED_FORMAT, fetchedAt: at(), station: ST, now: { discharge: s.flow, level: null, at: at(), percentile: 0.5, parameter: "discharge" } }) };
  }) as never, { indexHeld: true, online: () => s.online, onLate: () => feedMoved("gauges"),
    history: { ready: async () => {}, index: () => null, noteIndex: () => {}, noteFile: (_: string, f: object) => { week.file = { ...f, kept: true }; }, file: () => week.file } as never });
  const source = { gaugeNow: (st: StationId) => feed.now(st) } as never;
  function Page() {
    useGaugesBackOnline(net, feed);
    const r = useStationReading(source, ST);
    return <p data-testid="flow">{r.value ? `${r.value.discharge}` : "none"}</p>;
  }
  return { s, feed, Page, signal: (on: boolean) => act(async () => { s.online = on; subs.forEach((f) => f(on)); }) };
}
const flow = () => screen.getByTestId("flow").textContent;

/** the page open past the 5 minutes a reading is kept, with no signal */
async function away() {
  const p = phone();
  render(<p.Page />);
  await tick(10);
  await p.signal(false);
  p.s.flow = 20;
  await tick(6 * 60_000);
  expect([flow(), p.s.asked]).toEqual(["10", 1]);
  return p;
}

it("back online: the reading is asked for at once, not at the page's next 5-minute beat", async () => {
  const p = await away();
  await p.signal(true);
  await tick(1_000);
  expect([flow(), p.s.asked]).toEqual(["20", 2]);
  await tick(60_000);
  expect(p.s.asked).toBe(2);   // answered: the later tries ask nothing
});

it("a line that carries nothing yet: asked again a little later", async () => {
  const p = await away();
  p.s.works = false;
  await p.signal(true);
  await tick(1_500);
  expect(flow()).toBe("10");
  p.s.works = true;
  await tick(40_000);
  expect(flow()).toBe("20");
});

it("a line that hangs after it says connected: asked again once the hung request has given up", async () => {
  const p = await away();
  p.s.hangs = true;
  await p.signal(true);
  await tick(95_000);
  p.s.hangs = false;
  expect(flow()).toBe("10");
  await tick(30_000);
  expect(flow()).toBe("20");
});

it("the phone never said offline, but nothing came through: the update service's next answer brings the reading", async () => {
  const p = phone();
  render(<p.Page />);
  await tick(10);
  p.s.works = false;
  p.s.flow = 20;
  await tick(6 * 60_000);
  p.s.works = true;
  expect(flow()).toBe("10");
  await act(async () => { p.feed.asked!(true); });
  await tick(100);
  expect(flow()).toBe("20");
});

it("with no signal lost, coming online asks nothing", async () => {
  const p = phone();
  render(<p.Page />);
  await tick(10);
  await p.signal(false);
  await p.signal(true);
  await tick(60_000);
  expect(p.s.asked).toBe(1);
});
