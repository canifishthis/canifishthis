/**
 * (T2143) THE GAUGES NEARBY answer Flow today and nothing else: the weights the past was tested with, the same number on the sheet and the
 * map, Level left to the panel, a day ahead refused, and "no gauge" said only where the release says so.
 */
import { describe, expect, it } from "vitest";
import type { Panel, PanelMember, StationId } from "./index";
import { answerFrom, belowDam, panelFor, panelStanding, panelStations, usualShares } from "./panel";
import { buildStandingClasses, leadOver, speakerFit, speakerFor, speaks } from "./standing";
import { capturePanelOnDay, panelOfAnswer, pendingPanel } from "./spots/dayFlow";
import { panelAtHour } from "./spots/hourFlow";
import { placesOf, routesOf } from "./sql/shared";
import type { WaterSource } from "./index";

const st = (s: string) => s as StationId;
const near = (s: string, share: number, o: Partial<PanelMember> = {}): PanelMember =>
  ({ station: st(s), role: "up", areaKm2: 100, years: { discharge: 30, level: 0 }, regulated: false, sameRiver: false, near: share, ...o });
const own = (s: string, areaKm2 = 5200): PanelMember =>
  ({ station: st(s), role: "down", areaKm2, years: { discharge: 30, level: 30 }, regulated: false, sameRiver: false });
const both = (p: number) => ({ percentile: p, parameter: "discharge" as const, discharge: p, level: p, change: { ratio: 2 }, p10: p });
const feed = (o: Record<string, number>) => ({ stations: Object.fromEntries(Object.entries(o).map(([k, p]) => [k, both(p)])) }) as never;

const PANEL: Panel = { areaKm2: 100, members: [own("BIG")], near: { members: [near("A", 1), near("B", 0.5), near("C", 0.5)], alone: true } };

describe("flow from the gauges nearby", () => {
  it("is the plain mean by share, and the map's number is the sheet's", () => {
    const idx = feed({ A: 0.2, B: 0.6, C: 0.8, BIG: 0.99 }), got = answerFrom(PANEL, idx);
    expect(got.answer.ok && got.answer.value.percentile).toBeCloseTo((0.2 + 0.3 + 0.4) / 2, 12);
    expect(panelStanding(PANEL, idx, "discharge", 0)).toBeCloseTo(0.45, 12);
    expect(got.rows.map((r) => [r.station, Number(r.weight.toFixed(3))])).toEqual([["A", 0.5], ["B", 0.25], ["C", 0.25]]);
    expect(got.alone).toBe(true);
  });

  it("does not refuse gauges that are far apart: the test did not", () => {
    expect(answerFrom(PANEL, feed({ A: 0.02, B: 0.98, C: 0.98 })).answer.ok).toBe(true);
  });

  it("a silent gauge leaves its share to the others; with none reporting there is no answer", () => {
    const some = answerFrom(PANEL, feed({ B: 0.6 }));
    expect(some.answer.ok && some.answer.value.percentile).toBeCloseTo(0.6, 12);
    expect(answerFrom(PANEL, feed({ BIG: 0.5 })).answer).toEqual({ ok: false, why: "no-record" });
  });

  it("while a gauge of the same river reports, only that river speaks", () => {
    const p: Panel = { areaKm2: 100, members: [], near: { members: [near("A", 1), near("R", 0.1, { sameRiver: true })] } };
    const said = (o: Record<string, number>) => { const a = answerFrom(p, feed(o)).answer; return a.ok ? a.value.percentile : a.why; };
    expect(said({ A: 0.9, R: 0.2 })).toBeCloseTo(0.2, 12);
    expect(said({ A: 0.9 })).toBeCloseTo(0.9, 12);
  });

  it("counts the best eight", () => {
    const members = Array.from({ length: 10 }, (_, i) => near(`G${i}`, (i + 1) / 10));
    const got = answerFrom({ areaKm2: 100, members: [], near: { members } }, feed(Object.fromEntries(members.map((m, i) => [m.station, i < 2 ? 1 : 0.5]))));
    expect(got.answer.ok && [got.answer.value.percentile, got.answer.value.donors]).toEqual([0.5, 8]);
    expect([...usualShares({ areaKm2: 100, members: [], near: { members } }).keys()]).not.toContain("G0");
  });
});

