/** (T2165) The river lists: the shape held, the layers joined, and how such a list is counted. */
import { describe, expect, it } from "vitest";
import { FEED_FORMATS } from "./feedFormats.generated";
import type { FlowNear } from "./paint";
import { decodeRiverLists, decodeRiverPoints, layRiverLists, riversRef } from "./riverLists";
import { answering, type Contribution } from "./trust";

const H = "0123456789abcdef", SHA = "a".repeat(64);
const doc = (over: object = {}) => ({
  format: FEED_FORMATS.riverLists, section_handles: H, small_ratio: 50, texts: ["Estimated from two rivers near here.", "Model credit"],
  gauges: [["08AA001", 5000, 30, 0], ["08AA002", 100, 6, 1]], points: [["m1", 90]],
  lists: [{ g: [] }, { g: [[0, 15, 1], [1, 7.5, 0]], p: [[0, 5]], pool: 1, days: 3, change: 1, least: 0.5, pm: [12, 15, 18, 20], note: 0, credits: [1] }],
  sid: [4, 3, 1], list: [1, 0, 1], km2: [80, 10, 200], alone: [1, 0, 0], ...over,
});

describe("river lists (T2165)", () => {
  it("reads a whole file", () => {
    const r = decodeRiverLists(doc(), H);
    expect([...r.sids]).toEqual([4, 7, 8]);
    expect([...r.list]).toEqual([1, 0, 1]);
    expect(r.lists[1]).toEqual([{ station: "08AA001", areaKm2: 5000, years: 30, regulated: false, share: 15, sameRiver: true },
                                { station: "08AA002", areaKm2: 100, years: 6, regulated: true, share: 7.5, sameRiver: false }]);
    expect(r.points).toEqual([[], [{ id: "m1", areaKm2: 90, share: 5 }]]);
    expect(r.estimates[1]).toEqual({ pool: true, days: 3, change: true, least: 0.5, plusMinus: [12, 15, 18, 20], note: "Estimated from two rivers near here.", credits: ["Model credit"] });
    expect(r.estimates[0]).toEqual({ pool: false, days: 0, change: false, least: 0, plusMinus: [], note: null, credits: [] });
    // the first gauge drains 50 times the first stretch or more, and not the last's
    expect([...r.small]).toEqual([1, 0, 0]);
  });

  it.each([
    ["another format", { format: "river-lists/9" }], ["another cut of the sections", { section_handles: "ffffffffffffffff" }],
    ["a list that is not there", { list: [2, 0, 1] }], ["sections out of order", { sid: [4, 0, 1] }], ["columns of two lengths", { km2: [80, 10] }],
    ["a gauge that is not there", { lists: [{ g: [[2, 1, 0]] }], list: [0, 0, 0] }], ["a share of nothing", { lists: [{ g: [[0, 0, 0]] }], list: [0, 0, 0] }],
    ["a share over the best", { lists: [{ g: [[0, 16, 0]] }], list: [0, 0, 0] }],
    ["one gauge twice", { lists: [{ g: [[0, 1, 0], [0, 2, 0]] }], list: [0, 0, 0] }],
    ["a model alone", { lists: [{ g: [], p: [[0, 5]], pm: [9], credits: [1] }], list: [0, 0, 0] }], ["a model with no credit", { lists: [{ g: [[0, 1, 0]], p: [[0, 5]], pm: [9] }], list: [0, 0, 0] }],
    ["more days than the app shows", { lists: [{ g: [[0, 1, 0]], days: 11, pm: Array(12).fill(9) }], list: [0, 0, 0] }], ["a list that does not say how far off it is", { lists: [{ g: [[0, 1, 0]], days: 2, pm: [null, 10] }], list: [0, 0, 0] }],
    ["a model's place with no word on how far off it is", { lists: [{ g: [[0, 1, 0]], p: [[0, 5]], pm: [null], credits: [1] }], list: [0, 0, 0] }],
    ["a model that could crowd out the gauges", { points: Array.from({ length: 8 }, (_, i) => [`p${i}`, 90]), lists: [{ g: [[0, 1, 0]], p: Array.from({ length: 8 }, (_, i) => [i, 15]), pm: [9], credits: [1] }], list: [0, 0, 0] }],
    ["a key of a later app, in a list", { lists: [{ g: [[0, 1, 0]], pm: [null], not_in_winter: 1 }], list: [0, 0, 0] }], ["a key of a later app, in the file", { seasons: [] }],
    ["a day that is no number", { lists: [{ g: [[0, 1, 0]], days: "3" }], list: [0, 0, 0] }],
  ])("refuses %s", (_what, over) => { expect(() => decodeRiverLists(doc(over), H)).toThrow(/^river lists: /); });

  it("the index names it, or nothing, or something newer", () => {
    const f = { url: "rivers/abc.json", bytes: 10, sha256: SHA }, r = { format: FEED_FORMATS.riverLists, section_handles: H, lists: f };
    expect(riversRef({ stations: {} }, H)).toBeNull();
    // several, for apps and releases of several ages: the first this app can use, and none is no failure
    const others = [{ ...r, format: "river-lists/2", lists: 7 }, { ...r, section_handles: "ffffffffffffffff" }, "later"];
    expect(riversRef({ rivers: others }, H)).toBeNull();
    expect(() => riversRef({ rivers: r }, H)).toThrow("no list");
    expect(riversRef({ rivers: [...others, r] }, H)).toEqual({ section_handles: H, lists: f, points: null });
    for (const url of ["https://elsewhere.example/a.json", "../a.json", "/a.json", "a/b/c.json", "a.js"]) expect(() => riversRef({ rivers: [{ ...r, lists: { ...f, url } }] }, H)).toThrow("url");
  });

  it("laid over the release's: its stretches win, every other keeps its row", () => {
    const own: FlowNear = { lists: [[], [{ station: "08ZZ001", areaKm2: 9, years: 20, regulated: false, sameRiver: true, share: 15 }]],
      sids: Uint32Array.of(2, 7, 9), list: Uint32Array.of(1, 1, 0), areaKm2: Float64Array.of(1, 2, 3), alone: Uint8Array.of(0, 1, 0), small: Uint32Array.of(1, 1, 0) };
    const r = layRiverLists(own, decodeRiverLists(doc(), H));
    expect([...r.sids]).toEqual([2, 4, 7, 8, 9]);
    expect([...r.list]).toEqual([1, 3, 2, 3, 0]);
    expect([...r.areaKm2]).toEqual([1, 80, 10, 200, 3]);
    expect([...r.alone]).toEqual([0, 1, 0, 0, 0]);
    expect([...r.small]).toEqual([1, 1, 0, 0, 0]);
    expect(r.lists.map((l) => l.map((m) => m.station))).toEqual([[], ["08ZZ001"], [], ["08AA001", "08AA002"]]);
    expect(r.estimates.map((e) => e?.days)).toEqual([undefined, undefined, 0, 3]);
    expect(layRiverLists(null, r)).toBe(r);
  });

  it("the points: ranks are ranks, and each says when it is for", () => {
    const p = { format: FEED_FORMATS.riverPoints, fetchedAt: "2026-12-31T10:00:00Z", points: { m1: { at: "2026-12-31T09:00:00Z", now: 0.4, ahead: { "1": 0.6 } } } };
    expect(decodeRiverPoints(p).stations).toEqual({ m1: { percentile: null, observedAt: "2026-12-31T09:00:00Z", discharge: 0.4, ahead: { "1": { discharge: 0.6 } } } });
    expect(() => decodeRiverPoints({ ...p, points: { m1: { at: "2026-12-31T09:00:00Z", now: 40 } } })).toThrow("point m1 now is 40");
    expect(() => decodeRiverPoints({ ...p, points: { m1: { now: 0.4 } } })).toThrow("point m1 at");
  });
});

