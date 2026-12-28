/**
 * SILENT MEMBERS ARE HIDDEN, AND NAMED (owner 2026-10-22: "yes they should be hidden but mentioned with a last data
 * time"). A panel holds up to eight members per quantity; one with no reading at the horizon is not a row in the gauge
 * table and not a pin on its route map. One line under the table names them, each with its last data time.
 *
 * Whole values (AGENTS 33): the rows, pins, routes and keys are compared as whole lists, the line as its whole string,
 * in a fixed zone against a fixed day.
 */
import { CONDITIONS_WORDS } from "@app/core";
import { describe, expect, it } from "vitest";
import type { DonorRow, Panel, PanelAnswer } from "@app/data";
import { answerFrom, donorView, quietHead, withLastReports } from "./panel";

const PANEL: Panel = { areaKm2: 50, members: [
  { station: "LEAD" as never, role: "up", areaKm2: 60, years: { discharge: 40, level: 40 }, regulated: false, sameRiver: true },
  { station: "STALE" as never, role: "up", areaKm2: 55, years: { discharge: 30, level: 30 }, regulated: false, sameRiver: true },
  { station: "SECOND" as never, role: "down", areaKm2: 52, years: { discharge: 30, level: 30 }, regulated: false, sameRiver: true },
  { station: "COAL" as never, role: "up", areaKm2: 58, years: { discharge: 30, level: 30 }, regulated: false, sameRiver: true },
  { station: "RANKLESS" as never, role: "down", areaKm2: 51, years: { discharge: 30, level: 30 }, regulated: false, sameRiver: true },
  { station: "GONE" as never, role: "up", areaKm2: 57, years: { discharge: 30, level: 30 }, regulated: false, sameRiver: true },
] };

// LEAD and SECOND read; RANKLESS reports with nothing to rank; STALE last spoke on the 14th; COAL is not on ECCC's
// real-time list; GONE is not in the index at all.
const INDEX = {
  listed: ["LEAD", "STALE", "SECOND", "RANKLESS", "GONE"],
  stations: {
    LEAD: { percentile: 0.2, parameter: "discharge" as const, discharge: 0.2, observedAt: "2026-10-20T20:30:00-08:00" },
    SECOND: { percentile: 0.3, parameter: "discharge" as const, discharge: 0.3, observedAt: "2026-10-20T20:00:00-08:00" },
    STALE: { percentile: null, parameter: "discharge" as const, observedAt: "2026-10-14T08:00:00-08:00" },
    RANKLESS: { percentile: null, parameter: "discharge" as const, observedAt: "2026-10-20T20:35:00-08:00" },
  },
};

const DAY = new Date("2026-10-21T05:00:00Z");              // 2026-10-20, 22:00 in Vancouver
const VAN = "America/Vancouver";
const LAT: Record<string, number> = { LEAD: 49.2, STALE: 49.3, SECOND: 49.0, COAL: 49.4, RANKLESS: 49.1, GONE: 49.5 };
const NAME: Record<string, string> = { LEAD: "Lead Creek", STALE: "Liard River at Upper Crossing",
  SECOND: "Second Creek", COAL: "Coal River", RANKLESS: "Rankless Creek", GONE: "Gone Creek" };

/** Every member placed on the map with its own one-reach route, as `useRoutes` hands them over. */
function routed(a: PanelAnswer): PanelAnswer {
  return { ...a, routesReady: true, rows: a.rows.map((r): DonorRow => ({ ...r, route: {
    station: r.station, name: NAME[r.station]!, lat: LAT[r.station]!, lon: -121.5, role: r.role,
    path: [`${r.station}:1`] as never } })) };
}

const opts = (horizon: 0 | 3 = 0) => ({ day: DAY, horizon, from: null, size: { width: 360, height: 220 },
                                        selected: null, pickable: false, zone: VAN });
const answer = (horizon: 0 | 3 = 0) => routed(answerFrom(PANEL, INDEX, "discharge", horizon));