describe("nothing else changes", () => {
  const idx = feed({ A: 0.2, B: 0.6, C: 0.8, BIG: 0.99 });
  it("Level stays with the panel's own gauges", () => {
    const { near: _n, ...before } = PANEL;
    expect(answerFrom(PANEL, idx, "level")).toEqual(answerFrom(before, idx, "level"));
    expect(panelStanding(PANEL, idx, "level", 0)).toEqual(panelStanding(before, idx, "level", 0));
  });

  it("a panel with no list is the same object, asked either way", () => {
    const { near: _n, ...before } = PANEL;
    expect(panelFor(before, "discharge")).toBe(before);
  });

  it.each([1, "change"] as const)("a day ahead (%s) is refused, and the map paints nothing", (h) => {
    expect(answerFrom(PANEL, idx, "discharge", h).answer.ok).toBe(false);
    expect(panelStanding(PANEL, idx, "discharge", h)).toBeNull();
  });

  it("below a big dam: no flow answer, unpainted, and never the unfit gauge", () => {
    const dammed: Panel = { areaKm2: 90_000, members: [own("BIG")], near: { members: [] } };
    // (T2216) nor in level: another river says nothing of this one, whatever is asked, and no signal is not the reason
    for (const q of ["discharge", "level"] as const) {
      expect(answerFrom(dammed, idx, q).answer).toEqual({ ok: false, why: "below-dam" });
      expect(answerFrom(dammed, null, q).answer).toEqual({ ok: false, why: "below-dam" });
      expect(panelStanding(dammed, idx, q, 0)).toBeNull();
    }
    expect(panelStations(dammed)).toEqual([]);
    expect(speakerFit(speakerFor(dammed, undefined))).toBe("none");
  });

  it("(T2216) below a big dam the river's own level gauge still answers Level", () => {
    const mixed: Panel = { areaKm2: 5000, members: [{ ...own("MINE"), sameRiver: true }, own("BIG")], near: { members: [] } };
    const got = feed({ MINE: 0.2, BIG: 0.9 });
    expect(answerFrom(mixed, got).answer).toEqual({ ok: false, why: "below-dam" });
    expect(answerFrom(mixed, got, "level").rows.map((r) => r.station)).toEqual(["MINE"]);
    expect(panelStations(mixed)).toEqual(["MINE"]);
    // silent, as the Kootenay's at Corra Linn: the dam is the reason, and the map is grey
    expect(answerFrom(mixed, feed({ BIG: 0.9 }), "level").answer).toEqual({ ok: false, why: "below-dam" });
    expect(panelStanding(mixed, feed({ BIG: 0.9 }), "level", 0)).toBeNull();
  });

  it("(T2216) a feed's model points still speak where the list has no gauge", () => {
    expect(belowDam({ areaKm2: 1, members: [], near: { members: [], points: [{ id: "p", areaKm2: 1, near: 1 }] } })).toBe(false);
  });

  it("a visit keeps the gauges that answer flow", () => {
    expect(pendingPanel(PANEL, "2026-12-29").panelDay).toMatchObject({ members: { alone: true, members: [{ station: "A" }, { station: "B" }, { station: "C" }] } });
    expect(pendingPanel({ areaKm2: 1, members: [own("BIG")], near: { members: [] } }, "2026-12-29")).toEqual({ panel: null });
  });
});

describe("the map's classes", () => {
  it("one per list and own panel; a list alone is one class whatever the size", () => {
    const a = PANEL.near!, b = { members: [near("Z", 1)] };
    const c = buildStandingClasses("r-test", [
      { sid: 1, panel: -1, areaKm2: 10, near: a }, { sid: 2, panel: -1, areaKm2: 90, near: a }, { sid: 3, panel: 4, areaKm2: 10, near: a },
      { sid: 4, panel: 4, areaKm2: 10 }, { sid: 5, panel: -1, areaKm2: 10, near: b }], new Map([[4, [own("BIG")]]]), new Map(), new Map());
    const at = [1, 2, 3, 4, 5].map((s) => c.classOf(s as never));
    expect(at[0]).toBe(at[1]);
    expect(new Set(at).size).toBe(4);
  });
});

