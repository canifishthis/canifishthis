/**
 * The conditions view models (P12a): `donorView`, the pure builder the donor panel draws,
 * and `useConditionsView`, the hook the conditions panel draws.
 *
 * The WORDS are pinned in core (`conditions.test.ts`). This pins the CHOICES the
 * components used to make inline — which row is the lead station, which sentences appear,
 * the chosen day rather than the clock — and that every string arrives finished.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { donorBecause, donorFacts, donorLastReport, donorPinTitle, donorReads, donorReason,
         donorRowLabel, donorWeightLine, estimateHeadline, estimateRange, estimateSentence,
         freshness, GAUGE_FEED_FORMAT, ROW_HORIZONS, HORIZON_LABELS, horizonChipLabel, horizonDateChip, bcNow, localStamp, noGaugeSentence,
         readingAgeLine, readingHeading,
         standingLong, stageLine, unplacedNote } from "@app/core";
import { httpFeed, type Panel, type WaterSource, type SectionId } from "@app/data";
import { clearPanelCache, donorView, horizonChips, lakeQuietHead, useConditionsView, usePanelStandings, type DonorRow,
         type PanelAnswer } from "./panel";

const row = (station: string, over: Partial<DonorRow> = {}): DonorRow => ({
  station: station as never, role: "up", percentile: 0.12,
  weight: 0.6, areaRatio: 2.4, areaKm2: 120, trust: "close", years: 40,
  regulated: false, sameRiver: true,
  factors: { share: 0.42, role: 1, record: 1 }, ...over,
});

const value = (over: Partial<PanelAnswer> = {}): PanelAnswer => ({
  answer: { ok: true, value: { percentile: 0.15, plusMinus: 12, trust: "close",
                               spread: 6, donors: 2 } },
  rows: [row("08MH001"), row("08MH024", { weight: 0.4, role: "down" })],
  areaKm2: 50, routesReady: true, ...over,
});

const DAY = new Date(2026, 8, 4, 12);
const opts = { day: DAY, horizon: 0 as const, from: null, size: { width: 360, height: 210 },
               selected: null, pickable: false };

describe("donorView", () => {
  it("refuses with the reason, per NoEstimate", () => {
    const vm = donorView({ answer: { ok: false, why: "offline" }, rows: [], areaKm2: null,
                           routesReady: true }, opts);
    expect(vm).toEqual({ ok: false, elsewhere: [], heading: "NO ESTIMATE", reason: donorReason("offline"),
                         horizons: null, silent: null, map: null });
  });

  it("keeps the horizons on a refusal that is about the chosen day, so the reader can step back", () => {
    // +7 is past every run for these gauges. Without the chips the panel would strand the
    // reader on a day nothing can answer, with no way back to Now from the panel itself.
    const vm = donorView({ answer: { ok: false, why: "no-forecast" }, rows: [], areaKm2: 50,
                           routesReady: true }, { ...opts, horizon: 7 });
    expect(vm).toEqual({
      ok: false, elsewhere: [], heading: "NO ESTIMATE",
      reason: "The app cannot show the flow for this day. The gauges here have no forecast that far ahead.",
      horizons: ROW_HORIZONS.map((d) => ({ day: d, chip: horizonDateChip(d, bcNow()), label: horizonChipLabel(d, d === 7, bcNow()), on: d === 7 })),
      silent: null, map: null,
    });
  });

  it("finishes every line of the estimate for the CHOSEN day", () => {
    const v = value();
    const vm = donorView(v, { ...opts, horizon: 3 });
    if (!vm.ok) throw new Error("expected an estimate");
    const e = v.answer.ok ? v.answer.value : null!;
    expect(vm.heading).toBe(HORIZON_LABELS[3].heading);
    expect(vm.headline).toBe(estimateHeadline(e));
    expect(vm.headlineSuffix).toBe("by then");
    expect(vm.sentence).toBe(estimateSentence(e, 3));
    expect(vm.range).toBe(estimateRange(e, DAY, 3));
    // The day, not the clock: the same inputs give the same range whenever this runs.
    expect(vm.range).toBe("Less water than on 7 to 9 of 10 days in early September");
  });

  it("has no suffix now, and offers every horizon with its own label", () => {
    const vm = donorView(value(), opts);
    if (!vm.ok) throw new Error("expected an estimate");
    expect(vm.headlineSuffix).toBeNull();
    // (T1189) Now .. +7, the foot row's days; Change is dropped for now
    expect(vm.horizons).toEqual(ROW_HORIZONS.map((d) => ({ day: d, chip: horizonDateChip(d, bcNow()),
      label: horizonChipLabel(d, d === 0, bcNow()), on: d === 0 })));
  });

  it("builds the map's chips and the panel's from one function, so they cannot disagree", () => {
    for (const h of [0, 1, 3, 5, 7] as const) {
      const vm = donorView(value(), { ...opts, horizon: h });
      if (!vm.ok) throw new Error("expected an estimate");
      expect(horizonChips(h)).toEqual(vm.horizons);
    }
  });

  it("gives each row its finished lines and its bar", () => {
    // 08MH024 reported in the small hours of the chosen day with nothing to rank: it speaks but is not in the estimate, so no row (T1561).
    // 08MH099 is silent and is not a row (owner 2026-10-22); the line names it instead.
    const early = new Date(2026, 8, 4, 8).toISOString();
    const v = value({ rows: [row("08MH001", { regulated: true }),
                             row("08MH024", { percentile: null, weight: 0, observedAt: early }),
                             row("08MH099", { percentile: null, weight: 0 })] });
    const vm = donorView(v, { ...opts, selected: "08MH024" as never, pickable: true });
    if (!vm.ok) throw new Error("expected an estimate");
    const a = v.rows[0]!;
    expect(vm.rows).toEqual([
      { station: "08MH001", row: 0, name: null, quiet: false, on: false, bar: "60%",
        weightLine: donorWeightLine(a), reads: donorReads(a), lastReport: null, facts: donorFacts(a), relation: null,
        // (T920) the legend's second line: the reading (its full stop dropped) and the facts
        detail: `${donorReads(a).replace(/\.$/, "")} · ${donorFacts(a)}`,
        because: donorBecause(a), label: donorRowLabel(a, true, false) },
    ]);
    expect(vm.silent).toBe("Not reporting: 08MH099 (last report date unknown)");
    expect(vm.regulated).not.toBeNull();
  });

  it("says the tide in the Level view only, once a tidal gauge's route is in (T78)", () => {
    // 08MH035, the Pitt near Port Coquitlam: the release flags it tidal (owner 2026-10-22).
    const pitt = row("08MH035", { route: { station: "08MH035" as never, name: "PITT RIVER NEAR PORT COQUITLAM",
                                           lat: 49.3, lon: -122.6, role: "up", path: [], tidal: true } });
    const v = value({ rows: [pitt, row("08MH006", { weight: 0.3 })] });
    const level = donorView(v, { ...opts, quantity: "level" });
    const flow = donorView(v, { ...opts, quantity: "discharge" });
    const unsaid = donorView(v, opts);
    const plain = donorView(value(), { ...opts, quantity: "level" });
    if (!level.ok || !flow.ok || !unsaid.ok || !plain.ok) throw new Error("expected an estimate");
    expect([level.tidal, flow.tidal, unsaid.tidal, plain.tidal]).toEqual([
      "The tide reaches one of these gauges. That gauge's level goes up and down with the tide. Water pushed back from downstream also moves that level. The level is not only from this river.",
      null, null, null]);
    expect([level.backwater, plain.backwater]).toEqual([null, null]);
  });

  it("says a lake's backwater in the Level view only, in its own words and never as the tide (T160)", () => {
    // 08HB074, the Cruickshank near the mouth: HYDAT's standing remark names Comox Lake's backwater.
    const cruickshank = row("08HB074", { route: { station: "08HB074" as never, name: "CRUICKSHANK RIVER NEAR THE MOUTH",
                                                  lat: 49.7, lon: -125.2, role: "up", path: [], backwater: true } });
    const v = value({ rows: [cruickshank, row("08HB006", { weight: 0.3 })] });
    const level = donorView(v, { ...opts, quantity: "level" });
    const flow = donorView(v, { ...opts, quantity: "discharge" });
    const unsaid = donorView(v, opts);
    if (!level.ok || !flow.ok || !unsaid.ok) throw new Error("expected an estimate");
    expect([level.backwater, flow.backwater, unsaid.backwater, level.tidal]).toEqual([
      "One of these gauges is where a lake meets the river. Its level goes up and down with the lake as well as with this river.",
      null, null, null]);
  });

  it("places the donors, and marks the spot with its own pin even at a gauge", () => {
    // Owner 2026-10-21: the spot is a different SHAPE from a gauge, so a gauge at the spot no
    // longer absorbs it — the gauge keeps the "you are here" words on its own title.
    const route = (station: string, lat: number | null) => ({
      station: station as never, name: "VEDDER", lat, lon: lat === null ? null : -122,
      role: "up" as const, path: ["a", "b"] as never });
    const v = value({ rows: [row("08MH001", { route: route("08MH001", 49) }),
                             row("08MH024", { route: route("08MH024", null) })] });
    const vm = donorView(v, { ...opts, from: { lat: 49, lon: -122 } });
    if (!vm.ok || !vm.map) throw new Error("expected a map");
    expect(vm.map.pins).toEqual([
      { lat: 49, lon: -122, row: 0, kind: "gauge", title: donorPinTitle(v.rows[0]!, true),
        label: "60%", rank: 0, share: 0.6, name: "VEDDER" },
      { lat: 49, lon: -122, row: null, kind: "here", title: "you are here",
        label: "you are here", rank: -1, share: null },
    ]);
    expect(vm.map.keys).toEqual([{ row: null, label: "you are here" },
                                 { row: 0, label: "08MH001 · 60%" }]);
    expect(vm.map.unplaced).toBe(unplacedNote(1));
    expect(vm.map.chain).toEqual(["a", "b"]);
  });

  it("hands the overlay each placed donor's route, its role, and both ends", () => {
    const route = (station: string, lat: number, role: "up" | "down", path: string[]) => ({
      station: station as never, name: null, lat, lon: -121.5, role, path: path as never });
    const v = value({ rows: [
      row("08MH001", { route: route("08MH001", 49.2, "up", ["s", "a"]) }),
      row("08MH024", { weight: 0.4, role: "down", percentile: 0.3,
                       route: route("08MH024", 49.0, "down", ["s", "b", "c"]) }),
      // (T1561) a member that stood back (weight 0) is not pinned, whatever its chain
      row("08MF005", { weight: 0, route: { ...route("08MF005", 49.1, "up", []) } }),
    ] });
    const vm = donorView(v, { ...opts, from: { lat: 49.1, lon: -122 } });
    if (!vm.ok || !vm.map) throw new Error("expected a map");
    expect(vm.map.routes).toEqual([
      { row: 0, station: "08MH001", role: "up", path: ["s", "a"], from: { lat: 49.1, lon: -122 },
        to: { lat: 49.2, lon: -121.5 } },
      { row: 1, station: "08MH024", role: "down", path: ["s", "b", "c"], from: { lat: 49.1, lon: -122 },
        to: { lat: 49.0, lon: -121.5 } },
    ]);
    expect(vm.map.legend).toEqual([
      { role: "down", label: "gauge downstream: your water flows on to it" },
      { role: "up", label: "gauge upstream: its water flows down to you" },
    ]);
    // The share on the map is the panel's; only the members that vote are pinned (T1561)
    expect(vm.map.pins.map((p) => p.label))
      .toEqual(["60%", "40%", "you are here"]);
    expect(vm.map.bbox).toEqual([-122, 49.0, -121.5, 49.2]);
  });

  it("has no map until the routes are in", () => {
    const vm = donorView(value({ routesReady: false }), opts);
    if (!vm.ok) throw new Error("expected an estimate");
    expect(vm.map).toBeNull();
  });
});

/* ------------------------------------------------------------- the hook ---- */

