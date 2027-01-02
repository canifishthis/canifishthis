/**
 * WHAT THE WATER IS DOING, finished for the conditions panel (`useConditionsView`): the speaker, the donor answer with
 * its routes, the route map's colouring, the lead gauge's reading or its quiet head, and the gauge switcher.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { leads, speaks, speakerFit, leadOver, usualShares, belowDam, panelStations, smallWaterText, throughLakeStations, type DonorRow, type Horizon, type PanelAnswer, type PanelRoute, type Parameter, type Quantity,
         type WaterSource, type SectionId, type StationId } from "@app/data";
import { ICE_LINE, aheadDays, CONDITIONS_WORDS, donorLastReport, FORECAST_DAY_WORDS, forecastDayMark, forecastDayName,
         forecastFigureLine, gaugeElsewhereSentence, donorReads, donorSilent, donorState, leadGapLine, LEVEL_ONLY_LEAD, freshness, gaugeCountLine, noGaugeSentence, noSignalSentence, noSignalSince,
         ownGaugeMap, readingAgeLine, readingHeading, readingIn, levelApartLine, readingStanding, standingLong, shownParameter, stageLine, stateAt,
         type ConditionsFit, type SectionKey, type Standing, bcMidnight, readingCurrentNow, shiftDay, wallIso, now } from "@app/core";
import { readingAt, READING_REUSE_MS, stationReading, useGaugeTrace, useStationReading, type Conditions } from "../hooks";
import { askOnce, cardParameters } from "../answers";
import { measuredLine } from "../outlook";
import { isPrerendering, useAsync, type Async } from "../async";
import { faultState, useAskAgain, useRetried } from "../askAgain";
import { useStationNames } from "../stationNames";
import { useBcToday } from "../today";
import { routeLabels, routeValues, type RouteColourVM } from "../routeColour";
import { useGaugesElsewhere, useLastReports, useListed, useNoSignal, type PanelFeed } from "./feed";
import { useJoinedRoutes, usePanelAsk, usePanelStandings, useRoutes, useSpeaker } from "./standings";
import { gaugeChoiceGroups, gaugeChoices, standsAlone, useGaugeSides, type GaugeChoiceVM, type GaugeGroupVM,
         type GaugeSides } from "./donor";

/** The lead station's own reading, finished. */
export interface ReadingVM {
  heading: string;
  /** (T367) the gauge's name as sourced: the gauge card's title */
  title: string;
  figure: number;
  unit: string;
  /** Which quantity `figure` is. */
  quantity: Parameter;
  /** The stage beside a discharge, where the station has both. */
  stage: string | null;
  /** (T567) Every quantity the station reported, so the card can show the one the chart is about. */
  figures: Readonly<Partial<Record<Parameter, number>>>;
  /** (T830) The quantities the publisher says it reports live, ranked or not; null on a feed from before it. */
  reports: readonly Parameter[] | null;
  /** (T1047) Quantities it carries live on another zero than its record (`Conditions.offRecord`); [] when none. */
  offRecord: readonly Parameter[];
  /** (T1845) core `ICE_LINE` where ice can make the reading too high; null otherwise. */
  ice: string | null;
  /** (T2103) the tide moves its level, by the feed or by the release (the feed's index may lack the gauge); also while the release is not read yet: no word for a rise or a fall there */
  tidal?: true;
  /** (T567) On a forecast day, whose this figure is: "Today's reading" (the day asked has its own line, `forecast`); else null. */
  scope: string | null;
  /** (T567) On a forecast day, the lead gauge's forecast for the day asked, finished; null on Now / Change or without a row. */
  forecast: string | null;
  standing: string;
  /** (T367) the reading's percentile, 0–1, for the standing's dot in the map's colour; null without a record */
  percentile: number | null;
  /** (T1950, T2022) A last reading kept on the page (no signal, or the gauge's own file did not come): figure and time, no rank, no colour, not "now". */
  notNow?: true;
  /** (T2196) the rank of this reading by the gauge's own file, where the index ranked another reading (`Reading.ownRank`): for the page about this gauge alone */
  ownRank?: number;
  /** (T1867) the same two for the OTHER quantity the station reads, where the feed ranks that one by its own past years */
  others: Readonly<Partial<Record<Parameter, { standing: string; percentile: number }>>>;
  /** (T1867) Under Level: the flow stands far from the level, and why; null where the two agree or one has no rank. */
  levelApart: string | null;
  age: string;
  /** (T1685) the same for each quantity: the card shows the one the chart is about, which can be read at another time */
  ages?: Readonly<Record<Parameter, string>>;
  /** (T2196) the same in few words for the page's head ("Measured today, 1:45 pm"); null where `age` has more to say */
  measured?: Readonly<Record<Parameter, string | null>>;
}

