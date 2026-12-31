/** (T2165) The river lists of the gauge feed: taken at a start, fetched behind, and nothing at all while the index names none. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { setFailureSink } from "@app/core";
import { answerFrom, panelStanding } from "../panel";
import { openMiniRelease } from "../sql/drivers/releaseDir";
import { makeReleaseSource } from "../release/source";
import { sha256Hex } from "../sha256";
import type { Panel, SectionId, StationId } from "../types";
import { httpFeed } from "./http";
import { httpRivers, type RiverStore } from "./rivers";

const BASE = "https://feed.example/live", H = "0123456789abcdef", NOW = Date.parse("2026-12-31T18:00:00Z"), AT = "2026-12-31T17:30:00Z";
const enc = new TextEncoder();
const lists = (over: object = {}) => ({ format: "river-lists/1", section_handles: H, small_ratio: 50, texts: ["Estimated from rivers near here.", "Model credit"],
  gauges: [["08AA001", 100, 30, 0], ["08AA002", 100, 6, 0]], points: [["m1", 100]],
  lists: [{ g: [[0, 7.5, 1], [1, 7.5, 0]], p: [[0, 15]], pool: 1, days: 2, pm: [12, 18], note: 0, credits: [1] }], sid: [7], list: [0], km2: [100], alone: [1], ...over });
const points = (now: number) => ({ format: "river-points/1", fetchedAt: AT, points: { m1: { at: AT, now, ahead: { "1": 0.9 } } } });

async function origin() {
  const files = new Map<string, string>(), asked: string[] = [];
  const file = async (name: string, doc: unknown) => {
    const text = JSON.stringify(doc);
    files.set(`${BASE}/${name}`, text);
    return { url: name, bytes: enc.encode(text).length, sha256: await sha256Hex(enc.encode(text)) };
  };
  const fetchImpl = (async (url: string) => {
    asked.push(String(url).slice(BASE.length + 1));
    const t = files.get(String(url));
    return t === undefined ? new Response("", { status: 404 }) : new Response(t);
  }) as unknown as typeof fetch;
  return { file, fetchImpl, asked, index: (rivers?: unknown) => ({ format: "gauge-feed/1", minAppVersion: "0.0.0", fetchedAt: AT, ...(rivers ? { rivers } : {}),
    stations: { "08AA001": { percentile: 0.2, discharge: 0.2, observedAt: AT, ahead: { "1": { discharge: 0.4 }, "3": { discharge: 0.4 } } } } }) };
}
function memory(text: string | null = null): RiverStore & { text: string | null; writes: number } {
  const s = { text, writes: 0, read: async () => s.text, write: async (t: string) => { s.text = t; s.writes++; } };
  return s;
}
const settled = () => new Promise((r) => { setTimeout(r, 30); });
const ref = (l: unknown, p?: unknown, handles = H) => ({ format: "river-lists/1", section_handles: handles, lists: l, ...(p ? { points: p } : {}) });

const said: unknown[] = [];
const quiet = () => { said.length = 0; setFailureSink((e) => { said.push(e); }); };
afterEach(() => { setFailureSink(null); vi.useRealTimers(); });

describe("the river lists of the feed (T2165)", () => {
  it("an index that names none: nothing is asked for, kept or answered", async () => {
    quiet();
    const o = await origin(), s = memory(), r = httpRivers(BASE, s, o.fetchImpl);
    r.note(o.index());
    expect(await r.lists(H)).toBeNull();
    r.note(o.index());
    await settled();
    expect([o.asked, s.writes, r.points(), said]).toEqual([[], 0, null, []]);
  });

  it("a new file is used from the next start, and goes at the start after the index stops naming it", async () => {
    quiet();
    const o = await origin(), s = memory(), f = await o.file("rivers/a.json", lists()), first = httpRivers(BASE, s, o.fetchImpl);
    expect(await first.lists(H)).toBeNull();
    first.note(o.index(ref(f)));
    await settled();
    expect(await first.lists(H)).toBeNull();
    const second = httpRivers(BASE, s, o.fetchImpl);
    expect([...(await second.lists(H))!.sids]).toEqual([7]);
    second.note(o.index(ref(f)));
    await settled();
    expect(o.asked).toEqual(["rivers/a.json"]);       // the file it holds is not asked for again
    second.note(o.index());
    await settled();
    expect(await second.lists(H)).not.toBeNull();     // the same answer while the app runs
    expect(await httpRivers(BASE, s, o.fetchImpl).lists(H)).toBeNull();
    expect(said).toEqual([]);
  });

  it("made for other sections: not fetched, and what is kept for the ones in use stays", async () => {
    quiet();
    const o = await origin(), s = memory(JSON.stringify({ sha256: "x", doc: lists() })), r = httpRivers(BASE, s, o.fetchImpl);
    expect(await r.lists(H)).not.toBeNull();
    r.note(o.index(ref(await o.file("b.json", lists()), undefined, "ffffffffffffffff")));
    await settled();
    expect([o.asked, s.writes]).toEqual([[], 0]);
    expect(await httpRivers(BASE, s, o.fetchImpl).lists("ffffffffffffffff")).toBeNull();
    expect(said).toEqual([]);
  });

  it("a file that is broken, or not the one named, is reported once and never kept", async () => {
    quiet();
    const o = await origin(), s = memory(), r = httpRivers(BASE, s, o.fetchImpl, { sleep: async () => {} });
    await r.lists(H);
    const f = await o.file("rivers/a.json", lists({ list: [4] }));
    for (let i = 0; i < 3; i++) { r.note(o.index(ref(f))); await settled(); }
    expect(said).toHaveLength(1);
    r.note(o.index(ref({ ...(await o.file("rivers/c.json", lists())), sha256: "b".repeat(64) })));
    await settled();
    expect(said).toHaveLength(2);
    expect(s.writes).toBe(0);
  });

  it("a kept file that cannot be read is reported, and the app goes on without", async () => {
    quiet();
    expect(await httpRivers(BASE, memory("{"), (await origin()).fetchImpl).lists(H)).toBeNull();
    expect(said).toHaveLength(1);
  });

  it("the points: read only while lists are in use, laid beside the index, and told when they come", async () => {
    quiet();
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    const o = await origin(), s = memory(JSON.stringify({ sha256: "x", doc: lists() })), moved = vi.fn();
    const r = httpRivers(BASE, s, o.fetchImpl, { onPoints: moved });
    const f = httpFeed(BASE, o.fetchImpl, { rivers: r });
    await o.file("index.json", o.index(ref({ ...(await o.file("rivers/l.json", lists())), sha256: "c".repeat(64) }, await o.file("rivers/p.json", points(0.8)))));
    await r.lists(H);
    expect((await f.index())!.points).toBeUndefined();   // never waited for
    await settled();
    expect(moved).toHaveBeenCalledTimes(1);
    const i = (await f.index())!;
    expect(i.points).toMatchObject({ m1: { discharge: 0.8, ahead: { "1": { discharge: 0.9 } } } });
    expect(await f.index()).toBe(i);
    expect(Object.keys(i.stations)).toEqual(["08AA001"]);   // a model's place is no gauge
  });
});

describe("a stretch answered by a list of the feed", () => {
  const st = (s: string) => s as StationId;
  const member = (s: string) => ({ station: st(s), role: "up" as const, areaKm2: 100, years: { discharge: 30, level: 0 }, regulated: false, sameRiver: s === "08AA001", near: 1 });
  const estimate = { pool: true, days: 2, change: false, least: 0, plusMinus: [12, 18], note: "Estimated from rivers near here.", credits: ["Model credit"] };
  const panel = (over: object = {}): Panel => ({ areaKm2: 100, members: [], near: { members: [member("08AA001"), member("08AA002")], points: [{ id: "m1", areaKm2: 100, near: 2 }], estimate: { ...estimate, ...over } } });
  const day = { "1": { discharge: 0.4 }, "3": { discharge: 0.4 } };
  const idx = { stations: { "08AA001": { percentile: 0.2, discharge: 0.2, ahead: day }, "08AA002": { percentile: 0.6, discharge: 0.6 } }, points: { m1: { percentile: null, discharge: 0.8, ahead: { "1": { discharge: 0.9 } } } } };

  it("the gauges and the model count by their shares; the model is no row, and is credited", () => {
    const a = answerFrom(panel(), idx, "discharge", 0);
    expect(a.answer).toMatchObject({ ok: true, value: { percentile: expect.closeTo(0.6, 9), plusMinus: 12, donors: 2 } });
    expect(a.rows.map((r) => [r.station, r.weight])).toEqual([["08AA001", 0.25], ["08AA002", 0.25]]);
    expect(a.basis).toEqual({ note: "Estimated from rivers near here.", credits: ["Model credit"] });
    expect(panelStanding(panel(), idx, "discharge", 0)).toBeCloseTo(0.6);
  });
  it("without the model's word the gauges answer, and it is not credited", () => {
    const a = answerFrom(panel(), { stations: idx.stations }, "discharge", 0);
    expect(a.answer).toMatchObject({ ok: true, value: { donors: 2 } });
    expect(a.rows.map((r) => r.weight)).toEqual([0.5, 0.5]);
    expect(a.basis?.credits).toEqual([]);
  });
  it("a day ahead: as far as the list says, and no further", () => {
    expect(panelStanding(panel(), idx, "discharge", 1)).toBeCloseTo((0.4 + 2 * 0.9) / 3);
    expect(answerFrom(panel(), idx, "discharge", 1).answer).toMatchObject({ ok: true, value: { plusMinus: 18 } });
    expect(panelStanding(panel(), idx, "discharge", 2)).toBeNull();    // no gauge of it has that day
    expect(panelStanding(panel(), idx, "discharge", 3)).toBeNull();    // past `days`, though a gauge has it
    expect(answerFrom(panel(), idx, "discharge", 3).answer).toEqual({ ok: false, why: "forecast-elsewhere" });
  });
  it("too little of the list reporting: nothing", () => {
    expect(answerFrom(panel({ least: 0.8 }), { stations: idx.stations }, "discharge", 0).answer).toEqual({ ok: false, why: "too-uncertain" });
    expect(panelStanding(panel({ least: 0.8 }), idx, "discharge", 0)).toBeCloseTo(0.6);
  });
  it("Level is never answered by it", () => {
    expect(answerFrom(panel(), idx, "level", 0).answer.ok).toBe(false);
  });
});

describe("laid over a release", () => {
  it("the sheet and the map take the feed's list for its stretch, and the release's for every other", async () => {
    const plain = openMiniRelease(), f = (await plain.flowNear())!, all = Array.from(f.sids) as SectionId[], sid = Number(all[0]);
    const doc = lists({ section_handles: plain.handles, sid: [sid] });
    const rivers = httpRivers(BASE, memory(JSON.stringify({ sha256: "x", doc })), (await origin()).fetchImpl);
    const s = makeReleaseSource(openMiniRelease({ rivers })), got = await s.panelsFor(all), was = await makeReleaseSource(plain).panelsFor(all), c = await s.standingClasses();
    expect(got.get(all[0]!)!.near).toMatchObject({ members: [{ station: "08AA001" }, { station: "08AA002" }], points: [{ id: "m1", near: 1 }], alone: true, estimate: { days: 2 } });
    for (const x of all) {
      const k = c.classes[c.classOf(Number(x))!]!;
      expect(k.kind === "panel" && k.panel.near).toEqual(got.get(x)!.near);
      if (x !== all[0]) expect(got.get(x)).toEqual(was.get(x));
    }
  });
});
