/**
 * WHAT THE WATER IS DOING. One implementation, every surface.
 *
 * There were two. Tapping a river on the Map tab opened the water sheet's "conditions"
 * face; tapping the same river on the Conditions tab opened a different screen — different
 * layout, different wording, different controls, and one of them had the chart toggles and
 * the other did not. Two answers to one question, in one app, which is exactly the drift
 * AGENTS rule 23 exists to stop. This file is that answer; both surfaces render it.
 *
 * It decides nothing. The answer, the lead station, the reading and every sentence arrive
 * finished from `useConditionsView` in @app/ui (rule 25, P12a); the chart's words are
 * core's (`conditions.ts`). What is left here is drawing, and the chart's own controls.
 */
import { useNarrowWindow } from "./NameValue";
import { useCallback, useContext, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { View, type LayoutChangeEvent, type ScrollView } from "react-native";
import { PageScroll } from "./PageScroll";
import { useRememberedScroll } from "./rememberedScroll";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { bandShort, chartMarkLine, OWN_LAKE_WORDS, gaugeTempLine, CHANGE_LEGEND, CHANGE_WORDS, figureIn, CONDITIONS_WORDS, OTHER_QUANTITY_WORDS, readingRanked, standingRankedIn, waterReportWhere, dayLabel,
         regsDayLink, bcNow, conditionsSourcesOf, type ChartSpan, forecastDash, isForecastModel, NET_WORDS, pathPieces, soleModel, gaugeApart, donorCounted, onThisWater, localDate, now as clockNow, OUTLOOK_WORDS, standing as standingOf, standingLong } from "@app/core";
import { openProbe, type Parameter, type WaterSource, type SectionId, type StationId } from "@app/data";
import type { TileEndpoints } from "@app/map";
import { useEscapeClosesFirst } from "./escapeCloses";
import { changeView, currentFigure, memberMap, useReadingTrend, useTidalMean, useAskAgain, useRetried, useConditionsView, useForecastAttribution, useGaugeTemperature, useStationChart, useUnits,
         noRecordLine, bestGauge, useCreekDays, useGaugesOnWater, useBig, useDam, useDoubt, useForecastFrom, useGaugeOutlook, risesOf, useGaugeShare, usePrefetchGauges, type ChangeVM, type ShareControl, type GaugeChoiceVM, type GaugeGroupVM, type Horizon,
         type AskAgain, type PanelFeed } from "@app/ui";
import { GaugeGroups } from "./GaugeGroups";
import { WaterReportLink } from "./menu/ReportLink";

/** (T569) the gauge feed's version a report names: when the charted station's file was fetched (ISO), else nothing */
const feedStamp = (o: { fetchedAt: number | null } | null): string | null =>
  o?.fetchedAt != null ? new Date(o.fetchedAt).toISOString() : null;
import { GaugeShare } from "./GaugeShare";
import { SharePortContext } from "./SharePortContext";
import { AlertMe } from "./AlertMe";
import { Button } from "./Button";
import { Icon } from "./icons";
import Svg, { Circle, Path } from "react-native-svg";
import { Credits } from "./Credits";
import { LoadingState } from "./LoadingState";
import { OfflineWait, StillLoading } from "./regs/NetWaiting";
import { usePaneReady } from "./shell/paneReveal";
import { DonorPanel, donorTone, rampAt, WIDE_PANEL } from "./DonorPanel";
import { Fold } from "./Fold";
import { MemberMap } from "./MemberMap";
import { About, StationChart } from "./StationChart";
import type { ClarityHere } from "./GaugeBody";
import { DamLine, DoubtLine, LevelBars, NextDaysCard, NowHead, OutlookPending, PastYearCard } from "./GaugeOutlookCards";
import { BestGaugeRow, CreekCards } from "./RiverCards";
import { cardFace, SoftCard, SOFT_PAD } from "./Soft";
import { ViewSwipe, WaterViewsContext } from "./ViewSwipe";
import { LABEL_SCALE, TYPE } from "./type";
import { useCappedScale } from "./textScale";
import { flowRampStops, GUTTER, SPACE, type Palette, round } from "./theme";
import { arrowFocusProps } from "./arrowFocus";
import { hitProps } from "./regs/hit";
import { NoneLine } from "./EmptyState";
import { NavRow } from "./Disclosure";
import { PartPending } from "./regs/NetWaiting";
import { SourceRow } from "./SourceRow";
import { CoachScrollContext, useCoachScroller, useCoachTarget } from "./CoachMarks";

/** what its own name calls the water ("creek"), else what the map does */

/** (T584) the body's wrapper: fills the frame as the bare body did; dimmed while the next part's speaker is looked up */
const KEPT_STYLE = { flexGrow: 1, flexShrink: 1 } as const;

/** The units, from core's one table. */
export const UNIT: Readonly<Record<Parameter, string>> = CONDITIONS_WORDS.unit;

export type Span = ChartSpan;

const W = CONDITIONS_WORDS;
/** (T2103) the arrow before Rising, Steady or Falling: the ones a forecast day's tile draws */
const TREND_ICON = { rise: "moveUp", steady: "moveSame", fall: "moveDown" } as const;

export function ConditionsPanel({ source, section, palette, tiles, theme, colour,
                                  parameter, onParameter, gauge = null, onGauge, from, feed, scroll = true,
                                  footer, credits, horizon = 0, onHorizon, day = null, regsDay, waterLine, lineBox, waterBox, alertWater, reportAbout = null,
                                  noun, clarity, clarityAsk, onGaugePage, note = null, offer = null, holding = false, lead = null, came = null, askAgain, scrollKey = null }: {
  /** (T1568) a block drawn at the top of the scrolling body (a water view's place, parts line and access tags), not pinned over it.
   *  The panel, which owns the body's padding, gives it the full width back: these blocks carry their own gutter (the water frame's). */
  lead?: React.ReactNode;
  /** (T1152) what the web page came with, its own head in it: shown in place of the first loading sign */
  came?: React.ReactNode;
  source: WaterSource; section: SectionId | null; palette: Palette;
  /** The live index, for the donor panel. Absent offline — it then says so. */
  feed?: PanelFeed;
  /** Present, the route panel draws the chain of reaches down to the station. */
  tiles?: TileEndpoints; theme?: string;
  /** The trace colour, so a sheet can tint the chart to its own outcome. */
  colour?: string;
  /**
   * The quantity, when the CALLER owns it (a water's Conditions view, `WaterConditions`: the card's own pick, opening on
   * the map's Flow or Level; T728: never the map's state itself). Left undefined, the panel owns the choice itself.
   */
  parameter?: Parameter; onParameter?: (p: Parameter) => void;
  /** (T1516) The gauge the card's picker opens on (a link's `gauge=`), when the water lists it; the reader's own pick replaces it. */
  gauge?: StationId | null;
  /** (T1851) Open this water where a gauge of its own stands; absent, the refusal has no rows to them. */
  onGauge?: (station: StationId) => void;
  /** Data credits for the foot of the screen, passed down rather than restated. */
  credits?: readonly string[];
  /** Where the reader tapped, so the route map can mark where they are standing. */
  from?: { lat: number; lon: number } | null;
  scroll?: boolean;
  footer?: React.ReactNode;
  /** How far ahead the estimate is for — 0 is now. The caller (Shell) holds it. */
  horizon?: Horizon;
  /** Set the horizon from the sheet — see DonorPanel. Absent, the chips are not offered. */
  onHorizon?: (d: Horizon) => void;
  /** The day the answer is for; null is today. */
  day?: Date | null;
  /**
   * (T582) THE REGULATIONS DAY (the map's day; null is today), for a water's Conditions view: the panel names its own day,
   * marks the regulations day on the chart when it is inside the forecast window, and says when it is past it. Absent (a
   * sheet): no day line. It never moves the panel's own horizon.
   */
  regsDay?: Date | null;
  /** (T2196) the clarity of this stretch by day; absent: none is offered */
  clarity?: ClarityHere;
  /** (T2196) a gauge's own page; absent: no way to it is drawn */
  onGaugePage?: (station: StationId) => void;
  /** (T2171) The question to a reader at the water, under the estimate (`ClarityAsk`). */
  clarityAsk?: ReactNode;
  /** (T1866) What the water is called ("river", "lake"), where the caller knows. */
  noun?: string;
  /** (T175) The water's own sections, kept at every zoom on the route map (`MapProps.waterLine`). */
  waterLine?: readonly SectionId[];
  /** (T1742) Where the water is: its line is read from the atlas file there. */
  lineBox?: readonly [number, number, number, number] | null;
  /** (T175) The water's box, framed with the gauges when there is no tap (`DonorViewOptions.place`). */
  waterBox?: readonly [number, number, number, number] | null;
  /** (T234) The water a gauge alert set here opens (its durable item, its name); absent: the alert names the gauge. */
  alertWater?: { item: string | null; name: string } | null;
  /** (T569) A water's sheet: the facts its "Report a problem" link sends with the gauge, quantity and span (its item id, name, part). */
  reportAbout?: { water: string | null; place: string | null; part: number | null; partLabel: string | null } | null;
  /**
   * (T817) The view's opening line, at the top of the page: a level-only water's "Level only: no flow is measured here."
   * (core `conditionsOpening`, decided by the caller with the quantity it opens on). It says what the lead note would.
   */
  note?: string | null;
  /**
   * (T817) The Flow / Level switch's choices for the WATER (core `conditionsOpening` `offer`), the same whichever is shown;
   * null: what the charted gauge measures (a sheet, or the water's gauges not yet read).
   */
  offer?: readonly Parameter[] | null;
  /** (T817) The caller has not yet decided where the view opens: the first look stays the spinner (never Flow, then Level). */
  holding?: boolean;
  /** (T1689) The caller's own ask, when it reads the same gauges (one Try again for both); absent: the panel's. */
  askAgain?: AskAgain;
  /** The water as opened (`regsScrollKey`), where the page keeps the reader's place (`useRememberedScroll`); absent: none is kept. */
  scrollKey?: string | null;
}) {
  const ownAsk = useAskAgain(), ask = askAgain ?? ownAsk;
  /*
   * THE CARD'S QUANTITY (T728: the caller's pick, which opens on the map's Flow or Level). `parameter` is undefined
   * until a pick under Temperature, which is not a hydrograph.
   */
  // (T2169) which forecast the days are from; a saved day's answer has no pick
  const forecastFrom = useForecastFrom(source, feed, useMemo(() => (section === null || day !== null ? null : { section }), [section, day]));
  const vm = useConditionsView(source, section, day, horizon,
                               { feed, quantity: parameter ?? "discharge", start: gauge, retry: ask.n });
  // (T2005) and by itself while the app is open: a weak line loses the gauges' file and never says "offline"
  const gaugesLost = useRetried(ask, vm.failed ? "failed" : vm.settled ? "ready" : "loading", String(section ?? ""));
  const station = vm.lead;
  // (T530) Share on the card: the charted gauge's public page, offered once the site is known to have one for the station
  // (a title that is only the station number is no name: the address is not made from it)
  const sourced = vm.reading?.title ?? vm.quiet?.title ?? vm.gauges.find((g) => g.station === station)?.name ?? null;
  const ports = useContext(SharePortContext);
  const gaugeShare = useGaugeShare(ports.port, { station, name: sourced !== station ? sourced : null }, ports.hasGaugePage);
  // THE VIEW SWIPE, on this body in a water's views (Regulations · Conditions · Map): the text, the estimate and the
  // reading take it; the maps and the chart are shielded (`MiniMap`, `Hydrograph`), their drags are theirs. The
  // detector sits INSIDE the ScrollView — a browser reads `touch-action` only up to the nearest scroll container.
  const bodySwipe = useContext(WaterViewsContext)?.bodySwipe ?? null;

  // THE CHART BUILT FOR THE WIDTH IT IS DRAWN AT (owner 2026-10-21: "the plot doesnt scale to fill page"): measured here,
  // the paths are made for exactly that box and the labels stay label-sized. (T920) The card's inside: its width less its
  // padding and border, so the plot is drawn 1:1, never scaled down into the card.
  const [chartW, setChartW] = useState(0);
  const measure = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width) - 2 * (SPACE.s3 + 1);
    if (w > 0 && w !== chartW) setChartW(w);
  };
  const link = regsDay === undefined ? null : regsDayLink(regsDay, bcNow());
  // (T1039) THE GAUGE'S CHART, as the public gauge page charts it too (`useStationChart` + `StationChart`): its quantities,
  // span, model pick, series and drawn chart
  const dam = useDam(feed, station);
  const ownGauge = station !== null && (onThisWater(vm.sides?.get(station)) || vm.own?.station === station);
  // (T2196) THE PAGE OF THIS WATER'S OWN GAUGE SHOWS WHAT THAT GAUGE IS COMPARED BY, as the gauge's own page does: it has no Flow / Level switch, so a level-only
  // gauge looked at before must not leave the next one on Level. Only the plain chart, which has the switch, can be turned, and only for its own gauge
  const [turned, setTurned] = useState<{ station: StationId; quantity: Parameter } | null>(null);
  const turnedHere = turned && turned.station === station ? turned.quantity : null;
  const ownQuantity = ownGauge && vm.reading && !vm.reading.notNow ? vm.reading.quantity : null;
  const turn = useCallback((quantity: Parameter) => { if (station) setTurned({ station, quantity }); }, [station]);
  const sc = useStationChart(source, station, { noForecast: dam?.warns === "no",
    ...(ownQuantity ? { parameter: turnedHere ?? ownQuantity, onParameter: turn } : { parameter, onParameter }), followOnly: parameter !== undefined, reports: vm.reading?.reports, readingQuantity: vm.reading?.quantity, offer, horizon, width: chartW, feed,
    // (T1047) a quantity it carries live on another zero than its record: drawn as its line alone
    offRecord: vm.reading?.offRecord,
    // (T582, T604) the horizon's own day AND the regulations day when it is inside the window: all drawn (a chosen
    // Conditions day does not hide the regulations day); the same day is one mark
    days: useMemo(() => [
      ...(vm.ahead ? [{ at: vm.ahead.at, label: vm.ahead.label, kind: "conditions" as const }] : []),
      ...(link?.kind === "inside" ? [{ at: link.at, label: link.mark, kind: "regs" as const }] : []),
    ], [vm.ahead, link?.kind === "inside" ? link.at : null, link?.kind === "inside" ? link.mark : null]),
  });
  const { banded, available, picked, shown, silent, known, charts, span, chart, series, runs, disclaimers } = sc;
  // EVERY DONOR'S CHART, ASKED NOW (owner 2026-10-21: "get all the data when the page opens rather than one gauge at a
  // time when clicked"), so the gauge switch draws from what is already here.
  usePrefetchGauges(source, vm.gauges.map((g) => g.station as StationId), span, picked, sc.pickState.model ?? undefined);
  // (T2103) under Change the page's own headline is what is to come, in the same words: what the water did is not said beside it
  const trend = useReadingTrend(source, station, shown, horizon === "change" ? null : vm.reading, !!vm.reading?.ice);
  const mean = useTidalMean(source, station, shown, vm.reading);
  const tint = colour ?? palette.live;
  // THE EXPECTED CHANGE (T52), under Change only: each model's own words for the charted gauge, its days as a line with
  // the peak marked, and the Province's attribution as the feed carries it — decided in @app/ui (`changeView`).
  const attribution = useForecastAttribution(feed);
  const temperature = useGaugeTemperature(feed, station), units = useUnits();
  const change: ChangeVM | null = horizon === "change" && series.state === "ready"
    ? changeView(runs, vm.day, attribution, { width: Math.max(160, (chartW || 276) - CHANGE_AXIS), height: 120 },
                 series.value?.change ?? null, series.value?.changeFrom, series.value?.changeUnknown) : null;

  // (T2196) THE RIVER PAGE: this water's own gauge, its next days and past years; with none that speaks now, the estimate by day
  const o = useGaugeOutlook(source, station, shown, clarity?.on, known && ownGauge, dam, feed), big = useBig(feed, station, shown), doubt = useDoubt(feed, station, shown);
  const { days: creek, reading: creekReading, doubt: creekDoubt } = useCreekDays(source, feed, ownGauge && vm.reading ? null : section, ask.n, clarity?.on);
  const onWater = useGaugesOnWater(source, feed, ownGauge && vm.reading ? null : section);
  const [pageW, setPageW] = useState(0);

  // (T456) the walkthrough: its Flow / Level and 72 h / Year steps see (and Show me sets) the chart's two toggles, and the
  // page scrolls a step's control into view
  const coachScroll = useCoachScroller();
  const { el: placeEl, track: trackPlace, ...place } = useRememberedScroll(scrollKey);
  const coachRef = coachScroll.ref;
  const scrollRef = useCallback((n: ComponentRef<typeof ScrollView> | null) => { placeEl.current = n; coachRef(n); }, [placeEl, coachRef]);
  const readingRing = useCoachTarget("cond:reading");

  // (T508) DRAWN WHOLE: every first answer in (who speaks, the panel and its routes, the reading), and the chart's —
  // its quantities known, its record drawn (not loading, not the last chart dimmed while the next loads). What a pane
  // held over the browse map waits for (`shell/paneReveal.ts`), beside the route map's own draw (`MiniMap`).
  const whole = !holding && vm.settled && (station === null || sc.recordLost || (known && (silent || (chart.state !== "loading" && !(chart.state === "ready" && chart.value?.pending)))));
  usePaneReady(whole);
  // (T1569) test bed only: each step of a Conditions open, once per reach, as it is first true (`cond:drawn` on the frame after `whole`)
  const stamped = useRef<{ at: string | null; seen: Set<string> }>({ at: null, seen: new Set() });
  if (openProbe.on()) {
    if (stamped.current.at !== String(section)) stamped.current = { at: String(section), seen: new Set() };
    const stamp = (ev: string, yes: unknown, more?: Record<string, unknown>) => {
      if (yes && !stamped.current.seen.has(ev)) { stamped.current.seen.add(ev); openProbe.stamp(`cond:${ev}`, more); }
    };
    stamp("panel", true, { section });
    stamp("view", !vm.loading);
    stamp("settled", vm.settled, { station });
    stamp("reading", !!vm.reading);
    stamp("known", known);
    stamp("chart", chart.state === "ready" && !chart.value?.pending);
    if (whole && !stamped.current.seen.has("whole")) { stamped.current.seen.add("whole"); openProbe.stampOnFrame("cond:drawn", { station }); }
  }

  // (T584, T580 F11) A PART STEP KEEPS THE LAST BODY, DIMMED, while who speaks for the new part is looked up: this panel
  // stays mounted across a step on one water, and its body (estimate, chart, day strip, scroll place) is not swapped for a
  // spinner and back. The first look at a water, with no body yet, is the spinner.
  const kept = useRef<ReactNode>(null), decided = useRef({ key: "", renders: 0 });
  // (T2207) only across a step on one water: another water's page is never the one that stays (a nameless creek is known by its section)
  const water = reportAbout ? reportAbout.water ?? section : null, keptOf = useRef(water), stepped = keptOf.current !== water;
  if (stepped) { keptOf.current = water; kept.current = null; }
  const wait = () => kept.current !== null
    // the wrapper is the same node whether the body is fresh or kept, so the scroll place survives the step
    ? <View style={{ ...KEPT_STYLE, backgroundColor: palette.page, opacity: 0.45 }} pointerEvents="none" aria-busy testID="conditions-kept" accessibilityElementsHidden>{kept.current}</View>
    : came ? <>{came}<OfflineWait palette={palette} /></> : (
      // (T1568) the head's blocks (place, parts line, access tags) show from the first frame, as they did when pinned
      <View style={{ paddingTop: SPACE.s3, gap: SPACE.s4 }}>
        {lead}
        <LoadingState palette={palette} size={110} label={W.readingWater} style={{ paddingVertical: 48, alignItems: "center" }}><StillLoading palette={palette} feed={feed} /></LoadingState>
        <OfflineWait palette={palette} />
      </View>
    );
  if (vm.loading || holding) return wait();

  const reading = vm.reading;
  // (T830) a quantity the station reads live with no band: Python's line in place of a standing, and no dot
  const noRecord = reading?.notNow ? null : noRecordLine(shown, banded, known, reading?.reports, reading?.offRecord);

  /*
   * THE HEADLINE'S DETAIL ROWS (P16): the lead gauge's own reading — or, where no gauge
   * may speak, the sentence that says so — and the map of every gauge of the panel where the panel
   * could not answer (`vm.members` is null otherwise). They used to stack under the donor
   * list as two more answer-shaped blocks; here they are the working under the answer.
   */
  // (T567, owner's phone 2026-11-09) THE CARD'S FIGURE IS IN THE QUANTITY THE CHART SHOWS, OR IT IS NOT A FIGURE:
  // Fraser at Mission under Flow headed a m³/s chart with "1.548 m · 66th percentile" (its level). A gauge that
  // reports the other quantity only says so, in the words its row and its dot say.
  const otherOnly = reading && reading.quantity !== shown && reading.figures[shown] == null;
  // (T567) the station reports the asked quantity too, but its standing was ranked in the other: the figure of the asked
  // one, with the standing said to be the other's — never the other quantity's figure under this chart
  const figure = reading ? reading.figures[shown] ?? reading.figure : 0;
  // (T1867, owner 2026-12-24) that figure's own rank where the feed has one: the box above says the level under Level, and so does this one
  const others = reading && reading.quantity !== shown ? reading.others[shown] ?? null : null;
  const at = others ?? reading;
  /** the figure's place among past years, for its dot and a lake's own answer; null: not ranked */
  const told = at?.percentile != null && !noRecord ? at.percentile : null;
  // (T2196) a number newer than the one the list of gauges compared has its own rank in the gauge's file
  const newer = ownGauge && reading && told === null && !noRecord && reading.quantity === shown ? reading.ownRank ?? null : null;
  const rank = told ?? newer;
  // (T2144) the box above and this gauge say different words: one line says why. Today's, in the quantity the box is ranked in
  const apart = told !== null && horizon === 0 && shown === vm.estimateQuantity && vm.panel.answer.ok && station
    ? gaugeApart({ estimate: vm.panel.answer.value.percentile, gauge: told, name: reading!.title, station,
                   counted: vm.panel.rows.filter((r) => r.weight > 0 && donorCounted(r)).map((r) => r.station) }) : null;
  // (T581) the station's quantities not yet known and the asked one not among the reading's: nothing is said yet, rather than
  // a claim about the other quantity or its figure under this chart (the pane waits for `known` before it is shown)
  const undecided = reading && !known && !sc.recordLost && reading.figures[shown] == null;
  const readingRows = undecided ? null : reading && otherOnly ? (
        <View ref={readingRing} collapsable={false} style={{ gap: SPACE.s1 }}>
          <Text testID="reading-other-quantity" style={{ ...TYPE.bodyStrong, color: palette.ink }}>
            {reading.notNow ? reading.standing : OTHER_QUANTITY_WORDS[reading.quantity].reads}
          </Text>
          {reading.forecast && <Text testID="reading-forecast" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{reading.forecast}</Text>}
          {/* (T2144) the way to the reading, where the sentence is read */}
          {!reading.notNow && reading.quantity === "level" && (
            <Button palette={palette} kind="ghost" label={CONDITIONS_WORDS.seeLevel} testID="reading-see-level" onPress={() => (onParameter ?? sc.pick)("level")} />
          )}
        </View>
  ) : reading ? (
        <View ref={readingRing} collapsable={false} style={{ gap: SPACE.s1 }}>
          {/* (T567) on a forecast day this figure is TODAY'S, said so; the day asked has its own line below */}
          {reading.scope && <Text testID="reading-scope" style={{ ...TYPE.metaBold, color: palette.sub }}>{reading.scope}</Text>}
          {/* (T367) whose reading this is is the card's title, over it; when it was taken is the card's foot */}
          {/* (T367) THE FIGURE AS A STAT: large in the display face, its unit small beside it, the stage after a dot —
              the monospace figure in the chart's teal read as code beside the rest of the card */}
          <View style={{ flexDirection: "row", alignItems: "baseline", columnGap: SPACE.s2, flexWrap: "wrap" }}>
            <Text testID="reading-figure" style={{ ...TYPE.title, color: palette.ink }}>{figureIn(figure, shown)}</Text>
            <Text style={{ ...TYPE.bodyStrong, color: palette.sub }}>{UNIT[shown]}</Text>
            {/* BOTH NUMBERS WHERE THERE ARE BOTH. */}
            {reading.quantity === shown && reading.stage && (
              <Text style={{ ...TYPE.body, color: palette.sub }}>{`· ${reading.stage}`}</Text>
            )}
          </View>
          {trend && (
            <View testID="reading-trend" style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
              <Icon name={TREND_ICON[trend.key]} colour={palette.ink} size={24} />
              <Text style={{ ...TYPE.name, color: palette.ink, flexShrink: 1 }}>{trend.word}</Text>
            </View>
          )}
          {/* (T2144) a tidal gauge is ranked by a whole day's average, not by the figure above */}
          {mean && rank !== null && <Text testID="reading-mean" style={{ ...TYPE.body, color: palette.ink }}>{mean.line}</Text>}
          {/* (T1845) in ice water the rank is left out: the ice line says why; (T2211) not what the app can't tell now */}
          {reading.ice && !readingRanked(reading) && !reading.notNow ? null : <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
            {rank !== null && theme ? (
              <View testID="reading-dot" style={{ width: 10, height: 10, borderRadius: round(10),
                                                  backgroundColor: rampAt(flowRampStops(theme), rank) }} />
            ) : null}
            <Text testID={noRecord ? "reading-no-record" : undefined} style={{ ...TYPE.bodyStrong, color: palette.ink, flexShrink: 1 }}>
              {noRecord ?? others?.standing ?? (reading.quantity === shown || !readingRanked(reading) ? reading.standing : standingRankedIn(reading.standing, reading.quantity))}
            </Text>
          </View>}
          {apart && <Text testID="reading-apart" style={{ ...TYPE.body, color: palette.ink }}>{apart}</Text>}
          {shown === "level" && !noRecord && reading.levelApart && <Text testID="reading-level-apart" style={{ ...TYPE.meta, color: palette.ink }}>{reading.levelApart}</Text>}
          {reading.ice && <Text testID="reading-ice" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{reading.ice}</Text>}
          {reading.forecast && <Text testID="reading-forecast" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{reading.forecast}</Text>}
        </View>
  ) : vm.quiet ? (
        // A QUIET DONOR AT THE HEAD OF THE CHART (review 2026-10-21): whose it is, that it is silent today and when it
        // last spoke — in the reading's place, under the switch. Never the no-gauge refusal: the headline answered.
        <View style={{ gap: SPACE.s1 }}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{vm.quiet.reads}</Text>
        </View>
  ) : station && !vm.settled ? (
        // (T584) the reading's place is kept while it loads, so the chart does not jump down when it arrives
        <Text testID="reading-pending" style={{ ...TYPE.bodyStrong, color: palette.faint }}>{W.readingWater}</Text>
  ) : null;

  /*
   * THE DETAIL ROWS where no gauge leads the chart: the refusal, and the single-station trace where the panel could
   * not answer. A reading — or a quiet donor's last report — sits in the chart block instead, under the switch that
   * picks its gauge and over the plot of the same gauge (owner 2026-10-21).
   */
  const refuse = vm.refuse;
  const memberVM = vm.members ? memberMap(vm.members, { from: from ?? null, place: waterBox ?? null, size: { width: 320, height: 260 } }) : null;
  const detail = refuse || memberVM ? (
    <>
      {refuse && vm.noGauge && <NoneLine palette={palette} size="body">{vm.noGauge}</NoneLine>}
      {/* (T1851) the way to the gauge this water has all the same */}
      {refuse && onGauge && vm.elsewhere.map((g) => (
        <NavRow key={g.station} palette={palette} label={g.name} testID={`gauge-elsewhere-${g.station}`} onPress={() => onGauge(g.station)} />))}
      {memberVM && tiles && theme && <MemberMap vm={memberVM} palette={palette} at={tiles} theme={theme} height={260} />}
    </>
  ) : undefined;

  const view = charts && chart.state === "ready" ? chart.value : null;
  /*
   * (T367, owner 2026-11-04: "all gauge info … should be built into graph look … right now it isnt very cohesive") THE
   * GAUGE CARD: one bordered card that reads top to bottom, the same for the lead gauge, a donor and a lake's own gauge —
   * its title the gauge (a tap opens the gauges behind the estimate, in place of the wrap of station chips), the
   * reading and its standing, the two toggles on one row, the chart with its legend (the models are legend entries,
   * in place of the model selector), and in its foot when the reading was taken.
   */
  const title = reading?.title ?? vm.quiet?.title ?? vm.gauges.find((g) => g.on)?.name ?? station ?? "";
  const foot = reading?.ages?.[shown] ?? reading?.age ?? vm.quiet?.lastReport ?? null;
  const graph = station ? (
    <View testID="gauge-card" onLayout={measure}
          style={{ gap: SPACE.s3, padding: SPACE.s3, borderWidth: 1, borderColor: palette.line,
                   borderRadius: palette.r.box, backgroundColor: palette.card }}>
      {/* (T920) the title row: the gauge picker and Share; the chart's switches moved to the row over the chart */}
      <GaugeTitle palette={palette} title={title} gauges={vm.gauges} groups={vm.gaugeGroups} share={gaugeShare}
                  onPick={(s) => vm.select(s as never)} />
      {readingRows}
      {/* (T1855) the number a tap on the Temperature map was about */}
      {temperature && <Text testID="gauge-temperature" style={{ ...TYPE.body, color: palette.ink }}>{gaugeTempLine(temperature.c, temperature.at, units)}</Text>}
      {vm.leadNote && !note && <Text testID="lead-note" style={{ ...TYPE.meta, color: palette.sub }}>{vm.leadNote}</Text>}
      {/* (T823) a gauge much bigger than this water still speaks for it, with the release's own warning */}
      {vm.smallWater && <Text testID="small-water" style={{ ...TYPE.meta, color: palette.sub }}>{vm.smallWater}</Text>}
      {change && <ChangeBlock palette={palette} change={change} colour={tint} />}
      {/* (T1039) the chart's toggles, the chart and its run's own lines: the one component the gauge page draws too */}
      <StationChart vm={sc} palette={palette} colour={tint} hideChart={!!change || !!otherOnly} />
      {/* THE CARD'S FOOT: when the reading was taken (and how fresh), then the offline note. (T920, owner 2026-11-19: "we
          dont need the data release code just the last date") the data release is not said here */}
      {(foot || view?.asOf) && (
        <View testID="gauge-card-foot" style={{ borderTopWidth: 1, borderTopColor: palette.line, paddingTop: SPACE.s2, gap: 2 }}>
          {foot && <Text style={{ ...TYPE.meta, color: palette.sub }}>{foot}</Text>}
          {view?.asOf && <Text testID="chart-kept-as-of" style={{ ...TYPE.meta, color: palette.sub }}>{view.asOf}</Text>}
        </View>
      )}
    </View>
  ) : null;
  // (T234) ALERT ME: a line on this gauge's quantity, told by the phone's background check (none on the web). (T1694) a gauge of its own:
  // another one picked starts the open editor again, on that gauge's number
  const alert = station && available.includes(shown) ? (
    <AlertMe key={station} palette={palette} source={source}
             target={{ station, stationName: title, quantity: shown, quantities: available,
                       current: currentFigure(reading, shown),
                       water: alertWater ?? null }} />
  ) : null;

  const answered = vm.sidesKnown && creek.some((d) => d.standing !== null);
  const ownPage = answered || (ownGauge && !!reading && !otherOnly && !undecided && !reading.notNow);
  /* (T300) THE FOLD'S FOOT, under "Sources and notes" at the bottom of the page (owner 2026-10-30, who rules that the
     Centre's disclaimer and the credits may be folded): the Centre's disclaimer verbatim while its forecast is drawn, the
     Province's attribution, ELF's low-water statement under Change, then the data credits. */
  const notes: React.ReactNode[] = [];
  for (const disclaimer of new Set([...disclaimers, ...(ownPage && !answered && o.run?.disclaimer ? [o.run.disclaimer] : [])])) notes.push(<Text key={`disclaimer:${disclaimer}`} testID="forecast-disclaimer" style={{ ...TYPE.meta, color: palette.faint }}>{disclaimer}</Text>);
  if (change?.attribution) notes.push(<Text key="attribution" style={{ ...TYPE.meta, color: palette.faint }}>{change.attribution}</Text>);
  // (T2165) a computer model that counts in the estimate is credited in its own words, which the feed's list brings
  for (const c of vm.panel.basis?.credits ?? []) notes.push(<Text key={c} style={{ ...TYPE.meta, color: palette.faint }}>{c}</Text>);
  if (horizon === "change") notes.push(<Text key="lowwater" testID="change-legend-low-water" style={{ ...TYPE.meta, color: palette.faint }}>{CHANGE_LEGEND.lowWater}</Text>);
  if (credits?.length) notes.push(<Credits key="credits" palette={palette} lines={credits} />);
  const small = notes.length ? <View style={{ gap: SPACE.s3 }}>{notes}</View> : undefined;

  /* (T1689) THE GAUGES COULD NOT BE READ: said as the app says any part that cannot come, with Try again; never "no gauge" */
  const lost = gaugesLost
    ? <PartPending palette={palette} what={NET_WORDS.part.gauges} state="failed" onRetry={ask.again} testID="conditions-failed" /> : null;

  /* ONE READING ORDER, decided in `DonorPanel`: header → headline → detail → chart → map (T920) →
     donors → the day strip (`footer`, T506) → the fold, last (Sources and notes: the credits, the disclaimer). */
  // (T2103) a lake read at its own gauge answers in the top box, where the level is current and ranked by its own past years
  const ownAnswer = vm.own && station === vm.own.station && horizon === 0 && shown === "level" && reading && !reading.notNow && !undecided && !otherOnly
    && rank !== null && (others !== null || reading.quantity === shown)
    ? { percentile: rank, rows: [{ label: OWN_LAKE_WORDS.level, value: `${figureIn(figure, shown)} ${UNIT[shown]}` }, { label: OWN_LAKE_WORDS.from, value: OWN_LAKE_WORDS.gauge }], note } : null;
  const panel = (
    <DonorPanel palette={palette} value={vm.panel} day={vm.day} askedAt={vm.ref} at={tiles} theme={theme}
                  // (T920, owner 2026-11-19: "Turn this into just a legend not a selector for the chart") the gauge list is a
                  // legend: no `onSelect`; the chart's gauge is picked only in the gauge card's title. `selected` still marks it on the map.
                  from={from} selected={station} horizon={horizon}
                  chain={vm.chain} standing={vm.route.standing}
                  quantity={parameter ?? "discharge"} rankedIn={vm.estimateQuantity}
                  // the page above shows the gauge itself: the fold keeps what the answer rests on, and no second chart
                  detail={detail} chart={ownPage ? null : graph}
                  foot={small} sources={<SourceRow vm={conditionsSourcesOf()} palette={palette} testID="conditions-sources" />} holdKey={`${section ?? ""}:${String(horizon)}:${vm.day.toDateString()}`} sides={vm.sides} count={vm.count} waterLine={waterLine} lineBox={lineBox} place={waterBox}
                  own={vm.own} ownAnswer={ownAnswer} {...(noun ? { noun } : {})} />
  );
  // (T2196) THE PAGE, in one order: the water now, the next days, the past year, the way to the gauge's own page; what it all rests on is one fold
  const today = localDate(clockNow()), own = ownGauge && !!reading && !otherOnly && !undecided && !reading.notNow;
  const lines = own ? [noRecord, rank === null && !noRecord && !reading!.ice ? at!.standing : null, mean && rank !== null ? mean.line : null, reading!.ice, apart, shown === "level" && !noRecord ? reading!.levelApart : null,
                       temperature ? gaugeTempLine(temperature.c, temperature.at, units) : null, note, vm.leadNote && !note ? vm.leadNote : null, vm.smallWater].filter((t): t is string => !!t) : [];
  // with no normal range there are no five rows to draw: the plain chart stands in, as on the gauge's own page
  // (T2213) nor do the five rows fit a level the tide moves: they are of daily averages, and each tide crosses them all
  const swings = shown === "level" && reading?.tidal === true;
  const plain = own && known && (rank === null || swings || (turnedHere !== null && turnedHere !== ownQuantity) || (o.state === "ready" && !o.outlook.rows.length));
  const drawn = own && rank !== null && o.state === "ready" && !plain;
  const best = own ? null : bestGauge(vm.panel.rows, from ?? (waterBox ? { lat: (waterBox[1] + waterBox[3]) / 2, lon: (waterBox[0] + waterBox[2]) / 2 } : null), onWater);
  const based = (
    <View style={{ paddingHorizontal: SOFT_PAD, ...cardFace(palette) }}>
      <Fold plain palette={palette} label={OUTLOOK_WORDS.basedOn} testID="based-on">
        {panel}
      </Fold>
    </View>
  );
  // only the gauges on this water: one of another river would leave the page with no gauge, and no way back to this one
  const here = vm.gauges.filter((g) => onThisWater(vm.sides?.get(g.station)) || vm.own?.station === g.station);
  const pickGauge = here.length > 1 ? <GaugeTitle soft palette={palette} title={title} gauges={here} groups={vm.gaugeGroups?.filter((g) => onThisWater(g.side)) ?? null} onPick={(s) => {
    vm.select(s as never);
    if (parameter === "level" && offer?.includes("discharge") !== false) onParameter?.("discharge");   // each gauge opens on flow where it has one
  }} /> : null;
  const rises = risesOf(drawn ? o : null, big, shown);
  // (T2213) a gauge of this water the estimate does not use stands right under the word it may gainsay, and the page does not say that there is none
  const onIt = best && onWater.some((g) => g.station === best.station) ? best : null;
  const bestRow = best && <BestGaugeRow palette={palette} best={best} onGauge={onGaugePage ? (s) => onGaugePage(s as StationId) : undefined} />;
  const silentRises = ownGauge && !own ? rises : undefined;
  const first = own ? (
    <>
      {pickGauge}
      <NowHead palette={palette} standing={rank !== null ? standingOf(rank) : "no-record"} of={shown} at={rank} day={today} said={newer !== null ? standingLong(newer) : at!.standing}
               flow={reading!.figures.discharge ?? null} level={reading!.figures.level ?? null} average={rank !== null ? mean?.value ?? null : null}
               step={clarity?.on(today) ?? null} clarity={clarity?.colours} rises={rises} dam={dam}>
        {lines.map((t) => <Text key={t} testID="now-line" style={{ ...TYPE.body, color: palette.ink }}>{t}</Text>)}
        {foot && <Text testID="now-age" style={{ ...TYPE.meta, color: palette.sub }}>{reading!.measured?.[shown] ?? foot}</Text>}
      </NowHead>
      {!plain && <OutlookPending palette={palette} o={o} />}
      {plain && (
        <SoftCard palette={palette} testID="plain-chart">
          <View onLayout={(e) => { const w = Math.round(e.nativeEvent.layout.width); if (w > 0 && w !== chartW) setChartW(w); }} style={{ gap: SPACE.s3 }}>
            {doubt && !o.byDam && sc.drawsForecast && sc.run && <DoubtLine palette={palette} doubt={doubt} />}
            <StationChart vm={sc} palette={palette} colour={tint} />
          </View>
        </SoftCard>
      )}
      {drawn && <NextDaysCard palette={palette} o={o} quantity={shown} rises={rises} dam={dam} doubt={doubt} clarity={clarity?.colours} />}
    </>
  ) : answered ? <>{pickGauge}<CreekCards palette={palette} why={vm.quiet && ownGauge ? vm.quiet.reads : onWater.length ? CONDITIONS_WORDS.nearbyRiversUnfit : OUTLOOK_WORDS.noGauge} rises={silentRises} dam={ownGauge ? dam : null} gauge={onIt ? bestRow : null} days={creek} reading={creekReading} clarity={clarity?.colours} from={forecastFrom} doubt={creekDoubt} /></> : null;
  // (T2207) WHICH PAGE THIS WATER HAS IS NOT KNOWN until its gauges, their place on it, the lead's reading and the days are read: on a slow line the page of before
  // T2196 stood here, or "No gauge here" on a river with a gauge, and then turned into the right one. Once a part and its gauge are decided a later read of the same
  // facts never takes the page away. Decided is two renders in a row: in the first one after a step a hook can still hold the last question's answer (`useAsync`)
  const asked = `${section ?? ""}:${station ?? ""}`, same = decided.current.key === asked ? decided.current.renders : 0;
  const settled = own || !!lost || !(vm.deciding || (!first && (undecided || creekReading)));
  if (settled) decided.current = { key: asked, renders: same + 1 };
  else if (same < 2) { decided.current = { key: asked, renders: 0 }; return wait(); }
  const second = (
    <>
      {clarityAsk}
      {own && o.state === "ready" && <PastYearCard palette={palette} o={o} quantity={shown} />}
      {!(onIt && first) && bestRow}
      {own && onGaugePage && (
        <View style={{ paddingHorizontal: SOFT_PAD, ...cardFace(palette) }}>
          <NavRow palette={palette} label={OUTLOOK_WORDS.moreFromGauge} testID="more-from-gauge" onPress={() => onGaugePage(station!)} />
        </View>
      )}
      {alert}
      {first ? based : null}
    </>
  );
  const wide = pageW >= WIDE_PANEL;
  const riverPage = (
    <View testID="river-page" onLayout={(e) => { const w = Math.round(e.nativeEvent.layout.width); if (w > 0 && w !== pageW) setPageW(w); }}
          style={wide ? { flexDirection: "row", alignItems: "flex-start", gap: SPACE.s4 * 2 } : { gap: SPACE.s4 }}>
      {first ? <View style={wide ? { flex: 1, minWidth: 0, gap: SPACE.s4 } : { gap: SPACE.s4 }}>{first}</View> : null}
      <View style={wide ? { flex: 1, minWidth: 0, gap: SPACE.s4 } : { gap: SPACE.s4 }}>{first ? null : <>{ownGauge && dam && <DamLine palette={palette} dam={dam} />}{panel}</>}{second}</View>
    </View>
  );
  const body = (
    <>
      {lead && <View style={{ marginHorizontal: -GUTTER }}>{lead}</View>}
      {lost ? <>{lost}{footer}</> : <>
      {note && !ownPage && !ownAnswer && <Text testID="conditions-note" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{note}</Text>}
      {riverPage}
      {/* (T569) the way to report a problem from here, with the gauge charted, its quantity and span filled in */}
      {reportAbout && (
        <WaterReportLink where={waterReportWhere({ view: "conditions", ...reportAbout, day: dayLabel(vm.day), station,
                                                   quantity: CONDITIONS_WORDS.quantity[shown], span: CONDITIONS_WORDS.span[span] })}
                         feed={feed?.observations && station ? async () => feedStamp(await feed.observations!(station as StationId)) : undefined} palette={palette} />
      )}
      </>}
    </>
  );

  // ONE MEASURE ON A DESKTOP is the water frame's (T44 `WaterFrame`, `WATER_FRAME.maxWidth`): the panel fills the
  // frame's column, which stops and centres, so a 2,560 px window is not one line of text across the whole screen —
  // and the Conditions view's left edge is the Regulations view's. The donor panel goes to two columns inside it
  // (`WIDE_PANEL`). The body is also a water's VIEW SWIPE when it has one (Regulations · Conditions · Map); the plot
  // and minimap inside are shielded so their own drags stay theirs.
  const pad = { paddingHorizontal: GUTTER, paddingTop: SPACE.s3, paddingBottom: SPACE.s4 * 3, gap: SPACE.s4 };
  const scrolled = <CoachScrollContext.Provider value={coachScroll.scroller}>{body}</CoachScrollContext.Provider>;
  // (T723) the gauge card's Alert me value takes a decimal pad: on iOS the scroll is inset by the keyboard and brings the
  // focused field above it (iOS only; Android resizes its window), and a tap on a control with the keyboard up acts at
  // once instead of only closing the keyboard (both), as the menu pages and the spot page do
  const follow = { ...place, ref: scrollRef, scrollEventThrottle: 16,
                   automaticallyAdjustKeyboardInsets: true, keyboardShouldPersistTaps: "handled" as const,
                   onScroll: (e: { nativeEvent: { contentOffset: { y: number } } }) => { coachScroll.track(e.nativeEvent.contentOffset.y); trackPlace(e.nativeEvent.contentOffset.y); } };
  const page = scroll
    ? bodySwipe
      ? <PageScroll {...follow} contentContainerStyle={{ flexGrow: 1 }}>
          <ViewSwipe swipe={bodySwipe} testId="view-swipe-conditions" style={pad}>{scrolled}</ViewSwipe>
        </PageScroll>
      : <PageScroll {...follow} contentContainerStyle={pad}>{scrolled}</PageScroll>
    : <View style={{ gap: SPACE.s4 }}>{body}</View>;
  // not from the first render after a step: the last gauge's number can stand under the new one's name there, and would then be what waits, dimmed
  if ((kept.current === null && !stepped) || decided.current.renders >= 2) kept.current = page;
  return <View style={{ ...KEPT_STYLE, backgroundColor: palette.page }}>{page}</View>;
}