/**
 * (T1039) THE READING'S QUANTITY AND FIGURE, or null: the publisher's declared quantity (T106, `shownParameter`) when the
 * reading has a value in it. What the gauge card's reading says, and what its chart is told the station reads (the Conditions
 * card here, the public gauge page through `useStationChart`'s `readingQuantity`), so the two cannot pick differently.
 */
export function readingQuantityOf(c: Pick<Conditions, "discharge" | "level" | "parameter">): { quantity: Parameter; figure: number } | null {
  const quantity = shownParameter(c);
  const figure = quantity ? readingIn(c, quantity) : null;
  return quantity && figure !== null ? { quantity, figure } : null;
}

/**
 * (T581, T580 F7) THE ONE CURRENT VALUE of the lead gauge in a quantity: what the card prints and what the alert editor
 * prefills and says is "now". Null where the station did not report that quantity.
 */
export function currentFigure(reading: Pick<ReadingVM, "figures" | "notNow"> | null, quantity: Parameter): number | null {
  if (reading?.notNow) return null;
  return reading?.figures[quantity] ?? null;
}

/** A quiet donor at the head of the chart, in core's words. */
export interface QuietVM { heading: string; title: string; reads: string; lastReport: string }

/**
 * THE QUIET HEAD, at the horizon the sheet is on: a day ahead with no forecast is a missing forecast, as the silent
 * line under the table says it — never "Not reporting today" over a gauge that reported last night (review
 * 2026-10-22).
 */
export function quietHead(name: string, row: DonorRow, ref: number, horizon: Horizon): QuietVM {
  return { heading: readingHeading(name), title: name, reads: donorReads(row, { ref, now: now(), horizon }),
           lastReport: donorLastReport(row.observedAt) };
}

/** A gauged lake's own station with no reading: whose it is, that it is quiet, when it last reported (core words). */
export function lakeQuietHead(name: string, observedAt: string | null, ref: number, horizon: Horizon,
                              zone?: string, noSignal: string | null = null, percentile: number | null = null): QuietVM {
  return { heading: readingHeading(name), title: name,
           reads: noSignal && !horizon ? noSignalSentence(noSignal, now(), "level", zone) : donorReads({ percentile, observedAt }, { ref, now: now(), horizon }),
           lastReport: donorLastReport(observedAt) };
}

