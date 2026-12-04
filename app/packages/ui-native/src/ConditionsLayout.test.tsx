/**
 * P16 — the Conditions panel's LAYOUT, and the "same content" guard.
 *
 * Owner Q10: the content was right and the formatting was not. So this file pins two
 * things and nothing else:
 *
 *   1. THE ORDER: headline → its horizon control (T367: both in the estimate tile) → the lead
 *      gauge's card (title, toggles, reading, chart) → the donor list → one fold holding the explanations, closed.
 *   2. THE SAME WORDS: every line of text the panel draws (with the fold opened) is named
 *      below, whole, per scene — the set P16 kept from the panel before it (once a recorded
 *      snapshot, T62 3.10: now asserted directly). A dropped sentence fails here.
 *
 * Whole strings only (AGENTS 33): each recorded line is matched as an entire text node.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CONDITIONS_WORDS, donorReason, forecastRunLine, horizonDateChip, bcNow, localStamp, noGaugeSentence,
         type Horizon } from "@app/core";

/** (T367) a forecast day's chip: its date, from the device's today */
const chipOf = (d: number) => horizonDateChip(d as Horizon, bcNow());
/** (T367) the forecast days sit in the header's drop-down: open it */
const openDays = () => fireEvent.click(screen.getByLabelText("Choose a forecast day"));
/** (T920) the gauge legend sits in its own fold, closed by default: open it as a reader would (absent: nothing to open) */
const openGauges = () => {
  const fold = screen.queryByTestId("gauges-fold");
  if (fold) fireEvent.click(fold.querySelector("[role=button]")!);
};

import type { Panel, WaterSource, SectionId } from "@app/data";
import { makeFixtureSource } from "@app/data/fixture";
import { clearPanelCache, resetChartPrefs } from "@app/ui";
import { ConditionsPanel } from "./ConditionsPanel";
import { LIGHT } from "./theme";


// (T1205) a reading is current by the clock: these fixtures read at 2026-09-04T06:00Z, so the clock is 06:05Z that day
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true }); vi.setSystemTime(Date.parse("2026-09-04T06:05:00Z")); });
afterEach(() => { vi.useRealTimers(); });

afterEach(cleanup);
beforeEach(() => { clearPanelCache(); resetChartPrefs(); });

const SEC = 7 as SectionId;
const DAY = new Date(2026, 8, 4, 12);

/** Three donors: a long-record lead, a short-record dam, and one that is not reporting. */
const PANEL: Panel = { areaKm2: 50, members: [
  { station: "LEAD" as never, role: "up", areaKm2: 60, years: { discharge: 40, level: 40 }, regulated: false,
    sameRiver: true },
  { station: "DAM" as never, role: "down", areaKm2: 55, years: { discharge: 6, level: 6 }, regulated: true,
    sameRiver: true },
  { station: "QUIET" as never, role: "up", areaKm2: 300, years: { discharge: 30, level: 30 }, regulated: false,
    sameRiver: true },
] };

const ROUTES = [
  { station: "LEAD", name: "Lead Creek near Town", lat: 49, lon: -122, role: "up", path: [SEC] },
  { station: "DAM", name: "Dam Creek below the Dam", lat: 49.1, lon: -122.1, role: "down",
    path: [SEC] },
  { station: "QUIET", name: "Quiet River", lat: 49.2, lon: -122.2, role: "up", path: [SEC] },
];

const sourceWith = (panel: Panel | null, now: Record<string, unknown> | null) => ({
  panelsFor: async () => new Map(panel ? [[SEC, panel]] : []),
  panelRoutes: async () => (panel ? ROUTES : []),
  lakeStationsFor: async () => new Map(),
  gaugeForSection: async () => null,
  traceToGauge: async () => [],
  gaugeSeries: async () => null,
  gaugeParameters: async () => ["discharge", "level"],
  // A FIXED clock-free age: the reading's own time is pinned, the fetch is "5 min ago".
  gaugeNow: async () => (now ? { fetchedAt: Date.now() - 5 * 60_000, value: now } : null),
}) as unknown as WaterSource;

/** The two donors disagree by far more than 25 points, so the disagreement note shows. */
const feed = { index: async () => ({ stations: {
  LEAD: { percentile: 0.15, parameter: "discharge" as const, discharge: 0.15 },
  DAM: { percentile: 0.8, parameter: "discharge" as const, discharge: 0.8 },
} }) };

const NOW = { discharge: 12.5, level: 1.2, percentile: 0.15, standing: "below",
              at: "2026-09-04T06:00:00Z" };
const CREDITS = ["Hydrometric data: Environment and Climate Change Canada",
                 "Forecast data provided by the BC River Forecast Centre"];