describe("a silent panel member", () => {
  it("is not a row: the table holds only the members that speak at this horizon", () => {
    const vm = donorView(answer(), opts());
    if (!vm.ok) throw new Error("expected an estimate");
    // Weight order is LEAD, SECOND, then the weight-0 members in panel order: STALE, COAL, RANKLESS, GONE.
    expect(answer().rows.map((r) => r.station)).toEqual(["LEAD", "SECOND", "STALE", "COAL", "RANKLESS", "GONE"]);
    expect(vm.rows.map((r) => [r.station, r.row, r.quiet, r.reads])).toEqual([
      ["LEAD", 0, false, "Reads lower than normal · less water than on 8 of 10 days."],
      ["SECOND", 1, false, "Reads normal · less water than on 7 of 10 days."],
    ]);   // (T1561) the list is the members that vote: RANKLESS reports today but is not in the estimate
  });

  it("is not a pin, a route or a key on the route map — and the map's rows are the table's rows", () => {
    const vm = donorView(answer(), opts());
    if (!vm.ok || !vm.map) throw new Error("expected a map");
    expect(vm.map.pins.map((p) => [p.row, p.lat, p.label])).toEqual([
      [0, 49.2, "54%"], [1, 49.0, "46%"]]);   // (T1561) only the members that vote are pinned: RANKLESS speaks today but is not in the estimate
    expect(vm.map.keys.map((k) => k.label)).toEqual(["LEAD · 54%", "SECOND · 46%"]);
    expect(vm.map.routes.map((r) => [r.row, r.path])).toEqual([
      [0, ["LEAD:1"]], [1, ["SECOND:1"]]]);
    expect(vm.map.keys.map((k) => k.row)).toEqual([0, 1]);
    expect(vm.map.chain).toEqual(["LEAD:1", "SECOND:1"]);
    expect(vm.map.bbox).toEqual([-121.5, 49.0, -121.5, 49.2]);
    expect(vm.map.unplaced).toBeNull();
    // COLOUR MATCH: the tone index a row is drawn in is the tone index of its pin and of its route.
    const pinRow = new Map(vm.map.pins.map((p) => [p.lat, p.row]));
    expect(vm.rows.filter((r) => r.station !== "RANKLESS").map((r) => r.row)).toEqual(vm.rows.filter((r) => r.station !== "RANKLESS").map((r) => pinRow.get(LAT[r.station]!)));
  });

  it("is named under the table with its last data time — one line, the whole string", () => {
    const vm = donorView(answer(), opts());
    if (!vm.ok) throw new Error("expected an estimate");
    expect(vm.silent).toBe("Not reporting: Liard River at Upper Crossing (last 14 Oct, 09:00 PDT) · "
      + "Coal River (no live readings) · Gone Creek (last report date unknown)");
  });

  it("takes its last data from its own file, and a file with nothing says the station never reported", () => {
    const a = answer();
    const vm = donorView({ ...a, rows: withLastReports(a.rows, new Map([["GONE", null], ["COAL", "2024-03-03"]])) },
                         opts());
    if (!vm.ok) throw new Error("expected an estimate");
    expect(vm.silent).toBe("Not reporting: Liard River at Upper Crossing (last 14 Oct, 09:00 PDT) · "
      + "Coal River (no live readings; last 3 Mar 2024) · Gone Creek (has never reported)");
  });

  it("a file that could not be read (404, offline) is not known — never \"has never reported\"", () => {
    const a = answer();
    const rows = withLastReports(a.rows, new Map([["GONE", undefined]]));
    expect(rows).toBe(a.rows);
    const vm = donorView({ ...a, rows }, opts());
    if (!vm.ok) throw new Error("expected an estimate");
    expect(vm.silent).toBe("Not reporting: Liard River at Upper Crossing (last 14 Oct, 09:00 PDT) · "
      + "Coal River (no live readings) · Gone Creek (last report date unknown)");
  });

  it("on a day ahead, a member with no forecast is silent however fresh its last report", () => {
    // +3: only LEAD carries a forecast.
    const ahead = { ...INDEX, stations: { ...INDEX.stations,
      LEAD: { ...INDEX.stations.LEAD, ahead: { "3": { percentile: 0.4, discharge: 0.4 } } } } };
    const vm = donorView(routed(answerFrom(PANEL, ahead as never, "discharge", 3)), opts(3));
    if (!vm.ok) throw new Error("expected an estimate");
    expect(vm.rows.map((r) => [r.station, r.row])).toEqual([["LEAD", 0]]);
    // Weight order: LEAD, then every weight-0 member in panel order.
    expect(vm.silent).toBe("No forecast for this day: Liard River at Upper Crossing (last 14 Oct, 09:00 PDT) · "
      + "Second Creek (last 20 Oct, 21:00 PDT) · Coal River (no live readings) · "
      + "Rankless Creek (last 20 Oct, 21:35 PDT) · Gone Creek (last report date unknown)");
  });

  it("when every member is silent: today's no-record refusal, and the line naming all of them", () => {
    const quiet = { listed: INDEX.listed, stations: { STALE: INDEX.stations.STALE } };
    const vm = donorView(routed(answerFrom(PANEL, quiet, "discharge", 0)), opts());
    expect(vm).toEqual({
      ok: false, elsewhere: [], heading: "NO ESTIMATE",
      reason: "The app cannot show the flow here today. The nearby gauges have no reading to compare with past years.",
      horizons: null,
      silent: "Not reporting: Lead Creek (last report date unknown) · Liard River at Upper Crossing (last 14 Oct, 09:00 PDT) · "
        + "Second Creek (last report date unknown) · Coal River (no live readings) · "
        + "Rankless Creek (last report date unknown) · Gone Creek (last report date unknown)",
      map: null,
    });
  });

  it("the quiet head over a silent gauge says what the line says — on a day ahead, a missing forecast", () => {
    // SECOND reported at 21:00 last night: today it would be a reading; three days ahead it has no forecast, and the
    // line names it under "No forecast this far ahead" — the head over its chart must not say "Not reporting today".
    const second = answer(3).rows.find((r) => r.station === "SECOND")!;
    expect(quietHead("Second Creek", second, DAY.getTime(), 3, VAN)).toEqual({
      heading: "AT SECOND CREEK", title: "Second Creek", reads: "There is no forecast for this gauge for this day.",
      lastReport: "Last reported 2026-10-20 at 21:00 PDT." });
    const stale = answer().rows.find((r) => r.station === "STALE")!;
    expect(quietHead("Liard River at Upper Crossing", stale, DAY.getTime(), 0, VAN)).toEqual({
      heading: "AT LIARD RIVER AT UPPER CROSSING", title: "Liard River at Upper Crossing", reads: "Not reporting today.",
      lastReport: "Last reported 2026-10-14 at 09:00 PDT." });
  });

  it("a refusal with no members says no line at all", () => {
    expect(donorView(answerFrom(undefined, INDEX), opts())).toEqual({
      ok: false, elsewhere: [], heading: "NO ESTIMATE", reason: "The app cannot show the flow here. No nearby gauge is on a river this size.",
      horizons: null, silent: null, map: null });
  });

  it("(T1561) the fold counts only the members that vote, the same set the map pins", () => {
    const vm = donorView(answer(), opts());
    if (!vm.ok || !vm.map) throw new Error("expected a map");
    expect(vm.gaugesFold).toBe(CONDITIONS_WORDS.gaugesFold(2));
    expect(vm.map.pins.filter((p) => p.kind === "gauge")).toHaveLength(2);
    expect(vm.rows).toHaveLength(2);                      // the list is the same members: only those that vote
  });

  it("MUTATION PIN: a silent member drawn as a row would be caught — every row speaks, every silent one is named", () => {
    const vm = donorView(answer(), opts());
    if (!vm.ok) throw new Error("expected an estimate");
    const shown = new Set(vm.rows.map((r) => r.station));
    for (const s of ["STALE", "COAL", "GONE"]) {
      expect(shown.has(s)).toBe(false);
      expect(vm.silent).toContain(NAME[s]!);
    }
    for (const s of ["LEAD", "SECOND", "RANKLESS"]) expect(vm.silent).not.toContain(NAME[s]!);
    expect(vm.rows.length + 4).toBe(answer().rows.length);   // 3 silent, and RANKLESS (reports, not in the estimate)
  });
});