/**
 * (T367) THE GAUGE CARD'S TITLE: the gauge's name as sourced, and — where there is more than one gauge behind the
 * estimate — a chevron: a tap opens them as a list (status dot, name, station, share), grouped as `gaugeChoiceGroups`
 * groups them (own first, the not-reporting last); a pick charts that gauge and closes the list. One gauge: a plain title.
 */
export function GaugeTitle({ palette, title, gauges, groups, onPick, share, soft = false }: {
  /** (T2196) the river page's: a soft card with a pin, the gauge's name and how many there are */
  soft?: boolean;
  palette: Palette; title: string; gauges: readonly GaugeChoiceVM[]; onPick: (station: string) => void;
  /** (T530) the gauge's Share (`useGaugeShare`); null: the station has no public page */
  share?: ShareControl | null;
  /** (T168) the gauges grouped, own first, the not-reporting folded (`gaugeChoiceGroups`); null: one run */
  groups?: readonly GaugeGroupVM<GaugeChoiceVM>[] | null;
}) {
  const [open, setOpen] = useState(false);
  useEscapeClosesFirst(open, () => setOpen(false));
  // (T1487) at a large text size the name takes the field's whole width and "2 gauges" and the chevron go under it, so the name wraps only between words
  const grown = [useCappedScale() > LABEL_SCALE, useNarrowWindow()].some(Boolean);   // (T2125) and in a very narrow window
  const head = <Text testID="gauge-title" style={{ ...TYPE.bodyStrong, color: palette.ink, flexShrink: 1 }}>{title}</Text>;
  const bar = (name: ReactNode) => (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: SPACE.s2 }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 220, flexDirection: "row" }}>{name}</View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>{share && <GaugeShare share={share} palette={palette} />}</View>
    </View>
  );
  if (gauges.length < 2) return bar(head);
  const now = gauges.filter((g) => !g.quiet).length;   // (T2144) those that report: the box above counts no other
  const row = (g: GaugeChoiceVM, first: boolean) => (
    <Pressable {...hitProps({ w: 120, h: 40 })} key={g.station} onPress={() => { setOpen(false); onPick(g.station); }}
               accessibilityRole="radio" aria-checked={g.on} accessibilityLabel={soft && g.water ? g.water.label : g.label}
               style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, minHeight: 44, paddingHorizontal: soft ? SOFT_PAD : SPACE.s2,
                        borderTopWidth: first ? 0 : 1, borderTopColor: palette.line,
                        backgroundColor: g.on ? palette.tint : palette.card }}>
      {!soft && <View style={{ width: 10, height: 10, borderRadius: round(10), backgroundColor: donorTone(palette, g.row, g.quiet) }} />}
      <View style={{ flex: 1 }}>
        {/* (T1687) whole, on as many lines as it takes: at a large text size one line cut the place that tells two gauges of a river apart */}
        <Text style={{ ...TYPE.body, color: palette.ink, fontWeight: g.on ? "700" : "400" }}>{g.name ?? g.station}</Text>
        {g.name && <Text style={{ ...TYPE.meta, color: palette.faint }}>{g.station}</Text>}
      </View>
      {soft && g.water
        ? <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}><LevelBars palette={palette} standing={g.water.standing} size={16} /><Text style={{ ...TYPE.metaBold, color: palette.ink }}>{bandShort(g.water.standing)}</Text></View>
        : <Text style={{ ...TYPE.metaBold, color: g.quiet ? palette.faint : palette.sub }}>{g.share}</Text>}
    </Pressable>
  );
  const list = (
    <View testID="gauge-list" accessibilityRole="radiogroup" {...arrowFocusProps()} accessibilityLabel={W.card.list}
          style={soft ? { borderTopWidth: 1, borderTopColor: palette.line }
                      : { borderWidth: 1, borderColor: palette.line2, borderRadius: palette.r.box }}>
      {groups ? <GaugeGroups palette={palette} groups={groups} keyOf={(g) => g.station} render={row}
                             headings={false} pad={soft ? SOFT_PAD : 0} testID="switch-groups" />
        : gauges.map((g, i) => row(g, i === 0))}
    </View>
  );
  if (soft) return (
    <View style={{ ...cardFace(palette) }}>
      <Pressable testID="gauge-pick" onPress={() => setOpen((o) => !o)} accessibilityRole="button" aria-expanded={open} accessibilityLabel={W.card.pick(title)} {...hitProps({ w: 120, h: 56 })}
                 style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s3, minHeight: 56, paddingHorizontal: SOFT_PAD, paddingVertical: SPACE.s2 }}>
        <Icon name="spots" colour={palette.ink} size={20} />
        <View style={{ flex: 1, minWidth: 0 }}>
          {head}
          {now > 0 && <Text testID="gauge-pick-count" style={{ ...TYPE.meta, color: palette.sub }}>{W.card.count(now)}</Text>}
        </View>
        <Icon name={open ? "collapse" : "expand"} colour={palette.ink} size={20} />
      </Pressable>
      {open && list}
    </View>
  );
  return (
    <View style={{ gap: SPACE.s2 }}>
      {bar(
        // (T920, owner 2026-11-19: "make the chart gauge selector more obvious") THE ONE PLACE A GAUGE IS PICKED for the
        // chart: a bordered field like a select, the gauge's name and, in the accent, how many there are to pick from
        <Pressable testID="gauge-pick" onPress={() => setOpen((o) => !o)} accessibilityRole="button" aria-expanded={open}
                   accessibilityLabel={W.card.pick(title)} {...hitProps({ w: 120, h: 40 })}
                   style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: SPACE.s2, flexShrink: 1, flexGrow: 1,
                            minHeight: 40, paddingHorizontal: SPACE.s3, paddingVertical: SPACE.s2,
                            borderWidth: 1, borderColor: open ? palette.accent : palette.line2, borderRadius: palette.r.box,
                            backgroundColor: palette.tint }}>
          <View style={grown ? { flexBasis: "100%", minWidth: 0 } : { flex: 1, minWidth: 0 }}>{head}</View>
          {now > 0 && <Text testID="gauge-pick-count" style={{ ...TYPE.metaBold, color: palette.accent }}>{W.card.count(now)}</Text>}
          <Icon name={open ? "collapse" : "expand"} colour={palette.accent} size={20} />
        </Pressable>
      )}
      {open && list}
    </View>
  );
}