describe("how such a list is counted", () => {
  const c = (percentile: number, near: number, over: Partial<Contribution> = {}): Contribution => ({ percentile, near, role: "up", areaKm2: 100, years: 20, sameRiver: false, ...over });
  const said = (cs: Contribution[], rule?: Parameters<typeof answering>[2]) => answering(100, cs, rule).answer;
  const mix = [c(0.2, 1, { sameRiver: true }), c(0.8, 1)];

  it("pooled: the gauge on the same river no longer speaks alone", () => {
    expect(said(mix)).toMatchObject({ ok: true, value: { percentile: 0.2, donors: 1 } });
    expect(said(mix, { pool: true, whole: 2, least: 0, plusMinus: null })).toMatchObject({ ok: true, value: { percentile: 0.5, donors: 2 } });
  });
  it("says how far off it is where the list does", () => {
    const whole = said(mix, { pool: true, whole: 2, least: 0, plusMinus: 3 }), part = said(mix, { pool: true, whole: 3, least: 0, plusMinus: 3 }), usual = said(mix);
    expect(whole).toMatchObject({ ok: true, value: { plusMinus: 3 } });
    // that was found with the whole list: with part of it silent it is never better than the usual
    expect(part.ok && usual.ok && part.value.plusMinus).toBe(usual.ok && usual.value.plusMinus);
    expect(said(mix, { pool: true, whole: 3, least: 0, plusMinus: 60 })).toMatchObject({ ok: true, value: { plusMinus: 60 } });
  });
  it("says nothing while too little of it reports", () => {
    expect(said(mix, { pool: true, whole: 4, least: 2.1, plusMinus: null })).toEqual({ ok: false, why: "too-uncertain" });
    expect(said(mix, { pool: true, whole: 4, least: 2, plusMinus: null })).toMatchObject({ ok: true });
  });
  it("a model's place counts, is no gauge, and never answers alone", () => {
    expect(said([c(0.2, 1), c(0.8, 1, { point: true })])).toMatchObject({ ok: true, value: { percentile: 0.5, donors: 1 } });
    expect(said([c(0.8, 1, { point: true })])).toEqual({ ok: false, why: "no-record" });
  });
});