export interface ConditionsVM {
  /** Who speaks for the section (`useSpeaker`) is still being looked up. */
  loading: boolean;
  /** (T1689) Who speaks for the section, or its panel, could not be read: draw the failure and Try again, never "no gauge". */
  failed: boolean;
  /** The day everything is for — the caller's, or today when it chose none. */
  day: Date;
  /** (T830) The instant it is asked at: a picked day's B.C. midnight, today the clock (the gauge switch's and the rows'). */
  ref: number;
  /** The donor answer with its routes, for `DonorPanel`. */
  panel: PanelAnswer;
  /** The reaches between here and every donor. */
  chain: readonly SectionKey[];
  /**
   * Each of those reaches coloured by its own percentile, for the route map — through the colouring engine
   * (`standing`); see `routeColour.ts`.
   */
  route: RouteColourVM;
  /**
   * (T508) Every first answer this view draws is in (who speaks, the panel, its routes, the lead's reading): what is
   * shown now is what stays — a held pane's "ready" (`ConditionsPanel`). Refreshes after it (a feed tick) change values
   * in place.
   */
  settled: boolean;
  /** The station the chart and the reading are about. */
  lead: StationId | null;
  select: (station: StationId) => void;
  /** (T971) The quantity the estimate card is ranked in: Flow, whatever the gauge card shows; Level only where no gauge answers in flow. */
  estimateQuantity: Quantity;
  /** Null when the lead gauge has no reading: draw `quiet` if it is set, else `noGauge`. */
  reading: ReadingVM | null;
  /**
   * The lead is one of the panel's donors and has no reading (a quiet gauge picked in the switch, or every donor
   * quiet): whose it is, what it reads today and when it last reported, from core. NOT the no-gauge refusal — the
   * panel's gauges speak for this water, one of them is only silent today (review 2026-10-21).
   */
  quiet: QuietVM | null;
  /** True where nothing speaks for the section (`speakerFor` null): draw `noGauge`, the refusal. */
  refuse: boolean;
  /** Null below a big dam (T2216): the estimate's own reason says it. */
  noGauge: string | null;
  /** (T1851) This water's own gauges that report now and may not speak for this part: a row to each, under `noGauge`. */
  elsewhere: readonly { station: StationId; name: string }[];
  /**
   * (T1560, owner 2026-12-13: "the map showing how the overall one was determined") EVERY gauge the headline uses (the panel's
   * core with a usual share above 0: `usualShares`) with its route to the spot and that share, only where the panel could not answer (`no-station`, `offline`: its donor map has no rows to draw). Null otherwise.
   * Not the one matched gauge: the headline is the whole panel's, and the box below picks its own gauge.
   */
  members: readonly (PanelRoute & { share: number })[] | null;
  /** The chart's gauge switcher — see `gaugeChoices`. */
  gauges: readonly GaugeChoiceVM[];
  /** (T168) The switcher grouped (`gaugeChoiceGroups`); null: draw `gauges` as one run. */
  gaugeGroups: readonly GaugeGroupVM<GaugeChoiceVM>[] | null;
  /** (T568/T567) The forecast day asked, for the chart's mark beside today's: its clock instant and words; null on Now / Change. */
  ahead: { at: number; label: string } | null;
  /** (owner 2026-11-10) No gauge of this water answers in flow that day: the lead was chosen on level; the card says so. */
  leadNote: string | null;
  /**
   * (T823, owner 2026-11-16: "Allow, with a warning") The gauge shown (the lead or the reader's pick) is one the release
   * flags as much bigger than this water: its sentence, word for word (`smallWaterText`); null otherwise.
   */
  smallWater: string | null;
  /** (T168) Each station's side, for the donor panel; null until read. */
  sides: GaugeSides;
  /** (T2196) whether a gauge is on this water has been read: until then, or where it can't be, nothing says that there is none */
  sidesKnown: boolean;
  /** (T2207) still being read: who speaks, which gauges are on this water and which one is matched to it, the estimate, the lead's reading. Until then it is not known which page the water has */
  deciding: boolean;
  /** (T168) "2 gauges on this water · 5 estimating from other waters · 6 not reporting" (core `gaugeCountLine`). */
  count: string | null;
  /**
   * (T817) A gauged lake's own station, for its route map: where it stands and what its dot says (core `ownGaugeMap`).
   * A lake has no donors, so its map held "you are here" alone, framed on a point in open water. Null for a panel.
   */
  own: { station: StationId; name: string; lat: number; lon: number; label: string; key: string; live: boolean } | null;
}

/**
 * (T817) WHAT EACH GAUGE THAT SPEAKS FOR THIS SECTION MEASURES — its quantities as the bundle records them
 * (`gaugeParameters`, through the same answer the card's toggle reads, `useGaugeParameters`) — for core's
 * `conditionsOpening`. Ready with [] where nothing speaks.
 * (T1043) and what each reports live today (its reading's `reports`), joined as the card joins them (`cardParameters`):
 * Gun Creek (08ME030) has a level band only and reports a live flow, so its water is not "level only", and the switch
 * and the note at the top say the same thing. A live unranked flow is still flow.
 */
export function useSpeakerMeasures(source: WaterSource, section: SectionId | null, /** (T1689) `AskAgain.n` */ retry = 0):
  Async<readonly (readonly Parameter[])[]> {
  const spoken = useSpeaker(source, section, retry);
  const speaker = spoken.state === "ready" ? spoken.value.speaker : null;
  const stations = speaker === null ? "" : speaker.kind === "lake" ? speaker.station
    : panelStations(speaker.panel).join(",");
  // (T2143) a gauge nearby speaks for flow alone, whatever else it measures
  const flowOnly = speaker?.kind === "panel" && speaker.panel.near ? new Set(speaker.panel.near.members.map((m) => m.station)
    .filter((s) => !speaker.panel.members.some((m) => m.station === s))) : null;
  const got = useAsync(
    () => Promise.all((stations ? stations.split(",") as StationId[] : []).map(async (st) => {
      const [banded, live] = await Promise.all([
        askOnce(source, `params:${st}`, () => source.gaugeParameters(st)),
        askOnce(source, `reading:${st}`, () => stationReading(source, st), READING_REUSE_MS),
      ]);
      const all = cardParameters(banded, live?.reports);
      return flowOnly?.has(st) ? all.filter((p) => p === "discharge") : all;
    })),
    `measures:${section ?? ""}:${stations}`,
    spoken.state === "ready",
  );
  return spoken.state === "failed" ? spoken : got;
}