describe("the sheet, where no gauge nearby has a flow", () => {
  const lead = (p: Panel, o: Record<string, number>, want: "discharge" | "level" = "discharge") => {
    const idx = feed(o), rows = { discharge: answerFrom(p, idx).rows, level: answerFrom(p, idx, "level").rows };
    return leadOver(speakerFor(p, undefined), rows, null, want).ranked;
  };
  const dammed: Panel = { areaKm2: 100, members: [own("BIG")], near: { members: [] } };
  it("the gauge that does not fit never comes back through its level unasked", () => {
    expect(lead(dammed, { BIG: 0.95 })).toBe("discharge");
    expect(lead(PANEL, { BIG: 0.95 })).toBe("discharge");
    expect(lead({ areaKm2: 100, members: [own("BIG")] }, {})).toBe("discharge");
  });
  it("the box opens on no gauge below a big dam, and on one nearby with no signal", () => {
    const box = (p: Panel, want: "discharge" | "level") => leadOver(speakerFor(p, undefined), { discharge: [], level: answerFrom(p, feed({ BIG: 0.95 }), "level").rows }, null, want).lead;
    expect([box(dammed, "discharge"), box(PANEL, "discharge"), box(dammed, "level")]).toEqual([null, "A", null]);
  });
  it("Level asked for is still its answer", () => {
    expect(lead(PANEL, { BIG: 0.95 }, "level")).toBe("level");
  });
  it("a stream with only gauges nearby has a speaker, and each of them may be picked", () => {
    const sp = speakerFor({ areaKm2: 100, members: [], near: PANEL.near! }, undefined);
    expect([speakerFit(sp), speaks(sp, st("B")), speaks(sp, st("X"))]).toEqual(["fits", true, false]);
  });
});

describe("a saved visit", () => {
  const BAND = [10, 20, 40, 80, 120], day = "2025-11-20", at = Date.parse("2026-12-23T08:00:00-08:00");
  const flows: Record<string, number> = { A: 20, B: 80, C: 80, BIG: 120 };
  const asked: string[] = [];
  const source = {
    gaugeParameters: async () => ["discharge"], gaugeNow: async () => ({ fetchedAt: at, value: { discharge: 1, level: null, parameter: "discharge", percentile: 0.5, at: new Date(at).toISOString() } }),
    gaugeSeries: async (g: string, span: string) => (asked.push(g), { fetchedAt: at, value: span === "year"
      ? { from: "2026-01-01", parameter: "discharge", at: [], values: Array(366).fill(30), band: Array(366).fill(BAND), priorYears: [] }
      : { parameter: "discharge", at: [new Date(at).toISOString()], values: [flows[g]], band: [], priorYears: [] } }),
  } as unknown as WaterSource;
  const ports = (out: boolean) => ({ source, hydat: { day: async (g: string) => (out ? { kind: "day" as const, discharge: flows[g]!, level: null } : { kind: "none" as const }) } });

  it("of an earlier day reads the gauges nearby, and weighs them the same when it is read again", async () => {
    const got = (await capturePanelOnDay(PANEL, day, ports(true))).panel!;
    expect(got.rows.map((r) => [r.station, r.weight, r.near])).toEqual([["A", 0.5, 1], ["B", 0.25, 0.5], ["C", 0.25, 0.5]]);
    expect(got.alone).toBe(true);
    const again = (await capturePanelOnDay(panelOfAnswer(got), day, ports(true))).panel!;
    expect(again).toEqual(got);
  });

  it("with the record not out yet keeps those gauges to ask again, never the unfit one", async () => {
    const got = await capturePanelOnDay(PANEL, new Date(Date.now() - 40 * 86_400_000).toISOString().slice(0, 10), ports(false));
    expect(JSON.stringify(got)).not.toMatch(/BIG/);
    expect(JSON.stringify(got)).toMatch(/"station":"A"/);
  });

  it("of an hour ago asks the gauges nearby, never the unfit one", async () => {
    asked.length = 0;
    await panelAtHour(PANEL, source, at);
    expect([...new Set(asked)].sort()).toEqual(["A", "B", "C"]);
  });
});

describe("the way to a gauge nearby (routesOf)", () => {
  // 1 -> 2 -> 3; 9 is on another river
  const down = async (f: number) => ({ 1: 2, 2: 3 } as Record<number, number>)[f] ?? null;
  const places = placesOf([{ station: "LOW", name: "Low", sid: 3, lon: -122, lat: 49 }, { station: "TOP", name: "Top", sid: 1, lon: -122, lat: 49 }, { station: "FAR", name: "Far", sid: 9, lon: -121, lat: 49 }]);
  it("on this river: up or down as it really stands; on another: no way", async () => {
    const got = await routesOf(2 as never, [near("LOW", 1, { sameRiver: true }), near("TOP", 1, { sameRiver: true }), near("FAR", 1)], places, down as never);
    expect(got.map((r) => [r.station, r.role, r.path])).toEqual([["LOW", "down", [2, 3]], ["TOP", "up", [2, 1]], ["FAR", "up", []]]);
  });
});