/**
 * THE CHANGE BLOCK (T52): what each forecast model expects at the charted gauge over the next ten days — its line in
 * core's words ("CLEVER: rises to about 25× today's flow on Mon …"), its days as a small line with the peak marked, and
 * the Province's attribution. Draws the VM and decides nothing (AGENTS 25).
 */
function ChangeBlock({ palette, change, colour }: { palette: Palette; change: ChangeVM; colour: string }) {
  const c = change.chart;
  const brief = change.runs.some((r) => r.brief !== undefined), more = change.runs.flatMap((r) => r.more ?? []);
  const H = 120;
  // (T1509) each model's thin line wears its own colour and dash (as the gauge chart's); a model with no colour of its own stays quiet
  const look = (m: string) => ({ colour: isForecastModel(m) ? palette.forecast[m] : palette.sub, dash: forecastDash(m) });
  const thin = c ? c.series.filter((s) => !s.bold).map((s) => s.model) : [];
  // once one model is left after the handover, the bold line's last piece is that model's own colour
  const alone = c ? soleModel(thin, c.handovers) : null;
  return (
    <View testID="change-block" style={{ gap: SPACE.s2 }}>
      {change.runs.map((r) => (
        <Text key={r.model} style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.brief ?? r.line}</Text>
      ))}
      {c && (
        <View testID="change-chart" aria-label={c.label} role="img">
          <View style={{ flexDirection: "row" }}>
            {/* the ×today axis: each gridline's ratio at its height */}
            <View style={{ width: CHANGE_AXIS, height: H }}>
              {c.grid.map((g) => (
                <Text key={g.label} style={{ ...TYPE.micro, color: palette.sub, position: "absolute",
                                             right: 6, top: g.y - 7 }}>{g.label}</Text>
              ))}
            </View>
            <View style={{ flex: 1 }}>
              <Svg width="100%" height={H} viewBox={`0 0 ${c.days[c.days.length - 1]!.x} ${H}`} preserveAspectRatio="none">
                {c.grid.map((g) => (
                  <Path key={g.label} d={`M0,${g.y} L${c.days[c.days.length - 1]!.x},${g.y}`} stroke={palette.line}
                        strokeWidth={g.label === "1.0×" ? 1.5 : 1} strokeDasharray={g.label === "1.0×" ? undefined : "3 3"} />
                ))}
                {/* (T157) where a joined model stops: a dashed tick in the gap the bold line leaves, never a fall */}
                {c.handovers.map((hv) => (
                  <Path key={hv.model} testID="change-handover" d={`M${hv.x},0 L${hv.x},${H}`} stroke={palette.faint}
                        strokeWidth={1} strokeDasharray="2 3" />
                ))}
                {c.series.filter((s) => !s.bold).map((s) => (
                  <ModelStroke key={s.model} d={s.path} {...look(s.model)} />
                ))}
                {c.series.filter((s) => s.bold).map((s) => {
                  const pieces = alone ? pathPieces(s.path) : [s.path];
                  return pieces.map((d, i) => (
                    <Path key={`${s.model}${i}`} testID={alone && i === pieces.length - 1 ? "change-bold-alone" : undefined} d={d} fill="none"
                          stroke={alone && i === pieces.length - 1 ? palette.forecast[alone] : colour} strokeWidth={2.4} strokeLinejoin="round" />
                  ));
                })}
                {c.mark && <Circle cx={c.mark.x} cy={c.mark.y} r={4} fill={colour} />}
              </Svg>
            </View>
          </View>
          {/* the days along the foot, and the marked day's words */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginLeft: CHANGE_AXIS }}>
            {c.days.map((d) => <Text key={d.x} style={{ ...TYPE.meta, color: palette.faint }}>{d.label}</Text>)}
          </View>
          {(c.mark || c.series.length > 1) && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 14, marginLeft: CHANGE_AXIS, marginTop: 4 }}>
              {c.mark && <Text style={{ ...TYPE.meta, color: palette.ink }}>{chartMarkLine(c.mark.label)}</Text>}
              {c.series.map((s) => (
                <View key={s.model} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                  {s.bold ? (
                    <View style={{ width: 16, height: 0, borderTopWidth: 2.4, borderTopColor: colour }} />
                  ) : (
                    <Svg width={26} height={6}><ModelStroke d="M0,3 L26,3" {...look(s.model)} /></Svg>
                  )}
                  <Text style={{ ...TYPE.meta, color: palette.sub }}>{s.bold && c.series.length > 1 && !isForecastModel(s.model) ? CHANGE_WORDS.joined : s.model}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}
      {/* (T1824, owner 2026-12-23) what the short line leaves out, in one fold: short whole sentences */}
      {brief ? more.length > 0 && (
        <About palette={palette} label={CHANGE_WORDS.more} testID="change-more">
          {more.map((t) => <Text key={t} style={{ ...TYPE.meta, color: palette.ink }}>{t}</Text>)}
        </About>
      ) : <>
        {change.models && <Text testID="change-models" style={{ ...TYPE.meta, color: palette.sub }}>{change.models}</Text>}
        {change.note && <Text style={{ ...TYPE.meta, color: palette.sub }}>{change.note}</Text>}
      </>}
      {change.caveat && (
        <Text testID="change-caveat" style={{ ...TYPE.body, color: palette.ink }}>{change.caveat}</Text>
      )}
      {change.none && <NoneLine palette={palette} size="body">{change.none}</NoneLine>}
    </View>
  );
}

/** (T1509) a model's thin line, in the chart and its key alike (one part, so they cannot differ): thick enough to show its own dash */
function ModelStroke({ d, colour, dash }: { d: string; colour: string; dash: string }) {
  return <Path d={d} fill="none" stroke={colour} strokeWidth={1.8} strokeDasharray={dash} strokeLinecap="round" strokeLinejoin="round" />;
}
/** (T367) the Change chart's ×today axis, left of the plot */
const CHANGE_AXIS = 40;