/**
 * A third scene, NOT in `SAYS`: the lead gauge with a forecast now, so the chart
 * carries the Centre's disclaimer. The other scenes have no series (the chart says so),
 * and adding one there would change what they draw.
 */
const FIXTURE = makeFixtureSource();
const forecasting = () => ({
  ...(sourceWith(PANEL, NOW) as unknown as Record<string, unknown>),
  gaugeSeries: (_st: string, span: "72h" | "year", p?: never, m?: string) =>
    FIXTURE.gaugeSeries("08MH001" as never, span, p, m),
}) as unknown as WaterSource;

const SCENES = {
  estimate: () => sourceWith(PANEL, NOW),
  none: () => sourceWith(null, null),
  forecast: forecasting,
} as const;
type Scene = keyof typeof SCENES;

async function draw(scene: Scene) {
  const onHorizon = vi.fn();
  render(<ConditionsPanel source={SCENES[scene]()} section={SEC} palette={LIGHT} feed={feed}
                          scroll={false} day={DAY} credits={CREDITS}
                          onHorizon={onHorizon} />);
  await waitFor(() => expect(scene === "none" ? screen.queryByText(noGaugeSentence())
    : screen.queryByTestId("reading-figure")).toBeTruthy());
  openGauges();
  return { onHorizon };
}

/** Every element's OWN text (its direct text nodes), in document order. */
function lines(): string[] {
  const out: string[] = [];
  for (const el of Array.from(document.body.querySelectorAll("*"))) {
    const own = Array.from(el.childNodes)
      .filter((n) => n.nodeType === 3).map((n) => n.textContent ?? "").join("").trim();
    if (own) out.push(own);
  }
  return out;
}

/** Open the explanations fold — every scene has exactly one. */
function openFold() {
  fireEvent.click(screen.getByRole("button", { name: CONDITIONS_WORDS.fold }));
}