// (T830, T1205) THE ROWS ARE READ AT THE REAL NOW, not the day's midnight: a reading that cannot be ranked (Capilano's
// level, no band) made after 06:00 was past the age line from midnight, so the line under the table said "Not reporting"
// while the gauge switch beside it said reporting. Freshness is now `now`'s, whatever instant the day asks about.
describe("(T830) a live sheet asked at the clock", () => {
  it("with no `now` given, `ref` (the instant asked) stands in for it", () => {
    const MID = new Date("2026-10-20T07:00:00Z");
    const at = (ref: number) => donorView(answer(), { ...opts(), day: MID, ref });
    const early = at(Date.parse("2026-10-22T21:00:00-08:00")), late = at(Date.parse("2026-10-20T21:00:00-08:00"));
    if (!early.ok || !late.ok) throw new Error("expected an estimate");
    expect(early.silent).toMatch(/Rankless Creek/);                 // asked two days on: the reading is past the line
    expect(late.silent).not.toMatch(/Rankless Creek/);
  });
  const MIDNIGHT = new Date("2026-10-20T07:00:00Z");     // 2026-10-20 00:00 in Vancouver; RANKLESS spoke at 20:35
  const CLOCK = Date.parse("2026-10-20T21:00:00-08:00");
  it("keeps an unranked reading of the evening a reporting row, whatever instant the day is asked at", () => {
    const at = (ref: number) => donorView(answer(), { ...opts(), day: MIDNIGHT, ref, now: CLOCK });
    for (const v of [at(MIDNIGHT.getTime()), at(CLOCK)]) {
      if (!v.ok) throw new Error("expected an estimate");
      expect(v.silent).not.toMatch(/Rankless Creek/);
      expect(v.rows.find((r) => r.station === "RANKLESS")).toBeUndefined();   // (T1561) it reports, but is not in the estimate: not a row
    }
  });
});