const SEC = 7 as SectionId;
const PANEL: Panel = { areaKm2: 50, members: [
  { station: "LEAD" as never, role: "up", areaKm2: 60, years: { discharge: 40, level: 40 }, regulated: false,
    sameRiver: true },
] };

const source = {
  panelsFor: async () => new Map([[SEC, PANEL]]),
  panelRoutes: async () => [{ station: "LEAD", name: "Lead Creek near Town", lat: 49,
                              lon: -122, role: "up", path: [SEC] }],
  lakeStationsFor: async () => new Map(),
  gaugesOnWater: async () => [], waterFor: async () => null,
  gaugePoints: async () => [{ station: "LAKE", name: "Lake at Outlet", lon: -122, lat: 49, mag: null }],
  gaugeForSection: async () => ({ station: "MATCH", name: "Matched River", trust: "close",
                                  reachMagnitude: 1, gaugeMagnitude: 2, lon: -122, lat: 49 }),
  traceToGauge: async () => [SEC],
  gaugeSeries: async () => null,
  gaugeNow: async (station: string) => ({
    fetchedAt: Date.now() - 5 * 60_000,
    value: station === "LEAD"
      ? { discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below",
          at: "2026-09-04T06:00:00Z", parameter: "discharge" }
      : { discharge: null, level: 3.4, percentile: null, standing: null, at: "", parameter: "level" },
  }),
} as unknown as WaterSource;

