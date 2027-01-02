/**
 * The working behind an estimate, mounted.
 *
 * The failure mode worth testing is not "it renders a list". It is the app claiming more
 * than it knows: a bare percentile where the measurement says ±12 points at best, a
 * confident label built on one distant gauge, or a blank where a reader is owed a reason.
 * Every case below is one of those.
 *
 * WHOLE STRINGS ONLY (AGENTS 33, P12a). The wording is core's and pinned there; these
 * assert that the finished line is what lands on screen — `getByText` with a string is an
 * exact, whole-text match, so a sentence that renders broken cannot pass.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CONDITIONS_WORDS, donorReason, horizonDateChip, bcNow, type Horizon, type NoEstimate } from "@app/core";
import { donorView, type DonorRow, type PanelAnswer } from "@app/ui";
import { DonorPanel } from "./DonorPanel";
import { LIGHT } from "./theme";

afterEach(cleanup);

// TYPED AS THE REAL ROW on purpose: a fixture that is not the shape it stands in for is
// not a fixture.
const row = (station: string, over: Partial<DonorRow> = {}): DonorRow => ({
  station: station as never, role: "up", percentile: 0.12,
  weight: 0.6, areaRatio: 2.4, areaKm2: 120, trust: "close", years: 40,
  regulated: false, sameRiver: true,
  factors: { share: 0.42, role: 1, record: 1 }, ...over,
});

const answer = (over = {}): PanelAnswer => ({
  answer: { ok: true, value: { percentile: 0.15, plusMinus: 12, trust: "close",
                               spread: 6, donors: 2, ...over } },
  rows: [row("08MH001"), row("08MH024", { weight: 0.4, role: "down" })],
  areaKm2: 50, routesReady: true,
});

/** The chosen day. Fixed, so the range's "for early September" never depends on the clock. */
const DAY = new Date(2026, 8, 4, 12);

type Props = Omit<Parameters<typeof DonorPanel>[0], "palette" | "day">;
/** (T920) the gauge legend sits in its own fold, closed by default: open it as a reader would (absent: nothing to open) */
const openGauges = () => {
  const fold = screen.queryByTestId("gauges-fold");
  if (fold) fireEvent.click(fold.querySelector("[role=button]")!);
};

const draw = (p: Props) => {
  const r = render(<DonorPanel palette={LIGHT} day={DAY} {...p} />);
  openGauges();
  return r;
};

const text = () => document.body.textContent ?? "";

/**
 * Open the one fold (P16). "This gauge counts this much for these reasons…" and the explainer live in it,
 * closed by default; a test about those words opens it as a reader would.
 */
const openFold = () =>
  fireEvent.click(screen.getByRole("button", { name: CONDITIONS_WORDS.fold }));