/** True when `a` comes before `b` in the document. */
const precedes = (a: Element, b: Element) =>
  (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;


/**
 * WHAT THE PANEL SAYS, per scene, with the fold open: every line, whole (AGENTS 33). The reading's time is said in the
 * reader's clock with its zone named (P16 item 5, core's `localStamp`). A silent donor (QUIET) draws no row; one line
 * names it instead (owner 2026-10-22, "yes they should be hidden but mentioned with a last data time").
 */
const SILENT_ROW = ["Quiet River", "not counted today"];
const SILENT_LINE = "Not reporting: Quiet River (last report date unknown)";
const SAYS: Readonly<Record<"estimate" | "none", readonly string[]>> = {
  estimate: [
    "ESTIMATE FOR THIS SPOT",
    "Normal for the time of year",
    "Lower than 7 days in 10 at this time of year. The app is fairly sure of the estimate. The estimate comes from 2 nearby gauges.",
    "Lower than 5 to 9 days in 10 for early September · 50 km² of land drains to this spot",
    "Now",
    "Forecast",
    "3 gauges used for this estimate",                      // (T920) the gauge legend's fold, opened by `draw`
    "LEAD",
    "Lead Creek near Town",
    "80% of the estimate comes from this gauge",
    // (T920 round 3) the legend row's second line: what it reads and its facts, one line
    "Reads lower than normal · lower than 9 days in 10 · upstream · 60 km² of land drains to this gauge · same size · on this water",
    "This gauge counts this much for these reasons. Almost the same land drains to this gauge as to this spot.",
    "DAM",
    "Dam Creek below the Dam",
    "20% of the estimate comes from this gauge",
    "Reads higher than normal · higher than 8 days in 10 · downstream · 55 km² of land drains to this gauge · same size · dam-controlled · on this water",
    "This gauge counts this much for these reasons. Almost the same land drains to this gauge as to this spot. This gauge is downstream. The river there has more water than at this spot. This gauge has only 6 years of data. The app counts this gauge only 30% as much as a gauge with many years of data.",
    "A dam controls this water. The reading is real. But dam releases change the reading as much as the weather does. A low river here can mean the dam gate is shut, not that the weather is dry.",
    "These gauges differ by 46 points. Different parts of this watershed are doing different things. The range above covers what all the gauges say. The range is not their average.",
    "This estimate comes from nearby gauges. There is no gauge at this spot. A gauge counts more if its river is about the size of this one. A gauge also counts more if it is upstream, or if it has many years of data. The % beside each gauge shows how much of the estimate comes from that gauge.",
    "12.5",
    "m³/s",
    "· 1.20 m water level",
    "Lower than normal · lower than 9 days in 10 for this date",
    `This gauge's own reading · observed ${localStamp(Date.parse("2026-09-04T06:00:00Z"))} · checked 5 min ago`,
    "Flow",
    "Level",
    "72 h",
    "Year",
    "This gauge has sent no recent readings.",
    "SOURCES",
    "Hydrometric data: Environment and Climate Change Canada",
    "Forecast data provided by the BC River Forecast Centre",
    SILENT_LINE,
  ],
  none: [
    "NO ESTIMATE",
    "The app cannot show the flow here. No nearby gauge is on a river this size.",
    "The app cannot show conditions for this water. This water has no gauge. The nearest gauges are on much bigger rivers.",
    "SOURCES",
    "Hydrometric data: Environment and Climate Change Canada",
    "Forecast data provided by the BC River Forecast Centre",
  ],
};

describe("P16: the same content", () => {
  for (const s of ["estimate", "none"] as const) {
    it(`draws every line, whole (${s})`, async () => {
      await draw(s);
      openFold();
      const drawn = new Set(lines());
      expect(SAYS[s].filter((l) => !drawn.has(l))).toEqual([]);
      // the silent donor's row is not drawn
      expect(SILENT_ROW.filter((l) => drawn.has(l))).toEqual([]);
    });
  }

  it("is not vacuous: with the fold shut it reports the small print missing", async () => {
    // MUTATION PIN. The guard opens the fold; skip that and the explainer and the credits
    // must be reported missing — so a layout that dropped them could not pass.
    await draw("estimate");
    const shut = new Set(lines());
    expect(SAYS.estimate.filter((l) => !shut.has(l))).toEqual(expect.arrayContaining([
      CONDITIONS_WORDS.explainer, "SOURCES", CREDITS[0]]));
  });
});

describe("P16: one reading order", () => {
  it("runs headline → horizon → gauge card (title, reading, chart) → donors → fold", async () => {
    await draw("estimate");
    const order = [
      screen.getByText("ESTIMATE FOR THIS SPOT"),                   // the headline's kicker (T367: the tile's top row …
      screen.getByLabelText("Choose a forecast day"),              // … holds the horizon control, after it)
      screen.getByTestId("gauge-title"),                            // the gauge card: its title …
      screen.getByTestId("reading-figure"),                         // the reading (this scene has no series to chart),
      screen.getByLabelText(CONDITIONS_WORDS.controls.span),        // (T920) the chart's toggles, on the row over the chart
      screen.getByLabelText(CONDITIONS_WORDS.donorList),            // the donor list (T920: a legend, no tap hint)
      screen.getByRole("button", { name: CONDITIONS_WORDS.fold }),  // the fold
    ];
    for (let i = 1; i < order.length; i++)
      expect(precedes(order[i - 1]!, order[i]!), `block ${i} after block ${i - 1}`).toBe(true);
  });

  it("folds the notes with the rest of the small print, closed by default", async () => {
    await draw("estimate");
    const DISAGREE = "These gauges differ by 46 points. Different parts of this watershed are doing different things. The range above covers what all the gauges say. The range is not their average.";
    const DAM = "A dam controls this water. The reading is real. But dam releases change the reading as much as the weather does. A low river here can mean the dam gate is shut, not that the weather is dry.";
    // SHUT: the notes are not on screen.
    expect(screen.queryByText(DISAGREE)).toBeNull();
    expect(screen.queryByText(DAM)).toBeNull();
    // OPEN: under the donor list, in the order they were said before P16, above the explainer.
    openFold();
    const fold = screen.getByRole("button", { name: CONDITIONS_WORDS.fold });
    const order = [screen.getByLabelText(CONDITIONS_WORDS.donorList), fold,
                   screen.getByText(DAM), screen.getByText(DISAGREE),
                   screen.getByText(CONDITIONS_WORDS.explainer), screen.getByText("SOURCES")];
    for (let i = 1; i < order.length; i++)
      expect(precedes(order[i - 1]!, order[i]!), `item ${i} after item ${i - 1}`).toBe(true);
  });

  it("(T300) shuts the model's information and the Centre's disclaimer; ELF alone is said, and both open on a press", async () => {
    await draw("forecast");
    const DISCLAIMER = "USERS OF THIS DATA MUST ACCEPT ALL RESPONSIBILITY FOR THE USE AND "
      + "INTERPRETATION.";
    const run = forecastRunLine({ model: "ELF", issuedAt: "2026-08-30T00:00:00Z", horizonDays: 30 });
    // (T398) ELF is opt-in: the reader draws it; then it is the only model with one here — said, not hidden …
    fireEvent.click(await screen.findByTestId("chart-model-ELF"));
    await waitFor(() => expect(screen.getByTestId("only-elf").textContent).toBe(CONDITIONS_WORDS.onlyModel("ELF")));
    // … but the model's information and the disclaimer are shut: one "About this forecast", one "Sources and notes"
    expect(screen.queryByText(DISCLAIMER)).toBeNull();
    expect(screen.queryByTestId("about-forecast")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: CONDITIONS_WORDS.aboutForecast }));
    // the fixture's run is weeks old on any real clock: past the forecast's 36 h line (core staleness.ts), it says so
    const runLine = screen.getByText(run);
    expect(run).toContain("likely out of date");
    expect(screen.getByTestId("about-forecast").textContent).toContain("ELF is a low-water model");
    fireEvent.click(screen.getByRole("button", { name: CONDITIONS_WORDS.fold }));
    const disclaimer = screen.getByText(DISCLAIMER);
    expect(precedes(runLine, disclaimer)).toBe(true);
    expect(CONDITIONS_WORDS.fold).toBe("Sources and notes");
  });

  it("(T398) an ELF-only gauge opens on the measured line; ELF is drawn on a press and switched fully off again", async () => {
    await draw("forecast");
    const off = await screen.findByTestId("chart-model-off");
    // OPENS REAL-TIME: the off entry is the one checked, ELF is offered, nothing speaks for a forecast
    expect(off.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("chart-model-ELF").getAttribute("aria-checked")).toBe("false");
    expect(off.getAttribute("aria-label")).toBe(CONDITIONS_WORDS.key.realtimeLabel(true));
    expect(screen.queryByTestId("only-elf")).toBeNull();
    expect(screen.queryByRole("button", { name: CONDITIONS_WORDS.aboutForecast })).toBeNull();
    // ON: the reader draws ELF
    fireEvent.click(screen.getByTestId("chart-model-ELF"));
    await waitFor(() => expect(screen.getByTestId("chart-model-ELF").getAttribute("aria-checked")).toBe("true"));
    expect(screen.getByTestId("chart-model-off").getAttribute("aria-checked")).toBe("false");
    expect(screen.getByTestId("only-elf")).toBeTruthy();
    // OFF AGAIN: always offered
    fireEvent.click(screen.getByTestId("chart-model-off"));
    await waitFor(() => expect(screen.queryByTestId("only-elf")).toBeNull());
    expect(screen.getByTestId("chart-model-off").getAttribute("aria-checked")).toBe("true");
  });

  // ONE SET OF CHIPS IN THE PANEL. The owner's rule (2026-10-20) is not "exactly one control
  // in the app": the Conditions map has its own in the corner (MapScreen.test.tsx), the panel
  // has this one in its header, and both set ONE horizon state (HorizonShared.test.tsx).
  it("has one set of horizon chips in its header, the row's seven days (T1189: Now .. +7, no Change)", async () => {
    await draw("estimate");
    expect(screen.queryByText(chipOf(1))).toBeNull();               // (T367) the days wait in the drop-down
    openDays();
    for (const chip of ["Now", ...[1, 2, 3, 4, 5, 6, 7].map(chipOf)])
      expect(screen.getAllByText(chip)).toHaveLength(1);
  });

  it("hands the tapped horizon to the caller from the header", async () => {
    const { onHorizon } = await draw("estimate");
    openDays();
    fireEvent.click(screen.getByLabelText("Forecast 3 days ahead"));
    expect(onHorizon).toHaveBeenCalledWith(3);
  });

  it("keeps the fold closed by default; opening it adds the small print", async () => {
    await draw("estimate");
    const fold = screen.getByRole("button", { name: CONDITIONS_WORDS.fold });
    expect(fold.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText(CONDITIONS_WORDS.explainer)).toBeNull();
    expect(screen.queryByText("SOURCES")).toBeNull();
    expect(screen.queryByText("This gauge counts this much for these reasons. Almost the same land drains to this gauge as to this spot.")).toBeNull();
    fireEvent.click(fold);
    expect(fold.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(CONDITIONS_WORDS.explainer)).toBeTruthy();
    expect(screen.getByText("This gauge counts this much for these reasons. Almost the same land drains to this gauge as to this spot.")).toBeTruthy();
    expect(screen.getByText("SOURCES")).toBeTruthy();
    expect(screen.getByText(CREDITS[0]!)).toBeTruthy();
  });

  it("gives the no-gauge case the same order: headline, its detail, the fold", async () => {
    await draw("none");
    const order = [screen.getByText(CONDITIONS_WORDS.noEstimate),
                   screen.getByText(donorReason("no-station")),
                   screen.getByText(noGaugeSentence()),
                   screen.getByRole("button", { name: CONDITIONS_WORDS.fold })];
    for (let i = 1; i < order.length; i++) expect(precedes(order[i - 1]!, order[i]!)).toBe(true);
    // No horizon control where there is no estimate to move.
    expect(screen.queryByText(chipOf(1))).toBeNull();
  });
});