/**
 * (T1342) DOES A GAUGE FIT THIS SECTION, for the water's view strip: "none" only once `useSpeaker` has answered and `speakerFit`
 * (the decision the view's own refusal reads) says none. "unknown" while it loads, on a failure, with no section (rule 32) and
 * in the SEO prerender (the page then goes plain, then grey once, as every loading fact does).
 */
export function useConditionsFit(source: WaterSource, section: SectionId | null): ConditionsFit {
  const asked = isPrerendering() ? null : section;
  const spoken = useSpeaker(source, asked);
  if (asked === null || spoken.state !== "ready") return "unknown";
  return speakerFit(spoken.value.speaker);
}

/**
 * WHAT THE WATER IS DOING, finished for the conditions panel.
 *
 * `day` is the chosen day (null: today, read once per mount); `horizon` is how far past it.
 * `opts` carries the live feed and the quantity the map is painting, so the sheet answers
 * the same question the colour does.
 */
export function useConditionsView(
  source: WaterSource, section: SectionId | null, day: Date | null, horizon: Horizon,
  opts: { feed: PanelFeed | undefined; quantity: Quantity;
          /** (T1516) the gauge the card opens on (a link's `gauge=`), until the reader picks; one the water does not list is no pick (`speaks`) */
          start?: StationId | null;
          /** (T1689) `AskAgain.n`: a failed read is asked again when it moves */
          retry?: number },
): ConditionsVM {
  const { feed, quantity, start = null, retry = 0 } = opts;
  const spoken = useSpeaker(source, section, retry);
  const speaker = spoken.state === "ready" ? spoken.value.speaker : null;
  // (T2025) the matched gauge and the routes to the gauges are lost with the same file: asked again with the rest, and by themselves where only
  // they were lost (the answer stands without them, so nothing is said)
  const askWay = useAskAgain(), way = retry + askWay.n;
  const traced = useGaugeTrace(source, section, way);
  // (T296) the routes first: a member whose route crosses a lake is weighed as such once they are walked (the answer
  // shows at once without them, and is refreshed in place)
  const walked = useRoutes(source, section, way), routes = walked.state === "ready" ? walked.value : null;
  const waySt = [traced, walked].map((r) => (r.state === "failed" ? faultState(r.error) : r.state));
  useRetried(askWay, waySt.includes("failed") ? "failed" : waySt.includes("loading") ? "loading" : "ready", String(section ?? ""));
  const lakes = useMemo(() => throughLakeStations(routes), [routes]);
  // (T584, T580 F6) THE GAUGE PICK IS THE SECTION'S: it is dropped when the section changes (a part step, a new water), so
  // every way into a part leads with the same gauge; the reader's span and model are kept apart (`useChartPrefs`)
  const [pick, setPick] = useState<{ section: SectionId | null; station: StationId } | null>(null);
  // (T1560, owner 2026-12-13: "typically defaulted to the primary gauge") THE BOX OPENS ON THE PRIMARY GAUGE, the one the release
  // matched to this reach (`section_gauge`), when it is one of the panel's; a link's gauge or the reader's pick replaces it. Only
  // the box (chart, reading, its own gauge list) reads this: the headline, the map's colours and the route map are the panel's.
  const primary = traced.state === "ready" && speaks(speaker, traced.value.station) ? traced.value.station as StationId : null;
  const select = useCallback((station: StationId) => setPick({ section, station }), [section]);
  // (owner 2026-11-10) ONE LEAD per water and day, chosen in FLOW whatever the chart shows (`leadOver`); level ranks it
  // only where no gauge answers in flow. The two asks are the same ones the rows come from (cached; one of them is `asked`).
  const flowAsk = usePanelAsk(source, feed, section, "discharge", horizon, lakes, retry);
  const levelAsk = usePanelAsk(source, feed, section, "level", horizon, lakes, retry);
  const rowsBy = { discharge: flowAsk.value.rows, level: levelAsk.value.rows };
  const want = quantity === "level" ? "level" : "discharge";
  // (T1561, owner 2026-12-13: "it should drive all") THE BOX FOLLOWS THE STRIP: it opens on the primary (matched) gauge only where that gauge
  // reports the quantity the estimate is in; else on the heaviest member of that estimate that does. A link's gauge or the reader's pick wins.
  // under Change (flow's mode) who reports flow is asked of today's rows: the change horizon ranks no member on its own
  const flowNow = usePanelAsk(source, feed, section, "discharge", horizon === "change" ? 0 : horizon, lakes, retry);
  const estRows = leadOver(speaker, rowsBy, null, want).ranked === "level" ? rowsBy.level : flowNow.value.rows;
  const primaryReports = primary !== null && estRows.some((r) => r.station === primary && leads(r));
  const fallback = speaker?.kind === "panel" && !primaryReports ? estRows.find(leads)?.station as StationId | undefined : undefined;
  // (T2143) where gauges nearby answer the flow, the matched gauge is the box's own only if it is one of them, or Level is asked and it answers
  const near = speaker?.kind === "panel" ? speaker.panel.near : undefined, unfit = !!near && !primaryReports && !near.members.some((m) => m.station === primary);
  const picked = pick && pick.section === section ? pick.station : speaks(speaker, start) ? start : fallback ?? (unfit ? null : primary);
  const { lead, levelOnly, ranked } = leadOver(speaker, rowsBy, picked, want);
  // (T971, owner 2026-11-10 "Flow leads, Level auxiliary") THE ESTIMATE IS THE LEAD'S, NOT THE CARD'S: the panel (estimate
  // card, donor rows, route colours, horizon chips) is asked in Flow whatever the gauge card shows; the card's Flow / Level
  // pick asks the level estimate where the water has one (T1561); else flow, and the box says so (`rankedIn`). Level leads unasked only where no gauge answers in flow (`levelOnly`).
  // (T1561, owner 2026-12-13: "one control driving it ... it should drive all") the picker's Level asks the LEVEL estimate where the water has one
  const estimateQuantity: Quantity = ranked;
  const asked = estimateQuantity === "level" ? levelAsk : flowAsk;
  const panel = useLastReports(feed, useJoinedRoutes(asked.value, routes));
  const nowDay = useBcToday();                  // (T551) rolls over at B.C. midnight
  const today = day ?? nowDay;
  // (T551, T580 F15) THE INSTANT THE DAY IS ASKED AT: a picked day is B.C.'s midnight of it, today is now (read once, again at
  // the roll-over) -- never the day's device-local fields read back as an instant
  // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read when the day changes, not on every render
  const ref = useMemo(() => (day ? bcMidnight(wallIso(day)) : now()), [day, nowDay]);
  // THE ROUTES OF THE MEMBERS THAT SPEAK — the route map's own chain (`donorView`): a silent member has no pin, so its
  // route is not coloured either.
  const chain = useMemo<readonly SectionKey[]>(
    () => [...new Set(panel.rows.filter((r) => !donorSilent(r, { ref, now: now(), horizon }))
                                .flatMap((r) => r.route?.path ?? []))], [panel.rows, today, horizon]);
  const standings = usePanelStandings(source, feed, chain as readonly SectionId[], estimateQuantity,
                                      horizon);
  // THE ROUTE AS THE ENGINE'S CLASSES, kept while the route is. A horizon change re-asks the panel, which answers no rows
  // while it loads and then the same rows as new objects: the chain goes empty and comes back new-but-equal. New labels
  // would make the engine clear the route map twice; the last route of THIS section is kept through the gap instead,
  // and the values (null while the chain is empty: the engine leaves the old colours) relabel when they come.
  const steady = useRef<{ section: SectionId | null; chain: readonly SectionKey[] }>({ section, chain });
  if (chain.length || steady.current.section !== section) steady.current = { section, chain };
  const steadyKey = `${section ?? ""}:${steady.current.chain.join(",")}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const labels = useMemo(() => routeLabels(steady.current.chain as readonly SectionId[]), [steadyKey]);
  const route = useMemo<RouteColourVM>(() => ({ standing: { labels, values: routeValues(labels, standings, horizon) } }),
                                         [labels, standings, horizon]);

  /*
   * THE CHART FOLLOWS THE SPEAKER (T105), the one the map colours by (`speakerFor`): a panel's picked donor, else its
   * heaviest reporting one, any donor, its first member; a lake's own station; nothing where nothing speaks
   * (`sheetLead`). The station `section_gauge` matched to this reach is never read for a reading: for 54,386 sections
   * with no panel it quoted a gauge the map left uncoloured, and a gauged lake (no `section_gauge` row) read nothing.
   */
  const got = useStationReading(source, lead);
  const c = got.state === "ready" ? got.value : null;
  // (T1950) the lead's reading grew too old with no signal: since when
  const lost = useNoSignal(feed, lead);
  const noSignal = panel.rows.find((r) => r.station === lead)?.noSignal ?? (lost.state === "ready" ? lost.value : null);
  // (T2022, Dawson 2026-12-25, isbug-r96-cabin-4) a weak line brought the new list and not the lake gauge's own file: the list says that the
  // gauge reports, so it is never "not reporting", and the last figure stays with its time
  const inList = useListed(feed, speaker?.kind === "lake" ? lead : null), listRow = inList.state === "ready" ? inList.value : null;
  const newer = listRow && got.state === "ready" && !(c && readingQuantityOf(c) && readingCurrentNow(c.observedAt, now())) ? listRow : null;
  const ownReading = { percentile: (newer ?? c)?.percentile ?? null, observedAt: (newer ?? c)?.observedAt ?? null, ...(noSignal ? { noSignal } : {}) };
  // (T168) on this water or a donor: every station that speaks for the section — the panel's members, a lake's own
  const stationKey = speaker?.kind === "panel" ? panelStations(speaker.panel).join(",")
    : speaker?.kind === "lake" ? speaker.station : "";
  const stations = useMemo(() => (stationKey ? stationKey.split(",") as StationId[] : []), [stationKey]);
  const { sides, state: sidesState } = useGaugeSides(source, section, stations);
  const ask = { ref, now: now(), horizon };
  // (T1950) one with no signal is counted too: the line then says nothing, as nobody knows the count; (T2082) nor with a forecast that can't tell the way
  const listed = (r: DonorRow) => donorSilent(r, ask) || ["no-signal", "change-unknown"].includes(stateAt(r, ask)) || (donorState(r, ask).kind === "reads" && r.weight > 0);
  const count = !sides ? null
    : speaker?.kind === "lake"
      ? (got.state === "ready" ? gaugeCountLine([{ side: sides.get(speaker.station) ?? "donor",
                                                   state: stateAt(ownReading, ask) }],
                                                 horizon) : null)
      // (T1561) the count line counts what the list lists: the gauges used, and those not reporting today
      : gaugeCountLine(panel.rows.filter(listed).map((r) => ({ side: sides.get(r.station) ?? "donor", state: stateAt(r, ask) })), horizon,
                       // (T1851) an own gauge the estimate leaves out is still on this water, and a refused answer used no gauge
                       { answered: panel.answer.ok, unused: panel.rows.filter((r) => !listed(r) && sides.get(r.station) === "own").map((r) => donorState(r, ask)) });
  const named = panel.rows.find((r) => r.station === lead)?.route?.name
    ?? (speaker?.kind === "lake" && spoken.state === "ready" ? spoken.value.name : null);
  // (T2110) the routes carry the names and can be late or lost: the release's own list of gauges names it then; the code only where that has none
  const names = useStationNames(lead !== null && !named ? source : null);
  const name = named || (lead && names.get(lead)) || lead || "";

  const dayName = forecastDayName(today, horizon);
  // the chart's own forecast line is about the quantity the card shows: its rows are that quantity's, not the estimate's
  const cardRow = (quantity === estimateQuantity ? panel.rows : (quantity === "level" ? levelAsk : flowAsk).value.rows)
    .find((r) => r.station === lead);
  const ahead = dayName
    ? { at: bcMidnight(wallIso(shiftDay(today, aheadDays(horizon)))) + 12 * 3_600_000,
        label: forecastDayMark(dayName) } : null;
  let reading: ReadingVM | null = null;
  // THE DECLARED QUANTITY (T106): the publisher's `parameter`, the one its percentile is about. 08ME030 reports both
  // and declares level; reading whichever value was present printed its discharge beside the level percentile.
  const rq = c ? readingQuantityOf(c) : null;
  const shown: Parameter | null = rq?.quantity ?? null, figure = rq?.figure ?? null;
  // (T1205) a figure not current by the clock (a kept copy, a feed that stopped) is never the present reading: the quiet head says when it last reported
  // (T1950, Dawson 2026-12-25) but with no signal it stays, with its time and no rank: the gauge was reporting when the phone last asked
  if (c && shown && figure !== null && (noSignal !== null || newer !== null || readingCurrentNow(readingAt(c, shown), now()))) {
    const ageOf = (q: Parameter) => readingAgeLine(freshness(c.fetchedAt, now()), readingAt(c, q), undefined, !!c.kept);
    reading = {
      heading: readingHeading(name),
      title: name,
      figure,
      unit: CONDITIONS_WORDS.unit[shown],
      quantity: shown,
      // (T1685) not a level read at another time than the flow it stands beside
      stage: shown === "discharge" && c.level != null && !c.levelAt && !c.dischargeAt ? stageLine(c.level) : null,
      figures: { ...(c.discharge != null ? { discharge: c.discharge } : {}), ...(c.level != null ? { level: c.level } : {}) },
      reports: c.reports ?? null,
      offRecord: c.offRecord ?? [],
      ice: c.ice ? ICE_LINE : null,
      ...(c.tidal || !routes || routes.some((r) => r.station === lead && r.tidal) ? { tidal: true as const } : {}),
      ...(noSignal || newer ? { notNow: true as const } : {}),
      scope: noSignal || newer ? null : dayName ? FORECAST_DAY_WORDS.today : null,
      forecast: dayName && cardRow
        ? (quantity === "level" && donorState(cardRow, ask).kind === "flow-only" ? leadGapLine(dayName)
           : forecastFigureLine(dayName, donorReads(cardRow, ask))) : null,
      // (T585 F8/F14) a figure the index did not rank says which reading was ranked and which this is; a kept one says so
      // (T1950) the panel over a donor's box has said what the app cannot tell; a lake's own box is the only place to
      standing: noSignal ? (speaker?.kind === "lake" ? noSignalSentence(noSignal, now(), shown) : noSignalSince(noSignal, now()))
        : newer ? readingStanding({ percentile: null, rankedAt: newer.observedAt, observedAt: readingAt(c, shown) })
        : readingStanding({ percentile: c.percentile, standing: c.standing as Standing | null,
                                  ...(c.rankedAt !== undefined ? { rankedAt: c.rankedAt } : {}), observedAt: c.observedAt }),
      percentile: noSignal || newer ? null : c.percentile ?? null,
      ...(c.ownRank !== undefined && !noSignal && !newer ? { ownRank: c.ownRank } : {}),
      others: noSignal || newer ? {} : Object.fromEntries(Object.entries(c.ranks ?? {}).filter(([q]) => q !== shown).map(([q, p]) => [q, { standing: standingLong(p), percentile: p }])),
      levelApart: noSignal || newer ? null : levelApartLine(c.ranks, readingAt(c, "level")),
      age: ageOf(shown),
      measured: { discharge: measuredLine(readingAt(c, "discharge"), !!c.kept), level: measuredLine(readingAt(c, "level"), !!c.kept) },
      ...(c.dischargeAt || c.levelAt ? { ages: { discharge: ageOf("discharge"), level: ageOf("level") } } : {}),
    };
  }

  // (T1560) the panel's routes (every member) where the panel could not answer; the box's gauge never changes them
  const gated = !panel.answer.ok && (panel.answer.why === "no-station" || panel.answer.why === "offline");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the panel and its routes are the whole input; `speaker` is rebuilt per render
  const members = useMemo(() => {
    if (!gated || speaker?.kind !== "panel" || !routes) return null;
    const used = usualShares(speaker.panel);
    const drawn = routes.filter((r) => used.has(r.station)).map((r) => ({ ...r, share: used.get(r.station)! }));
    return drawn.length > 0 ? drawn : null;
  }, [gated, speaker?.kind === "panel" ? speaker.panel : null, routes]);
  const row = reading ? undefined : panel.rows.find((r) => r.station === lead);
  // Said once the reading has been asked for and is not there — not while it is on its way. A gauged lake with nothing
  // to say today is its own gauge gone quiet (the map's sentinel), never the no-gauge refusal (T105 review).
  const quiet: QuietVM | null = got.state === "loading" || reading ? null
    : row ? quietHead(name, row, ref, horizon)
    : speaker?.kind === "lake" || (c && figure !== null) ? lakeQuietHead(name, ownReading.observedAt, ref, horizon, undefined, noSignal, newer?.percentile ?? null)
    : null;

  // (T1851) nothing speaks here, but the water may have a gauge all the same (past a lake or a dam): said, with the way to it
  const refuse = spoken.state === "ready" && speakerFit(speaker) === "none";
  const others = useGaugesElsewhere(source, feed, refuse ? section : null), elsewhere = others.value;
  const failed = spoken.state === "failed" || (speaker?.kind === "panel" && asked.failed) || (refuse && others.state === "failed");

  return {
    loading: spoken.state === "loading",
    failed,
    // (T508) every first answer in: who speaks, the panel and its routes (the route map's chain), the lead's reading
    settled: sidesState !== "loading" && spoken.state !== "loading" && traced.state !== "loading" && (speaker?.kind !== "panel" || (!asked.loading && walked.state !== "loading"))
      && (lead === null || (got.state !== "loading" && (!feed || (lost.state !== "loading" && (speaker?.kind !== "lake" || inList.state !== "loading"))))) && (!refuse || others.state !== "loading"),
    // A LAKE IS READ AT ITS OWN GAUGE: the donor panel says so, not "no gauge on this water" (answerFrom's "no-station"
    // for a section with no panel), which the lake's own reading under it would contradict (T105 review).
    day: today, ref, panel: speaker?.kind === "lake" ? { ...panel, answer: { ok: false, why: "own-gauge" } } : panel,
    chain, route, lead, select, estimateQuantity, reading, quiet,
    // THE REFUSAL ONLY WHERE NOTHING SPEAKS (`speakerFit` none: no speaker, or a panel with no gauges): a panel offline, a lake
    // gone quiet, or a panel with gauges and no catchment area has a gauge that speaks for it, and "No gauge is entitled to
    // speak for this water" over it would be false (T105 review).
    refuse: refuse && others.state === "ready",
    noGauge: elsewhere ? gaugeElsewhereSentence(elsewhere.water, elsewhere.gauges.length) : speaker?.kind === "panel" && belowDam(speaker.panel) ? null : noGaugeSentence(),
    elsewhere: elsewhere?.gauges ?? [],
    // THE MATCH RECORD, only for a station that speaks here: where the panel could not answer, how this reach reaches
    // the one of its donors it was matched to. Never a trace to a gauge the map does not colour by.
    // (T568, shot 2026-11-10) ONLY where the panel has no gauges to draw (`no-station`, `offline`): a refusal that is about
    // the day or quantity asked has its donor map, and this trace's own map stood above it, moving it down the page.
    members,
    gauges: gaugeChoices(panel.rows, lead, { ...ask, alone: standsAlone(panel.answer) }),
    gaugeGroups: gaugeChoiceGroups(panel.rows, lead, { ...ask, alone: standsAlone(panel.answer) }, sides),
    // (T1043) "No gauge here reports flow today" is false where the lead reports a live flow it has no record to rank
    // against (Gun Creek, 08ME030): the card's own line says that, so the note is not drawn
    ahead, sides, sidesKnown: sidesState === "ready" && !(speaker?.kind === "panel" && asked.loading) && spoken.state !== "loading",
    deciding: sidesState === "loading" || spoken.state === "loading" || (speaker?.kind === "panel" && asked.loading) || traced.state === "loading" || (lead !== null && got.state === "loading"), count, leadNote: levelOnly && !noSignal && !reading?.reports?.includes("discharge") ? LEVEL_ONLY_LEAD : null,
    own: speaker?.kind === "lake" && spoken.state === "ready" && spoken.value.at
      ? { station: speaker.station, name, ...spoken.value.at, live: reading !== null && !noSignal,
          ...ownGaugeMap(speaker.station, ownReading, ask) }
      : null,
    smallWater: smallWaterText(speaker, lead),
  };
}