describe("the donor panel", () => {
  it("draws the view model it is given, every line of it", () => {
    // THE VM IS DRAWN, NOT RE-DECIDED: every string `donorView` finished is on screen.
    const v = answer({ spread: 44 });
    const vm = donorView(v, { day: DAY, horizon: 0, from: null,
                              size: { width: 360, height: 210 }, selected: null,
                              pickable: false });
    if (!vm.ok) throw new Error("expected an estimate");
    draw({ value: v });
    openFold();
    for (const s of [vm.heading, vm.headline, ...vm.rank!.flatMap((r) => [r.label, r.value]), vm.disagree!,
                     vm.explainer])
      expect(screen.getByText(s)).toBeTruthy();
    for (const r of vm.rows) {
      // Two rows may finish the same sentence (same factors), so all of them, not one.
      // (T920) the legend row: name + share, then what it reads and its facts (one line); the "because" is in the fold
      for (const s of [r.weightLine, r.detail, r.because!])
        expect(screen.getAllByText(s).length).toBeGreaterThan(0);
      expect(screen.getByLabelText(r.label)).toBeTruthy();
    }
  });

  // T157: the spot's own Change says the low-water caveat, beside the answer and never folded away.
  // Mutation: DonorPanel not drawing `vm.lowWater` -> fails.
  it("says the low-water caveat under Change where a counted gauge's change is ELF's alone", () => {
    const v: PanelAnswer = { ...answer(), rows: [row("08MH001", { lowWater: true }), row("08MH024", { weight: 0.4 })] };
    draw({ value: v, horizon: "change" });
    expect(screen.getByTestId("section-low-water").textContent).toBe("Part of this change comes from ELF alone (08MH001). ELF cannot predict a rise. ELF is a low-water model. ELF only continues the river's recent fall. ELF does not use rain or snow melt.");
    cleanup();
    draw({ value: v, horizon: 0 });
    expect(screen.queryByTestId("section-low-water")).toBeNull();
  });

  it("(T1841) says that the app is not sure of a forecast that starts far from the reading, never folded away", () => {
    const v: PanelAnswer = { ...answer(), rows: [row("08MH001", { far: true }), row("08MH024", { weight: 0.4 })] };
    draw({ value: v, horizon: "change" });
    expect(screen.getByTestId("section-far").textContent).toBe("The app is not sure of this forecast. It starts far from today's reading.");
    cleanup();
    draw({ value: { ...v, rows: [row("08MH001"), row("08MH024", { weight: 0.4 })] }, horizon: "change" });
    expect(screen.queryByTestId("section-far")).toBeNull();
  });

  // (T1517, owner: "C: three rows") the rank is said once, as Rank / Sure / From rows; no range line, no drainage row
  it("says the rank once, as three short rows, and never a bare percentile or a drainage row", () => {
    draw({ value: answer() });
    expect(screen.getAllByTestId("estimate-rank-row").map((r) => r.textContent))
      .toEqual(["RankLess water than on 9 of 10 days", "SureFairly", "From2 gauges nearby"]);
    expect(screen.queryByText(/land drains to this spot/)).toBeNull();
  });

  it("says the same three rows for a forecast day", () => {
    render(<DonorPanel palette={LIGHT} value={answer()} day={new Date(2026, 5, 18, 12)} horizon={5} />);
    expect(screen.getAllByTestId("estimate-rank-row").map((r) => r.textContent))
      .toEqual(["RankLess water than on 9 of 10 days", "SureFairly", "From2 gauges nearby"]);
  });

  it("names every gauge that voted, with where it is and how far off in size", () => {
    draw({ value: answer() });
    expect(screen.getByText("08MH001")).toBeTruthy();
    expect(screen.getByText("08MH024")).toBeTruthy();
    // (T920) where it is and the size apart are in the row's label; the legend line itself is name + share
    expect(screen.getByLabelText("08MH001, upstream, 2.4 times different in size, 60% of the estimate")).toBeTruthy();
    expect(screen.getByLabelText("08MH024, downstream, 2.4 times different in size, 40% of the estimate")).toBeTruthy();
  });

  it("a reporting station with nothing to rank is not a row (T1561: the list is the gauges used), and no zero is printed for it", () => {
    const v = answer();
    draw({ value: { ...v, rows: [row("08MH001"), row("08MH024", { percentile: null, weight: 0,
                                                                  observedAt: new Date(2026, 8, 4, 8).toISOString() })] } });
    expect(screen.getByText("08MH001")).toBeTruthy();
    expect(screen.queryByText("08MH024")).toBeNull();
    expect(screen.queryByText("not counted today")).toBeNull();
  });

  it("hides a silent station from the table and names it in one line under it (owner 2026-10-22)", () => {
    const v = answer();
    draw({ value: { ...v, rows: [row("08MH001"), row("08MH024", { percentile: null, weight: 0 })] } });
    expect(screen.queryByText("08MH024")).toBeNull();
    expect(screen.queryByText("Not reporting today.")).toBeNull();
    expect(screen.getByText("Not reporting: 08MH024 (last report date unknown)")).toBeTruthy();
  });

  it("every member silent: the no-record refusal, and the line naming them", () => {
    draw({ value: { answer: { ok: false, why: "no-record" }, areaKm2: 50, routesReady: false,
                    rows: [row("08MH001", { percentile: null, weight: 0, realtime: false }),
                           row("08MH024", { percentile: null, weight: 0 })] } });
    expect(screen.getByText(donorReason("no-record"))).toBeTruthy();
    expect(screen.getByText("Not reporting: 08MH001 (no live readings) · 08MH024 (last report date unknown)"))
      .toBeTruthy();
  });

  it("warns in words when the gauges disagree, in the fold (P16)", () => {
    draw({ value: answer({ spread: 44 }) });
    openFold();
    expect(screen.getByText("These gauges differ by 44 points. Different parts of this watershed are doing different things. The range above covers what all the gauges say. The range is not their average.")).toBeTruthy();
  });

  it("stays quiet about disagreement when there is none", () => {
    draw({ value: answer({ spread: 4 }) });
    openFold();     // opened, or the silence would be the fold's and prove nothing
    expect(text()).not.toContain("disagree");
  });

  const REASONS: NoEstimate[] = ["no-station", "no-signal", "no-record", "regulated", "below-dam", "too-uncertain", "poor-match",
                                 "offline", "no-forecast", "own-gauge", "flow-forecast-only", "forecast-elsewhere", "flood-late", "forecast-old", "change-unknown"];
  it.each(REASONS)("explains a refusal (%s) instead of showing a blank", (why) => {
    draw({ value: { answer: { ok: false, why }, rows: [], areaKm2: null, routesReady: true } });
    expect(screen.getByText("NO ESTIMATE")).toBeTruthy();
    expect(screen.getByText(donorReason(why))).toBeTruthy();
  });

  it("at +7 past every run, says so and keeps the chips so the reader can step back", () => {
    const onHorizon = vi.fn();
    draw({ value: { answer: { ok: false, why: "no-forecast" }, rows: [], areaKm2: 50,
                    routesReady: true }, horizon: 7, onHorizon });
    expect(screen.getByText("The app cannot show the flow for this day. The gauges here have no forecast that far ahead.")).toBeTruthy();
    expect(screen.getByLabelText(/, forecast 7 days ahead, showing$/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Conditions now"));
    expect(onHorizon).toHaveBeenCalledWith(0);
  });

  it("(T1956) whatever the card refuses, Flow, Level and Change stay to press", () => {
    const onQuantity = vi.fn();
    draw({ value: { answer: { ok: false, why: "no-station" }, rows: [], areaKm2: 50, routesReady: true }, quantity: "level", onQuantity, onHorizon: vi.fn() } as never);
    expect([screen.queryByTestId("panel-horizons-list"), ...["discharge", "level", "change"].map((w) => screen.getByTestId(`card-show-${w}`).getAttribute("aria-checked"))])
      .toEqual([null, "false", "true", "false"]);
    fireEvent.click(screen.getByTestId("card-show-discharge"));
    expect(onQuantity.mock.calls).toEqual([["discharge"]]);
  });

  it("(T1937) under Level a coming day forecast only in flow says there is no level forecast, and its button goes to Flow on the same day", () => {
    // the Skagit, 2026-12-24: "Higher than normal" now (its level) and "Far lower than normal" on Saturday (its flow), with nothing forecast to change
    const said = (p: Partial<Props>) => { const onQuantity = vi.fn(), onHorizon = vi.fn();
      draw({ value: answer(), onQuantity, onHorizon, ...p } as Props);
      return { out: [screen.queryByTestId("no-level-forecast")?.textContent ?? null, screen.queryAllByTestId("estimate-rank-row").length > 0], onQuantity, onHorizon }; };
    const W = CONDITIONS_WORDS.noLevelForecast;
    const level = said({ quantity: "level", rankedIn: "discharge", horizon: 3 });
    expect(level.out).toEqual(["No level forecast", false]);
    expect(screen.getByText("The forecast here is for flow, not water level.")).toBeTruthy();
    expect(screen.getByLabelText(/, forecast 3 days ahead, showing$/)).toBeTruthy();   // the picked day stays lit
    fireEvent.click(screen.getByRole("button", { name: "See the flow forecast" }));
    expect([level.onQuantity.mock.calls, level.onHorizon.mock.calls]).toEqual([[["discharge"]], []]);
    cleanup();
    const refused = said({ quantity: "level", rankedIn: "level", horizon: 3, value: { answer: { ok: false, why: "flow-forecast-only" }, rows: [], areaKm2: 50, routesReady: true } });
    expect(refused.out).toEqual([W.headline, false]);
    // now, Change, Flow, and a day that has a level forecast answer as before
    for (const p of [{ quantity: "level", rankedIn: "discharge", horizon: 0 }, { quantity: "level", rankedIn: "discharge", horizon: "change" },
                     { quantity: "discharge", rankedIn: "discharge", horizon: 3 }, { quantity: "level", rankedIn: "level", horizon: 3 }] as const) {
      cleanup();
      expect([p, said(p).out[0]]).toEqual([p, null]);
    }
  });

  it("under Level at +3 with a flow-only forecast, says so, keeps the chips, and names no member as forecastless (T143)",
     () => {
    const onHorizon = vi.fn();
    const quiet = { station: "08MH103", role: "up" as const, percentile: null, weight: 0, areaRatio: 1, areaKm2: 644,
                    years: 16, regulated: false, factors: { share: 1, role: 1, record: 1 }, trust: "good" as const,
                    sameRiver: true, observedAt: "2026-10-22T19:05:00-08:00" };
    draw({ value: { answer: { ok: false, why: "flow-forecast-only" }, rows: [quiet as never], areaKm2: 849,
                    routesReady: true }, horizon: 3, onHorizon });
    expect(screen.getByText("The app cannot show the water level for this day. The gauges here have no level forecast to compare with past years. Choose Flow to see their flow forecast.")).toBeTruthy();
    expect(screen.queryByText(/No forecast this far ahead/)).toBeNull();
    expect(screen.getByLabelText(/, forecast 3 days ahead, showing$/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Conditions now"));
    expect(onHorizon).toHaveBeenCalledWith(0);
  });

  it("offers no chips on a refusal another day would not change", () => {
    draw({ value: { answer: { ok: false, why: "no-station" }, rows: [], areaKm2: 50,
                    routesReady: true }, horizon: 3, onHorizon: () => {} });
    expect(screen.queryByText("Now")).toBeNull();
  });

  it("counts one gauge as one gauge", () => {
    // "1 gauges" is the kind of thing that survives review and then ships.
    draw({ value: { ...answer({ donors: 1 }), rows: [row("08MH001")] } });
    expect(screen.getByText("1 gauge nearby")).toBeTruthy();
  });

  it("says what each gauge contributes, as a number and not only as a bar", () => {
    draw({ value: answer() });
    expect(screen.getByText("60% of the estimate comes from this gauge")).toBeTruthy();
    expect(screen.getByText("40% of the estimate comes from this gauge")).toBeTruthy();
  });

  it("never rounds a real contribution down to nothing", () => {
    const v = answer();
    draw({ value: { ...v, rows: [row("08MH001", { weight: 0.003 })] } });
    expect(screen.getByText("<1% of the estimate comes from this gauge")).toBeTruthy();
  });

  it("explains the contribution in the model's own terms", () => {
    const v = answer();
    draw({ value: { ...v, rows: [
      row("08MH001", { factors: { share: 0.42, role: 0.85, record: 0.5 }, years: 10 }),
    ] } });
    openFold();
    expect(screen.getByText("This gauge counts this much for these reasons. This gauge is 42% as useful as a gauge right on this water. "
      + "This gauge is downstream. The river there has more water than at this spot. This gauge has only 10 years of data. "
      + "The app counts this gauge only 50% as much as a gauge with many years of data.")).toBeTruthy();
  });

  it("leads with a sentence, not a percentile", () => {
    draw({ value: answer({ percentile: 0.15 }) });
    expect(screen.getByText("Lower than normal for the time of year")).toBeTruthy();
    expect(screen.getByText("Less water than on 9 of 10 days")).toBeTruthy();
  });

  it("says a forecast is a forecast, in the headline", () => {
    draw({ value: answer(), horizon: 3 });
    expect(screen.getByText("FORECAST · 3 DAYS AHEAD")).toBeTruthy();
    expect(screen.getByText("by then")).toBeTruthy();
    expect(screen.getByText("2 gauges nearby")).toBeTruthy();
  });

  it("sounds less certain when the interval is wide", () => {
    draw({ value: answer({ plusMinus: 22 }) });
    expect(screen.getByText("Not much")).toBeTruthy();
  });

  it("(T920 round 3) draws each gauge as its name and share, then what it reads and its facts on one line under it", () => {
    const v = answer();
    draw({ value: { ...v, rows: [
      row("08MH001", { route: { station: "08MH001" as never, name: "VEDDER", lat: 49,
                                lon: -122, role: "up", path: ["a", "b", "c"] as never, alongM: 7_040, landKm2: 216_600 } }),
      row("08MH024", { route: { station: "08MH024" as never, name: null, lat: 49,
                                lon: -122, role: "up", path: ["a"] as never } }),
    ] } });
    expect(screen.getByTestId("donor-detail-08MH001").textContent).toBe("Reads lower than normal · less water than on 9 of 10 days · upstream · 216,600 km² of land drains to this gauge · 2.4 times different in size · about 7.0 km along the river");
    expect(screen.getByTestId("donor-detail-08MH024").textContent).toBe("Reads lower than normal · less water than on 9 of 10 days · upstream · 2.4 times different in size · on this water");
    expect(screen.getByTestId("donor-share-08MH001").textContent).toBe("60% of the estimate comes from this gauge");
    expect(screen.getByTestId("donor-share-08MH024").textContent).toBe("60% of the estimate comes from this gauge");   // both rows weigh 0.6 here
  });

  it("(T2110) under Sources and notes each gauge is said by its name, the code only where it has none", () => {
    const at = (station: string, name: string | null) => row(station, { route: { station: station as never, name, lat: 49, lon: -122, role: "up", path: ["a"] as never } });
    draw({ value: { ...answer(), rows: [at("08KA004", "Fraser River at Hansard"), at("08MH024", null)] } });
    openFold();
    expect(["08KA004", "08MH024"].map((s) => screen.getByTestId(`donor-because-${s}`).firstElementChild!.textContent))
      .toEqual(["Fraser River at Hansard", "08MH024"]);
  });

  // MUTATION: the name back in the share's row, or held to one line -> three gauges of one river all read "Chilliwack R…"
  it("(T2027) a gauge's name has its line to itself and is never cut", () => {
    const name = "Chilliwack River at Outlet of Chilliwack Lake";
    draw({ value: { ...answer(), rows: [row("08MH001", { route: { station: "08MH001" as never, name, lat: 49, lon: -122, role: "up", path: ["a"] as never } })] } });
    const el = screen.getByTestId("donor-name-08MH001"), share = screen.getByTestId("donor-share-08MH001"), style = getComputedStyle(el);
    expect([el.textContent, el.parentElement!.contains(share), style.textOverflow, style.whiteSpace])
      .toEqual(["Chilliwack River at Outlet of Chilliwack Lake", false, "clip", "pre-wrap"]);
  });

  it("draws no map when the caller has no tiles, and still lists the gauges", () => {
    draw({ value: answer() });
    expect(screen.getByText("08MH001")).toBeTruthy();
    expect(text()).not.toContain("could not be placed");
  });

  it("never says a gauge contributed 0% (T1561: a gauge that counts for nothing is not listed)", () => {
    const v = answer();
    draw({ value: { ...v, rows: [row("08MH001"), row("08MH024", { percentile: null, weight: 0,
                                                                  observedAt: new Date(2026, 8, 4, 8).toISOString() })] } });
    expect(screen.queryByText("not counted today")).toBeNull();
    expect(screen.queryByText("0% of the estimate comes from this gauge")).toBeNull();
  });

  it("draws no map until the routes are in", () => {
    // A MapLibre map reads its opening camera ONCE; mounted early it stays on the tap alone.
    const v = answer();
    const tiles = { atlas: "x", basemap: "y" } as never;
    draw({ theme: "light", at: tiles, from: { lat: 49, lon: -122 },
           value: { ...v, routesReady: false } });
    expect(screen.queryByText("you are here")).toBeNull();
    // ...and the answer itself is on screen the whole time.
    expect(screen.getByText("08MH001")).toBeTruthy();
  });

  it("(T920 round 3, owner: \"we lost other detil in the gauge legend\") says what each gauge reads on its legend row", () => {
    draw({ value: { ...answer(), rows: [row("08MH001", { percentile: 0.2 })] } });
    expect(screen.getByTestId("donor-detail-08MH001").textContent).toBe("Reads lower than normal · less water than on 8 of 10 days · upstream · 2.4 times different in size");
  });

  const DAM = "A dam controls this water. The reading is real. But dam releases change the reading as much as the weather does. A low river here can mean the dam gate is shut, not that the weather is dry.";

  it("says when the water is dam-controlled, in words in the fold (P16; T920: no longer on the legend row)", () => {
    draw({ value: { ...answer(), rows: [row("08PA004", { regulated: true })] } });
    expect(screen.queryByText(DAM)).toBeNull();
    openFold();
    expect(screen.getByText(DAM)).toBeTruthy();
  });

  it("says nothing about dams when no donor is on regulated water", () => {
    draw({ value: answer() });
    openFold();
    expect(screen.queryByText(DAM)).toBeNull();
  });

  const TIDE = "The tide reaches one of these gauges. That gauge's level goes up and down with the tide. Water pushed back from downstream also moves that level. The level is not only from this river.";
  const pitt = () => row("08MH035", { route: { station: "08MH035" as never, name: "PITT RIVER NEAR PORT COQUITLAM",
                                               lat: 49.3, lon: -122.6, role: "up", path: [], tidal: true } });

  it("says the tide in the fold in the Level view, and not in Flow (T78)", () => {
    draw({ value: { ...answer(), rows: [pitt()] }, quantity: "level" });
    openFold();
    expect(screen.getByText(TIDE)).toBeTruthy();
    cleanup();
    draw({ value: { ...answer(), rows: [pitt()] }, quantity: "discharge" });
    openFold();
    expect(screen.queryByText(TIDE)).toBeNull();
  });

  it("says nothing of the tide on a saved spot, which did not record its quantity", () => {
    draw({ value: { ...answer(), rows: [pitt()] } });
    openFold();
    expect(screen.queryByText(TIDE)).toBeNull();
  });

  it("does not warn about a dam on a gauge that is not reporting", () => {
    draw({ value: { ...answer(), rows: [row("08PA004", { regulated: true, percentile: null })] } });
    openFold();
    expect(screen.queryByText(DAM)).toBeNull();
  });

  const SHORT = (n: number) => "Most of this estimate comes from a gauge with only " + n + " years of "
    + "data. With so few years, \"normal for this week\" is only a rough guess. "
    + "The few years of data are one reason the range above is wide.";

  it("warns when most of the answer rests on a short record", () => {
    draw({ value: { ...answer(), rows: [
      row("08A", { years: 6, weight: 0.8, factors: { share: 0.4, role: 1, record: 0.3 } }),
      row("08B", { years: 60, weight: 0.2 }),
    ] } });
    openFold();
    expect(screen.getByText(SHORT(6))).toBeTruthy();
  });

  it("does not warn when the short-record gauge is a minor voice", () => {
    draw({ value: { ...answer(), rows: [
      row("08A", { years: 6, weight: 0.2 }),
      row("08B", { years: 60, weight: 0.8 }),
    ] } });
    openFold();
    expect(screen.queryByText(SHORT(6))).toBeNull();
  });

  it("gives the record length in the row's reason, so the discount is checkable", () => {
    draw({ value: { ...answer(), rows: [
      row("08A", { years: 6, factors: { share: 0.4, role: 1, record: 0.3 } }),
    ] } });
    openFold();
    expect(screen.getByText("This gauge counts this much for these reasons. This gauge is 40% as useful as a gauge right on this water. This gauge has only 6 years of data. The app counts this gauge only 30% as much as a gauge with many years of data.")).toBeTruthy();
  });

  it("offers every horizon, above the number they change", () => {
    draw({ value: answer(), horizon: 3, onHorizon: () => {} });
    // (T1938) Now and each day by its date, in one row: the foot row's days, +1 .. +7 (T1189: no Change); a day is two lines
    const row = screen.getByTestId("panel-horizons-list");
    expect([...row.children].map((e) => [...e.firstElementChild!.children].map((t) => t.textContent).join(" ")))
      .toEqual(["Now", ...[1, 2, 3, 4, 5, 6, 7].map((d) => horizonDateChip(d as Horizon, bcNow()))]);
    expect(row.children[3]!.getAttribute("aria-label")).toMatch(/^[A-Z][a-z]+day, [A-Z][a-z]+ \d+, forecast 3 days ahead, showing$/);
    expect(row.compareDocumentPosition(screen.getByText("FORECAST · 3 DAYS AHEAD")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("hands back the horizon that was tapped", () => {
    const onHorizon = vi.fn();
    draw({ value: answer(), horizon: 0, onHorizon });
    fireEvent.click(screen.getByLabelText(/, forecast 5 days ahead$/));
    expect(onHorizon).toHaveBeenCalledWith(5);
  });

  it("offers no horizons where the caller does not own one", () => {
    draw({ value: answer() });
    expect(screen.queryByText(horizonDateChip(3, bcNow()))).toBeNull();
  });

  it("keeps the heading one line at every horizon", () => {
    const HEAD = { 0: "ESTIMATE FOR THIS SPOT", 1: "FORECAST · 1 DAY AHEAD",
                   3: "FORECAST · 3 DAYS AHEAD", 5: "FORECAST · 5 DAYS AHEAD",
                   10: "FORECAST · 10 DAYS AHEAD" } as const;
    for (const h of [0, 1, 3, 5, 10] as const) {
      cleanup();
      draw({ value: answer(), horizon: h, onHorizon: () => {} });
      expect(screen.getByText(HEAD[h])).toBeTruthy();
    }
  });

  it("describes each row for a screen reader, not only for the eye", () => {
    draw({ value: answer() });
    expect(screen.getByLabelText("08MH001, upstream, 2.4 times different in size, 60% of the estimate"))
      .toBeTruthy();
  });

  it("(T920) is a legend: no row is a button, none is marked, and no tap hint, even with a gauge charted", () => {
    draw({ value: answer(), selected: "08MH024" as never });
    expect(screen.queryByText("TAP A GAUGE TO SEE ITS CHART")).toBeNull();
    expect(screen.queryByRole("button", { name: /08MH0(24|01)/ })).toBeNull();
    expect(screen.getByLabelText("08MH024, downstream, 2.4 times different in size, 40% of the estimate")).toBeTruthy();
    expect(screen.getByLabelText("08MH001, upstream, 2.4 times different in size, 60% of the estimate")).toBeTruthy();
  });

  it("marks the fold with the set's chevron: expand closed, collapse open (no drawn borders)", () => {
    draw({ value: answer() });
    const fold = screen.getByRole("button", { name: CONDITIONS_WORDS.fold });
    expect([!!fold.querySelector('[data-testid="icon-expand"]'), !!fold.querySelector('[data-testid="icon-collapse"]')])
      .toEqual([true, false]);
    openFold();
    expect([!!fold.querySelector('[data-testid="icon-expand"]'), !!fold.querySelector('[data-testid="icon-collapse"]')])
      .toEqual([false, true]);
  });
});

describe("(T991 round 3) the fold's head: the tab's Source row", () => {
  // both layouts carry it: the estimate's, and the no-estimate case's (the same fold, fewer blocks above it)
  it.each([["an estimate", answer()], ["no estimate", { answer: { ok: false, why: "no-record" }, rows: [], areaKm2: 50, routesReady: true } as PanelAnswer]])(
    "%s: the row stands in the fold's label, shown while the fold is closed; the chevron alone opens it", (_, value) => {
      draw({ value, foot: <span>the verbatim credits</span>, sources: <span data-testid="the-row">Source row</span> });
      expect(screen.getAllByTestId("the-row")).toHaveLength(1);
      expect(screen.queryByText("the verbatim credits")).toBeNull();
      const toggles = screen.getAllByRole("button", { name: CONDITIONS_WORDS.fold });
      const toggle = toggles[toggles.length - 1]!;
      expect(toggle.contains(screen.getByTestId("the-row"))).toBe(false);
      fireEvent.click(toggle);
      expect(screen.getByText("the verbatim credits")).toBeTruthy();
    });
});

describe("the gauges nearby (T2143)", () => {
  const far = (over: Partial<PanelAnswer> = {}): PanelAnswer => ({ ...answer(), rows: [row("08MH001", { near: 1, sameRiver: false }), row("08MH024", { near: 0.5, sameRiver: false, weight: 0.4 })], ...over });
  it("a river without a gauge says so under the bar; one whose own gauges do not fit says that; one its own gauge answers says nothing", () => {
    const r = draw({ value: far({ alone: true }), horizon: 0 });
    expect(screen.getByTestId("nearby-rivers").textContent).toBe("This river has no gauge. The app uses nearby rivers.");
    r.unmount();
    const unfit = draw({ value: far(), horizon: 0 });
    expect(screen.getByTestId("nearby-rivers").textContent).toBe("No gauge here fits this part of the river. The app uses nearby rivers.");
    unfit.unmount();
    const own = draw({ value: far({ rows: [row("08MH001", { near: 1, sameRiver: true })] }), horizon: 0 });
    expect(screen.queryByTestId("nearby-rivers")).toBeNull();
    own.unmount();
    const silent = draw({ value: far({ rows: [row("08MH024", { near: 0.5, sameRiver: false }), row("08MH001", { near: 1, sameRiver: true, weight: 0, percentile: null })] }), horizon: 0 });
    expect(screen.queryByTestId("nearby-rivers")).toBeNull();
    silent.unmount();
    draw({ value: answer(), horizon: 0 });
    expect(screen.queryByTestId("nearby-rivers")).toBeNull();
  });
  it("the help says that nearness and size count, not upstream or years; a panel keeps its own", () => {
    const said = (value: PanelAnswer) => { const vm = donorView(value, { day: DAY, horizon: 0, from: null, size: { width: 360, height: 210 }, selected: null, pickable: false });
      if (!vm.ok) throw new Error("expected an estimate"); return vm.explainer; };
    expect(said(far())).toBe("Nearby gauges give this estimate. Closer gauges, on rivers of about this size, count more. The % beside each gauge shows how much of the estimate comes from that gauge.");
    expect(said(answer())).toBe(CONDITIONS_WORDS.explainer);
  });
  it("its gauges are not called upstream or downstream", () => {
    draw({ value: far({ alone: true }), horizon: 0 });
    openFold();
    expect(text()).not.toMatch(/08MH001[^.]*\b(up|down)stream/);
    const vm = donorView(far({ alone: true }), { day: DAY, horizon: 0, from: null, size: { width: 360, height: 210 }, selected: null, pickable: false });
    if (!vm.ok) throw new Error("expected an estimate");
    expect(JSON.stringify(vm.rows)).not.toMatch(/upstream|downstream/i);
  });
});