const feed = { index: async () => ({ stations: {
  LEAD: { percentile: 0.15, parameter: "discharge" as const, discharge: 0.15 } } }) };

// (T1205) a reading is current by the clock: these fixtures read at 2026-09-04T06:00Z, so the clock is 06:05Z that day
beforeEach(() => { clearPanelCache(); vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(Date.parse("2026-09-04T06:05:00Z")); });
afterEach(() => { vi.useRealTimers(); });

describe("useConditionsView", () => {
  it("leads with the heaviest reporting donor and finishes its reading", async () => {
    const { result } = renderHook(() =>
      useConditionsView(source, SEC, DAY, 0, { feed, quantity: "discharge" }));
    await waitFor(() => expect(result.current.reading?.heading).toBeDefined());
    const vm = result.current;
    expect(vm.loading).toBe(false);
    expect(vm.day).toBe(DAY);
    expect(vm.lead).toBe("LEAD");
    expect(vm.reading).toMatchObject({
      heading: readingHeading("Lead Creek near Town"), title: "Lead Creek near Town",
      figure: 12.5, unit: "m³/s", quantity: "discharge",
      stage: stageLine(1.2),
      standing: standingLong(0.15, "below"),
    });
    // LOCAL AND LABELLED (P16): the same instant, in the reader's clock with its zone named.
    expect(vm.reading?.age).toBe(readingAgeLine(freshness(Date.now() - 5 * 60_000, Date.now()),
                                                "2026-09-04T06:00:00Z"));
    expect(vm.reading?.age).toContain(`observed ${localStamp(Date.parse("2026-09-04T06:00:00Z"))} · `);
    expect(vm.noGauge).toBe(noGaugeSentence());
    expect(vm.members).toBeNull();          // the panel answered: its own donor map draws the members
  });

  it("(T1205) a phone offline a day, on its kept index and kept station file: the card does not show the old figure as the reading; it says when the gauge last reported", async () => {
    const at = "2026-09-04T06:00:00Z";
    const files: Record<string, unknown> = {
      "index.json": { format: GAUGE_FEED_FORMAT, fetchedAt: at, stations: { LEAD: { percentile: 0.15, parameter: "discharge", discharge: 0.15, observedAt: at } } },
      "LEAD.json": { format: GAUGE_FEED_FORMAT, fetchedAt: at, station: "LEAD", now: { discharge: 12.5, level: 1.2, at, percentile: 0.15, parameter: "discharge" } },
    };
    const gfeed = httpFeed("http://x/g", (async (u: string) => ({ ok: true, json: async () => files[u.split("/").pop()!] })) as never);
    const src = { ...source, gaugeNow: (st: string) => gfeed.now(st as never) } as unknown as WaterSource;
    vi.setSystemTime(Date.parse(at) + 24 * 3_600_000);
    const { result } = renderHook(() => useConditionsView(src, SEC, DAY, 0, { feed: gfeed, quantity: "discharge" }));
    await waitFor(() => expect(result.current.quiet).not.toBeNull());
    expect(result.current.reading).toBeNull();
    expect(result.current.quiet).toMatchObject({ reads: "Not reporting today.", lastReport: expect.stringMatching(/^Last reported /) });
  });

  it("on a forecast day the figure is labelled today's, the day asked has its own line and the chart its mark (T567)", async () => {
    const ahead = { index: async () => ({ stations: {
      LEAD: { percentile: 0.15, parameter: "discharge" as const, discharge: 0.15,
              ahead: { "3": { percentile: 0.4, discharge: 0.4 } } } } }) };
    const { result } = renderHook(() =>
      useConditionsView(source, SEC, DAY, 3, { feed: ahead, quantity: "discharge" }));
    await waitFor(() => expect(result.current.reading?.heading).toBeDefined());
    const r = result.current.reading!;
    expect([r.figure, r.scope, r.forecast]).toEqual([12.5, "Today's reading", "Mon 7 Sep, forecast: Reads normal · less water than on 6 of 10 days."]);
    expect(r.figures).toEqual({ discharge: 12.5, level: 1.2 });
    expect(result.current.ahead).toEqual({ at: new Date(2026, 8, 7, 12).getTime(), label: "Mon 7 Sep" });
  });

  it("reads no series for the reading: the chart asks for its own (P16, the unused fetch)", async () => {
    // `useConditions` and `useStationReading` each fetched the station's 72-hour series for a
    // `forecast` field nothing read — the chart has `useSeries`. A reading is a reading.
    const gaugeSeries = vi.fn(async () => null);
    const { result } = renderHook(() =>
      useConditionsView({ ...source, gaugeSeries } as WaterSource, SEC, DAY, 0,
                        { feed, quantity: "discharge" }));
    await waitFor(() => expect(result.current.reading?.heading).toBeDefined());
    expect(gaugeSeries).not.toHaveBeenCalled();
  });

  it("moves to a donor the reader picks, and never to a station the speaker does not hold (T105)", async () => {
    const two: Panel = { areaKm2: 50, members: [...PANEL.members,
      { station: "OTHER" as never, role: "down", areaKm2: 70, years: { discharge: 30, level: 30 }, regulated: false, sameRiver: true }] };
    const src = { ...source, panelsFor: async () => new Map([[SEC, two]]),
                  panelRoutes: async () => [...await source.panelRoutes(SEC),
                    { station: "OTHER", name: "Other River at Bridge", lat: 49, lon: -122, role: "down", path: [SEC] }],
                } as unknown as WaterSource;
    const { result } = renderHook(() =>
      useConditionsView(src, SEC, DAY, 0, { feed, quantity: "discharge" }));
    await waitFor(() => expect(result.current.reading?.heading).toBe(readingHeading("Lead Creek near Town")));
    // the reach's `section_gauge` match is not one of the panel's: picking it changes nothing
    act(() => result.current.select("MATCH" as never));
    expect(result.current.lead).toBe("LEAD");
    act(() => result.current.select("OTHER" as never));
    await waitFor(() => expect(result.current.reading?.figure).toBe(3.4));
    expect(result.current.lead).toBe("OTHER");
    expect(result.current.reading).toMatchObject({
      heading: readingHeading("Other River at Bridge"), title: "Other River at Bridge", unit: "m", quantity: "level", stage: null,
      standing: standingLong(null, null) });
  });

  it("no panel and no lake: the matched station is never quoted — the sheet refuses, as the map leaves it uncoloured (T105)", async () => {
    // one of the 54,386 sections with a `section_gauge` row and no `section_panel` row
    const gaugeNow = vi.fn(source.gaugeNow);
    const { result } = renderHook(() =>
      useConditionsView({ ...source, panelsFor: async () => new Map(), gaugeNow } as unknown as WaterSource,
                        SEC, DAY, 0, { feed, quantity: "discharge" }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect({ lead: result.current.lead, reading: result.current.reading, quiet: result.current.quiet,
             refuse: result.current.refuse, members: result.current.members })
      .toEqual({ lead: null, reading: null, quiet: null, refuse: true, members: null });
    expect(gaugeNow).not.toHaveBeenCalled();
  });

  it("(T1685) a flow older than the level: each has its own age, and no stage of another time stands beside the flow", async () => {
    const at = "2026-09-04T03:00:00Z", old = { ...source, gaugeNow: async (st: Parameters<typeof source.gaugeNow>[0]) => {
      const r = await source.gaugeNow(st);
      return r && { ...r, value: { ...r.value, dischargeAt: at } };
    } } as typeof source;
    const { result } = renderHook(() => useConditionsView(old, SEC, DAY, 0, { feed, quantity: "discharge" }));
    await waitFor(() => expect(result.current.reading?.heading).toBeDefined());
    const age = (iso: string) => readingAgeLine(freshness(Date.now() - 5 * 60_000, Date.now()), iso);
    expect(result.current.reading).toMatchObject({ figure: 12.5, stage: null, age: age(at), ages: { discharge: age(at), level: age("2026-09-04T06:00:00Z") } });
  });
  it("a gauged lake reads its own station, as the map colours it (T105)", async () => {
    const lake = { ...source, panelsFor: async () => new Map(), gaugeForSection: async () => null,
                   lakeStationsFor: async () => new Map([[SEC, "LAKE"]]),
                   gaugeNow: async () => ({ fetchedAt: Date.now() - 5 * 60_000,
                     value: { discharge: null, level: 2.31, percentile: 0.6, standing: "normal",
                              at: "2026-09-04T06:00:00Z", parameter: "level" } }) } as unknown as WaterSource;
    const { result } = renderHook(() => useConditionsView(lake, SEC, DAY, 0, { feed, quantity: "discharge" }));
    await waitFor(() => expect(result.current.reading?.heading).toBeDefined());
    const { age: _age, ...shown } = result.current.reading!;
    expect([result.current.lead, shown, result.current.refuse, result.current.quiet, result.current.panel.answer])
      .toEqual(["LAKE", {
        heading: readingHeading("Lake at Outlet"), title: "Lake at Outlet", figure: 2.31, unit: "m",
        quantity: "level", stage: null, others: {}, levelApart: null, at: { discharge: "2026-09-04T06:00:00Z", level: "2026-09-04T06:00:00Z" }, measured: { discharge: "Measured today, 11:00 p.m. PT", level: "Measured today, 11:00 p.m. PT" }, figures: { level: 2.31 }, reports: null, offRecord: [], ice: null, scope: null, forecast: null,
        standing: standingLong(0.6, "normal"), percentile: 0.6 }, false, null,
        // the donor panel says the lake is read at its own gauge — not answerFrom's "no gauge on this water"
        { ok: false, why: "own-gauge" }]);
  });

  /*
   * NEVER THE NO-GAUGE REFUSAL OVER A WATER SOMETHING SPEAKS FOR (T105 review). Mutations: `refuse: !reading && !row`
   * (the pre-review rule) fails both; dropping the lake branch of `quiet` fails the first.
   */
  it("a gauged lake gone quiet: its own gauge, quiet, with when it last reported — not the refusal (T105 review)", async () => {
    const lake = { ...source, panelsFor: async () => new Map(), gaugeForSection: async () => null,
                   lakeStationsFor: async () => new Map([[SEC, "LAKE"]]), gaugeNow: async () => null } as unknown as
      WaterSource;
    const { result } = renderHook(() => useConditionsView(lake, SEC, DAY, 0, { feed, quantity: "discharge" }));
    await waitFor(() => expect(result.current.quiet).not.toBeNull());
    expect([result.current.lead, result.current.reading, result.current.quiet, result.current.refuse,
            result.current.panel.answer]).toEqual(["LAKE", null,
      lakeQuietHead("Lake at Outlet", null, DAY.getTime(), 0), false, { ok: false, why: "own-gauge" }]);
    expect(result.current.quiet).toEqual({ heading: readingHeading("Lake at Outlet"), title: "Lake at Outlet", reads: "Not reporting today.",
                                           lastReport: "The app does not know when this gauge last reported." });
  });

  it("a panel offline with no reading: the panel says the readings did not arrive, the sheet does not refuse (T105 review)", async () => {
    const quiet = { ...source, gaugeNow: async () => null } as unknown as WaterSource;
    const { result } = renderHook(() =>
      useConditionsView(quiet, SEC, DAY, 0, { feed: undefined, quantity: "discharge" }));
    await waitFor(() => expect(result.current.lead).toBe("LEAD"));
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });   // the reading has been asked
    expect([result.current.reading, result.current.quiet, result.current.refuse, result.current.panel.answer])
      .toEqual([null, null, false, { ok: false, why: "offline" }]);
  });

  it("shows the quantity the station DECLARES: 08ME030's level beside its level percentile, never its discharge (T106)", async () => {
    // `data/generated/gauges/feeds/08ME030.json` `now` as the ticket recorded it: both quantities, declared level.
    const now08ME030 = { discharge: 5.46, level: 4.162, percentile: 0.432, standing: "normal",
                         at: "2026-10-22T18:40:00-08:00", parameter: "level" };
    const src = { ...source, gaugeNow: async () => ({ fetchedAt: Date.now() - 5 * 60_000, value: now08ME030 }) } as
      unknown as WaterSource;
    const { result } = renderHook(() => useConditionsView(src, SEC, DAY, 0, { feed, quantity: "discharge" }));
    await waitFor(() => expect(result.current.reading?.heading).toBeDefined());
    const { age: _age, ...shown } = result.current.reading!;
    expect(shown).toEqual({
      heading: readingHeading("Lead Creek near Town"), title: "Lead Creek near Town",
      figure: 4.162, unit: "m", quantity: "level", others: {}, levelApart: null,
      stage: null,                                        // the stage line is said beside a discharge only
      standing: standingLong(0.432, "normal"), percentile: 0.432,
      at: { discharge: "2026-10-22T18:40:00-08:00", level: "2026-10-22T18:40:00-08:00" },
      measured: { discharge: "Measured Oct 22, 7:40 p.m. PT", level: "Measured Oct 22, 7:40 p.m. PT" },
      figures: { discharge: 5.46, level: 4.162 }, reports: null, offRecord: [], ice: null, scope: null, forecast: null,
    });
    // and declared discharge, the same two values: the discharge, with its stage beside it
    const src2 = { ...source, gaugeNow: async () => ({ fetchedAt: Date.now() - 5 * 60_000,
                                                       value: { ...now08ME030, parameter: "discharge" } }) } as
      unknown as WaterSource;
    const two = renderHook(() => useConditionsView(src2, SEC, DAY, 0, { feed, quantity: "discharge" }));
    await waitFor(() => expect(two.result.current.reading?.heading).toBeDefined());
    expect(two.result.current.reading).toMatchObject({ figure: 5.46, unit: "m³/s", quantity: "discharge",
                                                       stage: stageLine(4.162) });
  });

  it("a quiet donor picked to chart says when it last reported — never the no-gauge refusal (review 2026-10-21)", async () => {
    const two: Panel = { areaKm2: 50, members: [...PANEL.members,
      { station: "QUIET" as never, role: "down", areaKm2: 70, years: { discharge: 30, level: 30 }, regulated: false, sameRiver: true }] };
    const src = { ...source, panelsFor: async () => new Map([[SEC, two]]),
                  gaugeNow: async (st: string) => (st === "QUIET" ? null : source.gaugeNow(st as never)) } as WaterSource;
    const quietFeed = { index: async () => ({ stations: { ...(await feed.index()).stations,
      QUIET: { percentile: null, parameter: "discharge" as const, observedAt: "2026-08-30T10:00:00-08:00" } } }) };
    const { result } = renderHook(() =>
      useConditionsView(src, SEC, DAY, 0, { feed: quietFeed, quantity: "discharge" }));
    await waitFor(() => expect(result.current.reading?.heading).toBeDefined());
    expect(result.current.quiet).toBeNull();
    expect(result.current.refuse).toBe(false);
    act(() => result.current.select("QUIET" as never));
    await waitFor(() => expect(result.current.quiet).not.toBeNull());
    expect(result.current.reading).toBeNull();
    expect(result.current.refuse).toBe(false);
    expect(result.current.quiet).toEqual({
      heading: readingHeading("QUIET"), title: "QUIET",
      reads: donorReads({ percentile: null, observedAt: "2026-08-30T10:00:00-08:00" } as never,
                        { ref: DAY.getTime() }),
      lastReport: donorLastReport("2026-08-30T10:00:00-08:00"),
    });
  });

  it("refuses only where no donor leads and nothing reads", async () => {
    const { result } = renderHook(() =>
      useConditionsView({ ...source, panelsFor: async () => new Map(), gaugeForSection: async () => null,
                          gaugeNow: async () => null } as unknown as WaterSource,
                        SEC, DAY, 0, { feed, quantity: "discharge" }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.reading).toBeNull();
    expect(result.current.quiet).toBeNull();
    expect(result.current.refuse).toBe(true);
  });

  /*
   * (T1560) FRASER AT MISSION: the release matches 08MF075 to the reach; the panel's heaviest donor is 08KA004 (Hansard). The
   * headline is the whole panel's; the box opens on the PRIMARY (matched) gauge; the map lists EVERY member and never moves
   * with the box.
   */
  describe("Fraser at Mission: the box opens on the matched gauge (when it reports the quantity), the map lists every member", () => {
    const member = (station: string) => ({ ...PANEL.members[0]!, station: station as never });
    const route = (station: string, role: "up" | "down") => ({ station, name: station, lat: 49, lon: -122, role, path: [SEC] });
    const fraser = { ...source,
      panelsFor: async () => new Map([[SEC, { areaKm2: 50, members: [member("08KA004"), member("08MF075"), member("08MH999"), member("08MH998"), member("08RESERVE")] } as Panel]]),
      panelRoutes: async () => [route("08KA004", "up"), route("08MF075", "down"), route("08MH999", "up"), route("08MH998", "up"), route("08RESERVE", "up")],
      gaugeForSection: async () => ({ station: "08MF075", name: "Fraser River at Lower Kent", trust: "close",
                                      reachMagnitude: 1, gaugeMagnitude: 2, lon: -122, lat: 49 }),
    } as unknown as WaterSource;
    const open = (extra: { start?: never } = {}) => renderHook(() =>
      useConditionsView(fraser, SEC, DAY, 0, { feed: undefined, quantity: "discharge", ...extra }));

    it("on open the box is the matched gauge and the map names every panel member", async () => {
      const { result } = open();
      await waitFor(() => expect(result.current.members?.length).toBe(4));
      await waitFor(() => expect(result.current.lead).toBe("08MF075"));
      // the headline's core (4), each with its usual share; the reserve gauge is not drawn
      expect(result.current.members?.map((m) => m.station)).toEqual(["08KA004", "08MF075", "08MH999", "08MH998"]);
      expect(result.current.members!.reduce((a, m) => a + m.share, 0)).toBeCloseTo(1, 9);
    });

    it("a link's gauge or a pick moves the box and leaves the map as it was", async () => {
      const { result } = open({ start: "08KA004" as never });
      await waitFor(() => expect(result.current.members?.length).toBe(4));
      const before = result.current.members;
      await waitFor(() => expect(result.current.lead).toBe("08KA004"));
      act(() => result.current.select("08MF075" as never));
      await waitFor(() => expect(result.current.lead).toBe("08MF075"));
      expect(result.current.members).toBe(before);
    });

    it("a matched gauge the panel does not hold is no default: the box leads with the panel's own first member (T105)", async () => {
      const { result } = renderHook(() =>
        useConditionsView(source, SEC, DAY, 0, { feed: undefined, quantity: "discharge" }));   // matched: MATCH; panel: LEAD
      await waitFor(() => expect(result.current.lead).toBe("LEAD"));
      await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
      expect(result.current.lead).toBe("LEAD");
    });
  });
});

/*
 * (T1561, owner 2026-12-13: "one control driving it ... it should drive all") THE PICKER'S LEVEL ASKS THE LEVEL ESTIMATE: the
 * headline's quantity, its rows (the map's pins and the donor list) and the chart's quantity are the picker's, together. Where
 * the water has no gauge ranked in level, the headline stays in flow and says so (`rankedIn`).
 */
describe("useConditionsView: one control drives the estimate (T1561)", () => {
  const member = (station: string) => ({ ...PANEL.members[0]!, station: station as never });
  const route = (station: string) => ({ station, name: station, lat: 49, lon: -122, role: "up" as const, path: [SEC] });
  const mixed = (stations: string[]) => ({ ...source,
    panelsFor: async () => new Map([[SEC, { areaKm2: 50, members: stations.map(member) } as Panel]]),
    panelRoutes: async () => stations.map(route),
  }) as unknown as WaterSource;
  const index = (stations: Record<string, { percentile: number; parameter: "discharge" | "level" }>) =>
    ({ index: async () => ({ stations }) });
  const open = (src: WaterSource, f: ReturnType<typeof index>, quantity: "discharge" | "level") =>
    renderHook(({ q }: { q: "discharge" | "level" }) => useConditionsView(src, SEC, DAY, 0, { feed: f, quantity: q }),
               { initialProps: { q: quantity } });
  const counted = (vm: { panel: { rows: readonly { station: string; percentile: number | null }[] } }) =>
    vm.panel.rows.filter((r) => r.percentile !== null).map((r) => r.station);

  it("Level changes the headline's quantity and its rows; back to Flow restores both", async () => {
    const both = mixed(["FLOWM", "LEVM"]);
    const f = index({ FLOWM: { percentile: 0.2, parameter: "discharge" }, LEVM: { percentile: 0.8, parameter: "level" } });
    const { result, rerender } = open(both, f, "discharge");
    await waitFor(() => expect(counted(result.current)).toEqual(["FLOWM"]));
    expect(result.current.estimateQuantity).toBe("discharge");
    rerender({ q: "level" });
    await waitFor(() => expect(result.current.estimateQuantity).toBe("level"));
    await waitFor(() => expect(counted(result.current)).toEqual(["LEVM"]));
    rerender({ q: "discharge" });
    await waitFor(() => expect(result.current.estimateQuantity).toBe("discharge"));
    await waitFor(() => expect(counted(result.current)).toEqual(["FLOWM"]));
  });

  // (T1561, owner 2026-12-13: "it should drive all") THE BOX FOLLOWS THE STRIP: the primary (matched) gauge opens it only where it reports the
  // quantity the estimate is in; else the heaviest member that does. A link's gauge or a pick still wins.
  describe("the box's default gauge follows the strip", () => {
    const withPrimary = (stations: string[], primary: string) => ({ ...mixed(stations),
      gaugeForSection: async () => ({ station: primary, name: "Primary", trust: "close", reachMagnitude: 1, gaugeMagnitude: 2, lon: -122, lat: 49 }),
    }) as unknown as WaterSource;
    const f = index({ HEAVY: { percentile: 0.2, parameter: "discharge" }, PRIM: { percentile: 0.8, parameter: "level" } });
    const lead = async (src: WaterSource, q: "discharge" | "level", extra: { start?: never } = {}) => {
      const r = renderHook(() => useConditionsView(src, SEC, DAY, 0, { feed: f, quantity: q, ...extra }));
      await waitFor(() => expect(r.result.current.settled).toBe(true));
      return r.result.current.lead;
    };
    it("a level-only primary does not open the box under Flow: the heaviest flow member does; under Level the primary does", async () => {
      const src = withPrimary(["HEAVY", "PRIM"], "PRIM");
      expect(await lead(src, "discharge")).toBe("HEAVY");
      expect(await lead(src, "level")).toBe("PRIM");
    });
    it("the gauge picker lists only the gauges that report the quantity: no level-only gauge under Flow, no flow-only under Level; the box's own gauge stays", async () => {
      const src = withPrimary(["HEAVY", "PRIM", "FLOW2"], "PRIM");
      const g = index({ HEAVY: { percentile: 0.2, parameter: "discharge" }, FLOW2: { percentile: 0.3, parameter: "discharge" },
                        PRIM: { percentile: 0.8, parameter: "level" } });
      const names = async (q: "discharge" | "level", extra: { start?: never } = {}) => {
        const r = renderHook(() => useConditionsView(src, SEC, DAY, 0, { feed: g, quantity: q, ...extra }));
        await waitFor(() => expect(r.result.current.settled).toBe(true));
        return r.result.current.gauges.map((c) => c.station).sort();
      };
      expect(await names("discharge")).toEqual(["FLOW2", "HEAVY"]);
      expect(await names("level")).toEqual([]);       // one level gauge is not a choice
      // a link names the level-only gauge under Flow: it stays, shown and selected, so the link never breaks
      expect(await names("discharge", { start: "PRIM" as never })).toEqual(["FLOW2", "HEAVY", "PRIM"]);
    });
    it("under Change (flow's mode) a level-only primary does not open the box either", async () => {
      const src = withPrimary(["HEAVY", "PRIM"], "PRIM");
      const r = renderHook(() => useConditionsView(src, SEC, DAY, "change", { feed: f, quantity: "discharge" }));
      await waitFor(() => expect(r.result.current.settled).toBe(true));
      expect(r.result.current.lead).toBe("HEAVY");
    });
    it("a primary that reports the quantity opens the box, though it is not the heaviest", async () => {
      const src = withPrimary(["HEAVY", "OTHER"], "OTHER");
      const g = index({ HEAVY: { percentile: 0.2, parameter: "discharge" }, OTHER: { percentile: 0.4, parameter: "discharge" } });
      const r = renderHook(() => useConditionsView(src, SEC, DAY, 0, { feed: g, quantity: "discharge" }));
      await waitFor(() => expect(r.result.current.settled).toBe(true));
      expect(r.result.current.lead).toBe("OTHER");
    });
    it("a link's gauge wins over the strip", async () => {
      expect(await lead(withPrimary(["HEAVY", "PRIM"], "PRIM"), "discharge", { start: "PRIM" as never })).toBe("PRIM");
    });
  });

  it("a water with no level gauge keeps the headline in flow under Level (the card says so)", async () => {
    const f = index({ FLOWM: { percentile: 0.2, parameter: "discharge" } });
    const { result } = open(mixed(["FLOWM"]), f, "level");
    await waitFor(() => expect(counted(result.current)).toEqual(["FLOWM"]));
    expect(result.current.estimateQuantity).toBe("discharge");
  });

  it("a water whose gauges all report level only is in level whatever the picker says (T971)", async () => {
    const f = index({ LEVM: { percentile: 0.8, parameter: "level" } });
    const { result } = open(mixed(["LEVM"]), f, "discharge");
    await waitFor(() => expect(result.current.estimateQuantity).toBe("level"));
  });
});

/*
 * THE ROUTE MAP, ONE PATHWAY (engine polish 2026-10-21): the route's colours go through the engine's standing channel,
 * with the route as its classes (`routeColour.ts`) — the same number the panel standings give the same reach.
 */
describe("useConditionsView: the route map's colours", () => {
  it("the engine's standing channel over the route, the panel standings' value for each reach", async () => {
    const web = renderHook(({ h }: { h: 0 | 1 }) =>
      useConditionsView(source, SEC, DAY, h, { feed, quantity: "discharge" }), { initialProps: { h: 0 } });
    const panel = renderHook(() => usePanelStandings(source, feed, [SEC], "discharge", 0));
    await waitFor(() => expect(web.result.current.route.standing.values).not.toBeNull());
    await waitFor(() => expect(panel.result.current.has(SEC)).toBe(true));
    const value = panel.result.current.get(SEC)! * 100;
    const { labels, values } = web.result.current.route.standing;
    // the route IS the labelling: the chain's sections have a class, nothing else does
    expect([labels.classOf(SEC), labels.classOf(8), values!.section(0), values!.basins])
      .toEqual([0, null, value, {}]);
    // a horizon change: new values over the SAME labels (the engine relabels; it never clears the route)
    web.rerender({ h: 1 });
    await waitFor(() => expect(web.result.current.route.standing.values).not.toBe(values));
    expect(web.result.current.route.standing.labels).toBe(labels);
  });
});
