/**
 * WHO SAID SO — the gauges behind an estimate, where they are, and what each one counted.
 *
 * A single percentile with nothing behind it asks a reader to trust an arithmetic they
 * cannot see, on water that may have no gauge within fifty kilometres. This is the working:
 * which stations spoke, where they stand, how the water reaches them, how far off they are
 * in catchment size, and what each contributed. It is also the honest place to show that
 * the answer often rests on ONE gauge — true for most of the province, and invisible in a
 * number.
 *
 * THE ANSWER IS A RANGE, NOT A POINT, and that is measured rather than stylistic: over
 * 9,495 nested gauge pairs even a donor of nearly identical size is out by 11.7 percentile
 * points at the median. Nothing here is precise enough to be a single number.
 *
 * THE MAP IS PART OF THE ARGUMENT, not decoration beside it. The panel's whole claim is
 * that these particular gauges are entitled to speak for this particular water, and that
 * claim is about geography.
 *
 * ONE READING ORDER (P16). The panel is laid out top to bottom as a reader asks:
 *
 *   header     the horizon control — the panel's place to change "when"; the Conditions
 *              map's corner offers the same chips over the same state (owner 2026-10-20)
 *   headline   what the water is doing, and the range
 *   `detail`   the lead gauge's own reading (the caller's), as the headline's detail rows
 *   `chart`    the lead gauge's hydrograph (the caller's)
 *   map        the route map and its key, under the chart (T920, owner 2026-11-19)
 *   donors     one row per gauge
 *   fold       "Counts this much because…", the notes (a short record, a dam, a
 *              disagreement), the explainer, and `foot` (the chart's disclaimer and the
 *              credits) — closed by default, the words unchanged
 *
 * The caller's blocks are SLOTS rather than siblings so the order is decided here, once:
 * stacked as siblings, the reading and the trace sat between the donor list and the chart
 * and the screen read as three answers.
 *
 * IT DRAWS A VIEW MODEL AND DECIDES NOTHING (AGENTS 25, P12a). Every sentence is composed
 * in core (`conditions.ts`, pinned whole) and every choice — which notes show, which pin
 * absorbs "you are here", the day the range is for — is made in `donorView` in @app/ui.
 */
import { useNarrowWindow } from "./NameValue";
import type { SectionKey } from "@app/core";
import { InkMark } from "./InkMark";
import { Divider } from "./Divider";
import { CHANGE_WORDS, CONDITIONS_WORDS, now, OWN_LAKE_WORDS, standing as standingOf, standingHeadline } from "@app/core";
import { About } from "./StationChart";
import { useState, type ReactNode } from "react";
import { LayoutChangeEvent, View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import type { MapProps, TileEndpoints } from "@app/map";
import type { StationId } from "@app/data";
import { useDonorView, useHeldHeight, useUnits, type DonorRowVM, type DonorViewOptions, type GaugeSides, type Horizon, type PanelAnswer,
         type ForecastFrom, type Quantity } from "@app/ui";
import { Button } from "./Button";
import { DonorMap, routeMapHeight } from "./DonorMap";
import { CardPicker } from "./CardPicker";
import { OwnForecastNote } from "./ForecastFrom";
import { useCoachTarget } from "./CoachMarks";
import { GaugeGroups } from "./GaugeGroups";
import { Icon } from "./icons";
import { LABEL_SCALE, TYPE } from "./type";
import { useCappedScale } from "./textScale";
import { changeRampStops, flowRampStops, SPACE, type Palette, round } from "./theme";
import { hitProps } from "./regs/hit";


/**
 * THE DESKTOP BREAK (owner 2026-10-21: "desktop falls apart"). At or above this width the panel is two columns — the
 * answer and its chart on the left, the gauges behind it (map, list, notes) on the right — instead of one phone column
 * stretched to 1400 px with a donor bar the width of the screen. Below it, nothing changes.
 */
export const WIDE_PANEL = 880;

/** The gap between the two columns. */
const COLUMN_GAP = SPACE.s4 * 2;

/**
 * A donor's colour — GREY WHEN IT IS QUIET. A station that is not reporting contributes nothing, and a live tone would
 * say otherwise; grey is the map's own "nothing to say". One function for the pin, the row, the key and the chart's
 * gauge switch, so the four are one thing.
 */
export function donorTone(palette: Palette, row: number | null, quiet: boolean): string {
  if (row === null) return palette.accent;
  return quiet ? palette.quiet : palette.donor[row % palette.donor.length]!;
}

/** The middle of a water's box: the point the route map closes in about when no tap says where the reader is. */
const placeMid = (b: readonly [number, number, number, number] | null | undefined) =>
  (b ? { lon: (b[0] + b[2]) / 2, lat: (b[1] + b[3]) / 2 } : null);

interface FactRow { readonly label: string; readonly value: string }
/** A line of the answer's box: a quiet label and its value. */
const Fact = ({ row, palette, testID }: { row: FactRow; palette: Palette; testID: string }) => (
  <View testID={testID} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: SPACE.s2,
                                 paddingVertical: SPACE.s1, borderTopWidth: 1, borderTopColor: palette.line }}>
    <Text style={{ ...TYPE.meta, color: palette.sub }}>{row.label}</Text>
    <Text style={{ ...TYPE.metaBold, color: palette.ink }}>{row.value}</Text>
  </View>
);
/** The answer in large words, with its dot in the map's colour. */
const Headline = ({ palette, colour, lines, children }: { palette: Palette; colour: string | null; /** the lines its place keeps */ lines: number; children: ReactNode }) => (
  <View style={{ flexDirection: "row", alignItems: "flex-start", gap: SPACE.s2, minHeight: lines * (TYPE.name.lineHeight ?? 25) }}>
    {colour ? <View testID="estimate-dot" style={{ width: 14, height: 14, borderRadius: round(14), marginTop: ((TYPE.name.lineHeight ?? 25) - 14) / 2, backgroundColor: colour }} /> : null}
    <Text style={{ ...TYPE.name, color: palette.ink, flex: 1 }}>{children}</Text>
  </View>
);

export function DonorPanel({ palette, value, day, askedAt, at, theme, from, selected,
                             horizon = 0, onHorizon, onQuantity, chain: chainProp, standing,
                             detail, chart, foot, sources, after, quantity, rankedIn, sides, count, waterLine, lineBox, place, holdKey, own, noun, ownAnswer = null, forecastFrom = null }: {
  /** (T2169) the forecast the days ahead are from, where the reader can pick one */
  forecastFrom?: ForecastFrom | null;
  palette: Palette; value: PanelAnswer;
  /**
   * The quantity the answer is in, when the caller knows it (the conditions sheet: the one the map paints). Only the
   * tide's sentence reads it — Level only (T78). A saved spot passes none and says nothing of the tide.
   */
  quantity?: Quantity;
  /** (T971) The quantity the estimate is ranked in, when it is not `quantity` (see `DonorViewOptions.rankedIn`). */
  rankedIn?: Quantity;
  /**
   * The day the answer is FOR — today on a live sheet, the visit on a saved spot. The
   * range's "for early September" is said of this day plus the horizon, never of whenever
   * the panel happens to be drawn.
   */
  day: Date;
  /** (T830) The instant the answer is asked at (`DonorViewOptions.ref`): a live sheet's clock today; absent, the day. */
  askedAt?: number;
  /** The tiles, when the caller has them — then the donors are DRAWN as well as listed. */
  at?: TileEndpoints; theme?: string;
  /** Where the person actually is, so the map can mark it. */
  from?: { lat: number; lon: number } | null;
  /**
   * Which donor the chart above is currently showing, and how to change it. Both optional:
   * a saved spot has no chart to steer, and a row that cannot do anything must not look as
   * though it can.
   */
  selected?: StationId | null;
  /**
   * The reaches between here and the gauges, computed by the caller (it needs the bundle
   * and the feed); derived from the routes otherwise.
   */
  chain?: readonly SectionKey[];
  /** The route's colours, through the engine's standing channel — `routeColour.ts`. */
  standing?: MapProps["standing"];
  /** How far ahead this estimate is for — 0 is now. Only the WORDS change for a forecast. */
  horizon?: Horizon;
  /** Change the horizon from here, when the caller owns it. Absent, no chips. */
  onHorizon?: (d: Horizon) => void;
  /** (T1304, T1401) switch the card's quantity from its picker (Flow | Level | Change); absent: the strip is not drawn */
  onQuantity?: (q: Quantity) => void;
  /** Drawn under the headline: the lead gauge's reading, or the no-gauge sentence. */
  detail?: ReactNode;
  /** Drawn between the headline and the donor list: the lead gauge's chart. */
  chart?: ReactNode;
  /** Drawn last, inside the fold: the chart's disclaimer and the data credits. */
  foot?: ReactNode;
  /** (T991 round 3) the tab's Source row: the fold's head line, beside its chevron (the fold keeps the verbatim credits) */
  sources?: ReactNode;
  /** (T506, owner 2026-11-08: "sources and notes should be at the bottom") drawn after the readings, before the fold
   *  (the basin's day strip), so the fold is the page's last block */
  after?: ReactNode;
  /**
   * (T168) Each member's side — on this water or a donor (`useConditionsView`'s `sides`). With it the rows group, own
   * first, and the not-reporting fold away; without it (a saved spot) one run, as before.
   */
  sides?: GaugeSides;
  /** (T168) The count line: "2 gauges on this water · 5 estimating from other waters · 6 not reporting". */
  count?: string | null;
  /** (T175) The water's own sections: the route map keeps their line at every zoom, opening no further out than it. */
  waterLine?: readonly SectionKey[];
  /** (T1742) Where the water is: its line is read from the atlas file there. */
  lineBox?: readonly [number, number, number, number] | null;
  /** (T581) What the block over the map holds its height for: the water and the day, never the quantity. */
  holdKey?: string;
  /** (T175) The water's box, framed with the gauges when no tap says where the reader is (`DonorViewOptions.place`). */
  place?: readonly [number, number, number, number] | null;
  /** (T817) A gauged lake's own station, pinned on its route map (`DonorViewOptions.own`). */
  own?: DonorViewOptions["own"];
  /** (T1866) What the water is called ("river", "lake"), where the page knows. */
  noun?: string;
  /** (T2103) A lake read at its own gauge: its level's rank and the rows under it. Null: no such answer now (the refusal stands). */
  ownAnswer?: { readonly percentile: number; readonly rows: readonly FactRow[]; readonly note: string | null } | null;
}) {
  /*
   * MEASURED, NOT ASSUMED. The panel is rendered at every width from a phone to a desktop
   * column, and the camera has to know which axis is the tight one.
   */
  const [mapWidth, setMapWidth] = useState(360);
  // The route map's height, read by the camera as well as by the map so they agree — see
  // `routeMapHeight` (one size, T881).
  const mapH = routeMapHeight(mapWidth);
  const onMapLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w > 0 && w !== mapWidth) setMapWidth(w);
  };
  // The panel's own width decides one column or two; the map's column is measured separately (above).
  const [width, setWidth] = useState(0);
  /** (T2027) the legend's dot stands at the middle of its name's first line, at any text size */
  const dotTop = (TYPE.meta.lineHeight * useCappedScale() - 9) / 2;
  const onLayout = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w > 0 && w !== width) setWidth(w);
  };
  const wide = width >= WIDE_PANEL;
  // (T581 follow-up) the block over the map holds its tallest height for this (water, day): the map's top does not move
  // when the quantity changes the headline (`useHeldHeight`)
  const top = useHeldHeight(holdKey ?? "");
  const topProps = { style: { gap: SPACE.s4, minHeight: top.min },
                     onLayout: (e: LayoutChangeEvent) => top.hold(e.nativeEvent.layout.height) } as const;
  const units = useUnits();
  const vm = useDonorView(value, { day, ...(askedAt !== undefined ? { ref: askedAt, now: Math.floor(now() / 60_000) * 60_000 } : {}), horizon, from: from ?? null,
                                   size: { width: mapWidth, height: mapH },
                                   selected: selected ?? null, pickable: false,   // (T920) the list is a legend; the gauge card's title picks the chart
                                   ...(quantity ? { quantity } : {}), ...(rankedIn ? { rankedIn } : {}), sides: sides ?? null, place: place ?? null,
                                   own: own ?? null, units, ...(noun ? { noun } : {}) });

  /**
   * A donor's colour — GREY WHEN IT IS QUIET. A station that is not reporting contributes nothing, and a live tone would
   * say otherwise; grey is the map's own "nothing to say".
   * BY THE ROW'S TONE INDEX (`r.row`, its place in the panel's weight order), which its pin, route and key carry too:
   * silent members are not drawn, so a row's place in the list is not its index.
   */
  const quietAt = new Map(vm.ok ? [...vm.rows, ...(vm.groups ?? []).flatMap((g) => [...g.shown, ...g.folded])]
    .map((r) => [r.row, r.quiet]) : []);
  // (T817) on a refusal every member is quiet-toned, but a gauged lake's own station with a reading is drawn live
  const toneOf = (i: number | null) => donorTone(palette, i, vm.ok ? i !== null && !!quietAt.get(i)
    : i !== null && i !== vm.map?.liveRow);
  const map = vm.map;
  /*
   * (T568, T920) THE ROUTE MAP HAS ONE PLACE IN THE SHEET: under the gauge chart (T920, owner 2026-11-19: "move the gauge
   * map below the chart on conditions" — the estimate and the reading come first), whatever quantity is asked and whether
   * or not the estimate answers. Before T920 it sat over the chart (T568), because it once sat under the chart only when the
   * estimate answered and not at all when it did not, so the Flow / Level toggle moved the whole map across the chart;
   * now it is under the chart in every case. It waits
   * for the routes (`map` is null until they are in): a MapLibre map reads its opening camera once, on mount, and a map
   * mounted early stays framed on the tap alone. Keyed on the camera for the same reason.
   * (T881) `map` is null, too, where it would draw no gauge (`donorView`): no map then, only the measuring view.
   */
  const mapBlock = at && theme && map ? (
    <Block palette={palette}>
      <View onLayout={onMapLayout} />
      <DonorMap vm={map} at={at} theme={theme} palette={palette} toneOf={toneOf}
                height={mapH}
                highlight={chainProp ?? map.chain} selected={selected ?? null} standing={standing}
                waterLine={waterLine?.length ? { sections: waterLine, at: from ?? placeMid(place), box: lineBox } : undefined} />
    </Block>
  ) : <View onLayout={onMapLayout} />;

  // (T1938, owner 2026-12-25 "A: tabs, and the whole week in one row") the picker is the tile's own top, edge to edge, whatever the
  // tile answers, so it stays where the reader pressed it
  // (T1956, isbug-r63-dawn-2) and whatever it refuses: on the Stamp River a press on Level took Flow, Level and Change away, and Flow had an answer.
  // Only the days go, where the refusal is not about a day.
  const picker = onHorizon && (vm.horizons || (quantity !== undefined && onQuantity !== undefined))
    ? <CardPicker palette={palette} chips={vm.horizons} horizon={horizon} quantity={quantity} onQuantity={onQuantity} onPick={onHorizon} from={forecastFrom} /> : null;

  if (!vm.ok) {
    // THE NO-ESTIMATE CASE IS THE SAME LAYOUT with fewer blocks: the kicker and the reason
    // stand where the headline stands, and everything else keeps its place. The header
    // stays when the refusal is about the chosen day (`no-forecast`, e.g. +10 past every
    // run), so the reader can step back from it here.
    const noAnswer = (
      <>
        <Kicker palette={palette}>{vm.heading}</Kicker>
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{vm.reason}</Text>
        {vm.elsewhere.map((line) => <Text key={line} testID="forecast-elsewhere" style={{ ...TYPE.meta, color: palette.ink }}>{line}</Text>)}
        {count ? <CountLine palette={palette}>{count}</CountLine> : null}
        {/* EVERY MEMBER SILENT: the same line the table carries, naming them all (owner 2026-10-22). */}
        {vm.silent ? <Silent palette={palette}>{vm.silent}</Silent> : null}
        {detail}
      </>
    );
    return (
      <View style={{ gap: SPACE.s4 }} onLayout={onLayout}>
        <View {...topProps}>
        {ownAnswer ? (
          <Tile palette={palette} coach="cond:headline" head={picker}>
            <Kicker palette={palette}>{OWN_LAKE_WORDS.heading}</Kicker>
            <Headline palette={palette} colour={theme ? rampAt(rampOf(theme, "flow"), ownAnswer.percentile) : null} lines={1}>{standingHeadline(standingOf(ownAnswer.percentile))}</Headline>
            {theme ? <ScaleBar palette={palette} stops={rampOf(theme, "flow")} scale={{ at: ownAnswer.percentile, lo: ownAnswer.percentile, hi: ownAnswer.percentile }} /> : null}
            {ownAnswer.rows.map((row) => <Fact key={row.label} row={row} palette={palette} testID="own-lake-row" />)}
            {ownAnswer.note ? <Text testID="conditions-note" style={{ ...TYPE.meta, color: palette.sub }}>{ownAnswer.note}</Text> : null}
          </Tile>
        ) : vm.flowOnly ? (
          <Tile palette={palette} coach="cond:headline" head={picker}>
            <Kicker palette={palette} oneLine>{vm.flowOnly.heading}</Kicker>
            <Text testID="no-level-forecast" style={{ ...TYPE.name, color: palette.ink }}>{vm.flowOnly.headline}</Text>
            <Text style={{ ...TYPE.meta, color: palette.ink }}>{vm.flowOnly.line}</Text>
            {onQuantity && <Button palette={palette} kind="ghost" grow={false} label={vm.flowOnly.button} testID="see-flow-forecast" onPress={() => onQuantity("discharge")} style={{ alignSelf: "flex-start" }} />}
          </Tile>
        ) : picker ? <Tile palette={palette} coach="cond:headline" head={picker}>{noAnswer}</Tile>
          : <Block palette={palette} first>{noAnswer}</Block>}
        </View>
        {chart}
        {mapBlock}
        {after}
        {foot ? <Fold palette={palette} head={sources}>{foot}</Fold> : sources}
      </View>
    );
  }
  const because = vm.rows.filter((r) => r.because);
  /** (T920) the legend's second and third lines start under the name: the dot's width and the gap after it */
  const INSET = 9 + SPACE.s2;
  /** One donor row; `i` 0 is the first of its list (no hairline above it). (T920, owner 2026-11-19: "Turn this into just a
   *  legend not a selector for the chart") a LEGEND ROW: not pressable, no row marked; the chart's gauge is picked in the
   *  gauge card's title. */
  const row = (r: DonorRowVM, i: number) => (
    <View accessibilityRole="text" accessibilityLabel={r.label}
          style={{ paddingVertical: SPACE.s2, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: palette.line }}>
      {/* (T920, owner 2026-11-19: "Make the legend a bit more simple but still showing how much each contribute to the
          stream overall estimate at top") THE FIRST LINE: its dot (the same tone as its pin, so the map and the legend are
          one thing) and its name (the station id where it has none); then its share of the estimate. (T920 round 3: "we lost
          other detil in the gauge legend") under it, what it reads and its facts; then how a gauge on another water relates. */}
      {/* (T2027, Dawson 2026-12-25, r106-large-1: "Each gauge shows its whole name") the name has the line to itself, on as many as it takes:
          beside the share it was cut to "Chilliwack R…" for all three gauges of one river, and gone at a large text size. */}
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: SPACE.s2 }}>
        <View testID={`donor-dot-${r.station}`}
              style={{ width: 9, height: 9, marginTop: dotTop, borderRadius: round(9), backgroundColor: toneOf(r.row) }} />
        <Text testID={`donor-name-${r.station}`} style={{ ...TYPE.meta, color: palette.ink, flex: 1, minWidth: 0 }}>{r.name ?? r.station}</Text>
      </View>
      {/* EVERY NUMBER SAYS WHAT IT IS — the weight, labelled. */}
      <Text testID={`donor-share-${r.station}`} style={{ ...TYPE.metaBold, color: palette.ink, marginLeft: INSET }}>{r.weightLine}</Text>
      <Text testID={`donor-detail-${r.station}`} style={{ ...TYPE.meta, color: palette.sub, marginLeft: INSET }}>{r.detail}</Text>
      {r.relation ? (
        <Text testID={`donor-relation-${r.station}`} style={{ ...TYPE.meta, color: palette.faint, marginLeft: INSET }}>
          {r.relation}
        </Text>
      ) : null}
    </View>
  );

  const answerSide = (
    <>
      {/* THE PANEL HEADER: the horizon control, `horizonChips` over the Shell's one state —
          the Conditions map's corner draws the same chips (owner 2026-10-20). Above the
          headline it changes, never under it. */}
      {/* (T367, owner 2026-11-04: "the top level numbers could be displayed better") THE ESTIMATE TILE: one card — the
          heading, the answer with a dot in its colour on the map's ramp, where it sits on the record (the scale bar),
          then the sentence and the range as one quiet block. */}
      <View {...topProps}>
      <Tile palette={palette} coach="cond:headline" head={picker}>
        {/* ONE LINE, ALWAYS, for the heading: one that wraps moves everything under it as the reader steps through the horizons. */}
        <View>
          <Kicker palette={palette} oneLine>{vm.heading}</Kicker>
          {/* (T1043, owner 2026-11-23: "add ranked on flow at top") the card below shows the other quantity */}
          {vm.rankedNote ? <Text testID="estimate-ranked-on" style={{ ...TYPE.meta, color: palette.sub }}>{vm.rankedNote}</Text> : null}
        </View>
        {/* the headline's place is TWO lines whatever it says: a quantity's answer that wraps to two must not move the map */}
        <Headline palette={palette} colour={theme ? rampAt(rampOf(theme, vm.scale.ramp), vm.scale.at) : null} lines={2}>
          {vm.headline}
          {vm.headlineSuffix ? (
            <Text style={{ color: palette.sub }}>{" "}{vm.headlineSuffix}</Text>
          ) : null}
        </Headline>
        {theme ? <ScaleBar palette={palette} stops={rampOf(theme, vm.scale.ramp)} scale={vm.scale} /> : null}
        {/* (T2143, owner "A: A clear line") under the colour bar */}
        {vm.alone ? <Text testID="nearby-rivers" style={{ ...TYPE.meta, color: palette.ink, paddingBottom: SPACE.s2 }}>{vm.alone}</Text> : null}
        {vm.change ? <>
          <Text testID="change-line" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{vm.change.line}</Text>
          <About palette={palette} label={CHANGE_WORDS.more} testID="spot-change-more">
            {vm.change.more.map((t) => <Text key={t} style={{ ...TYPE.meta, color: palette.ink }}>{t}</Text>)}
          </About></> :
        vm.rank ? vm.rank.map((row) => (
          <Fact key={row.label} row={row} palette={palette} testID="estimate-rank-row" />
        )) : <>
          <Text style={{ ...TYPE.meta, color: palette.ink }}>{vm.sentence}</Text>
          <Text style={{ ...TYPE.meta, color: palette.sub }}>{vm.range}</Text>
        </>}
        {/* (T1841) a forecast that starts far from the reading: beside the answer it qualifies (never folded) */}
        {vm.far && (
          <Text testID="section-far" style={{ ...TYPE.meta, color: palette.ink }}>{vm.far}</Text>
        )}
        {/* (T157) the low-water caveat for the spot's own Change, beside the answer it qualifies (never folded) */}
        {vm.lowWater && (
          <Text testID="section-low-water" style={{ ...TYPE.meta, color: palette.ink }}>{vm.lowWater}</Text>
        )}
        {/* (T2169) the app's own forecast is new: said beside the answers it gives, which are the coming days' */}
        {horizon !== 0 && quantity !== "level" && <OwnForecastNote from={forecastFrom} palette={palette} />}
        {/* (T296) read only through a lake: the caution beside the answer it qualifies (never folded) */}
        {vm.throughLake && (
          <Text testID="section-through-lake" style={{ ...TYPE.meta, color: palette.ink }}>{vm.throughLake}</Text>
        )}
      </Tile>

      {detail && <Block palette={palette}>{detail}</Block>}
      </View>
      {chart}
      {mapBlock}
    </>
  );

  const gaugeSide = (
    <>
      {/* (T920, a tester via the owner 2026-11-19: most people do not need this, so fold it
          away and keep the page tidy) THE GAUGE LEGEND, IN ONE FOLD, closed by default: the count line,
          the groups and their rows, the silent line. The map and its key stay open above it. */}
      <Fold palette={palette} label={vm.gaugesFold} testID="gauges-fold">
        {/* (T168) THE COUNT LINE first: how many gauges stand on this water, how many estimate from others */}
        {count ? <CountLine palette={palette}>{count}</CountLine> : null}

        {vm.groups ? (
          <View accessibilityRole="list" accessibilityLabel={vm.listLabel}>
            <GaugeGroups palette={palette} groups={vm.groups} keyOf={(r) => r.station} testID="donor-groups"
                         render={(r, first) => row(r, first ? 0 : 1)} />
          </View>
        ) : (
          <View accessibilityRole="list" accessibilityLabel={vm.listLabel}>
            {vm.rows.map((r, i) => <View key={r.station}>{row(r, i)}</View>)}
          </View>
        )}
        {/* THE SILENT MEMBERS, NAMED (owner 2026-10-22): not rows, not pins — one line, each with its last data. */}
        {vm.silent && !vm.groups ? <Silent palette={palette}>{vm.silent}</Silent> : null}
      </Fold>
      {after}

      {/* THE WORKING'S WORKING, closed (P16 item 3): why each gauge counts what it counts,
          the notes that qualify the answer, how it is carried, and whose data it is. Every
          word as before, in the order it was said before, one tap away. */}
      <Fold palette={palette} head={sources}>
        {/* (T2110) by its name, as the list above says it; the code only where the gauge has none */}
        {because.map((r) => (
          <View key={r.station} testID={`donor-because-${r.station}`} style={{ gap: SPACE.s1 }}>
            <Text style={{ ...TYPE.figure, color: palette.ink }}>{r.name || r.station}</Text>
            <Text style={{ ...TYPE.meta, color: palette.sub }}>{r.because}</Text>
          </View>
        ))}
        {/* A SHORT RECORD, A DAM, A DISAGREEMENT — each said once, plainly, marked by a rule
            on its left; a disagreement in the restricted tone, the others a hairline. The tide (T78) and a lake's
            backwater (T160) are said the same way, in the Level view only; a diversion gauge (T696) in both views. */}
        {vm.shortRecord && <Caveat palette={palette} tone={palette.line2}>{vm.shortRecord}</Caveat>}
        {vm.regulated && <Caveat palette={palette} tone={palette.line2}>{vm.regulated}</Caveat>}
        {vm.tidal && <Caveat palette={palette} tone={palette.line2}>{vm.tidal}</Caveat>}
        {vm.backwater && <Caveat palette={palette} tone={palette.line2}>{vm.backwater}</Caveat>}
        {vm.diversion && <Caveat palette={palette} tone={palette.line2}>{vm.diversion}</Caveat>}
        {vm.disagree && <Caveat palette={palette} tone={palette.restricted}>{vm.disagree}</Caveat>}
        <Text style={{ ...TYPE.meta, color: palette.sub }}>{vm.explainer}</Text>
        {foot}
      </Fold>
    </>
  );

  // Measured on the ROOT, which renders on the first pass. ONE READING ORDER either way: in two columns the left is
  // read first (header → headline → reading → chart), then the right (donors → the fold).
  return wide ? (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: COLUMN_GAP }} onLayout={onLayout}>
      <View style={{ flex: 3, minWidth: 0, gap: SPACE.s4 }}>{answerSide}</View>
      <View style={{ flex: 2, minWidth: 0, gap: SPACE.s4 }}>{gaugeSide}</View>
    </View>
  ) : (
    <View style={{ gap: SPACE.s4 }} onLayout={onLayout}>
      {answerSide}
      {gaugeSide}
    </View>
  );
}

/** An all-caps section kicker — the regs page's `.lab` (T22). */
export function Kicker({ palette, children, oneLine }: {
  palette: Palette; children: ReactNode; oneLine?: boolean;
}) {
  const narrow = useNarrowWindow();   // (T2125) there it wraps: half its words were cut
  return (
    // (T1203) a one-line kicker is a fixed row's label: it follows the system size to LABEL_SCALE and stays whole
    <Text numberOfLines={oneLine && !narrow ? 1 : undefined} maxFontSizeMultiplier={oneLine ? LABEL_SCALE : undefined}
          style={{ ...TYPE.kicker, color: palette.faint }}>{children}</Text>
  );
}

/**
 * One block in the reading order. A hairline and the same step above every block but the
 * first, so the panel reads as a stack of parts rather than one run of text.
 */
/** (T367) a bordered card: the estimate tile (the gauge card draws its own, in ConditionsPanel). */
function Tile({ palette, children, coach, head }: {
  palette: Palette; children: ReactNode; coach?: string;
  /** (T1938) drawn at the tile's top, edge to edge: the picker */
  head?: ReactNode;
}) {
  const target = useCoachTarget(coach);
  const body = { gap: SPACE.s2, padding: SPACE.s3 } as const;
  return (
    <View ref={target} collapsable={false} testID="estimate-tile"
          style={{ ...(head ? {} : body), borderWidth: 1, borderColor: palette.line,
                   borderRadius: palette.r.box, backgroundColor: palette.card }}>
      {head ? <>{head}<View style={{ ...body, paddingTop: SPACE.s4 }}>{children}</View></> : children}
    </View>
  );
}

/** (T367) the map's ramp the tile's bar is drawn on: flow's, or Change's */
const rampOf = (theme: string, ramp: "flow" | "change") => (ramp === "change" ? changeRampStops(theme) : flowRampStops(theme));

/** The ramp's colour at `at` (0–1): the last stop at or below it, as the map's stepped legend reads. */
export function rampAt(stops: readonly { at: number; colour: string }[], at: number): string {
  let c = stops[0]?.colour ?? "transparent";
  for (const s of stops) if (s.at <= at) c = s.colour;
  return c;
}

/**
 * (T367) WHERE THE ESTIMATE SITS on this water's record: the map's ramp as a slim bar (low at the left), the estimate's
 * interval as a bracket over it and the estimate as a mark — the headline's words, drawn. Hidden from a screen reader:
 * the range line under it says the same in words.
 */
function ScaleBar({ palette, stops, scale }: {
  palette: Palette; stops: readonly { at: number; colour: string }[]; scale: { at: number; lo: number; hi: number };
}) {
  const pct = (v: number) => `${Math.max(0, Math.min(100, v * 100))}%` as const;
  return (
    <View testID="estimate-scale" importantForAccessibility="no-hide-descendants" aria-hidden
          style={{ height: 18, justifyContent: "center", marginVertical: 2 }}>
      <View style={{ flexDirection: "row", height: 6, borderRadius: round(6), overflow: "hidden" }}>
        {stops.map((s, i) => (
          <View key={i} style={{ flex: Math.max(0.001, (stops[i + 1]?.at ?? 1) - s.at), backgroundColor: s.colour }} />
        ))}
      </View>
      <View style={{ position: "absolute", left: pct(scale.lo), width: pct(scale.hi - scale.lo), top: 3, height: 12,
                     borderWidth: 1.5, borderColor: palette.ink, borderRadius: round(4), opacity: 0.55 }} />
      <View style={{ position: "absolute", left: pct(scale.at), marginLeft: -2, top: 0, width: 4, height: 18 }}>
        <InkMark palette={palette} height={18} corner={2} />
      </View>
    </View>
  );
}

export function Block({ palette, children, first, coach }: {
  palette: Palette; children: ReactNode; first?: boolean;
  /** (T293) the key the walkthrough points at this block by */
  coach?: string;
}) {
  const target = useCoachTarget(coach);
  return (
    <View ref={target} collapsable={false} style={{ gap: SPACE.s2,
                   ...(first ? {} : { paddingTop: SPACE.s4, borderTopWidth: 1,
                                      borderTopColor: palette.line }) }}>
      {children}
    </View>
  );
}

/** (T168) The count line: how many gauges stand on this water, how many estimate from others, how many are silent. */
function CountLine({ palette, children }: { palette: Palette; children: ReactNode }) {
  return <Text testID="gauge-count" style={{ ...TYPE.metaBold, color: palette.ink }}>{children}</Text>;
}

/** The one line naming the panel's silent members — quieter than a row, never a row. */
function Silent({ palette, children }: { palette: Palette; children: ReactNode }) {
  return <Text style={{ ...TYPE.meta, color: palette.sub }}>{children}</Text>;
}

/** A note that qualifies the answer, marked by a rule on its left. */
function Caveat({ palette, tone, children }: {
  palette: Palette; tone: string; children: ReactNode;
}) {
  return (
    <View style={{ borderLeftWidth: 3, borderLeftColor: tone, paddingLeft: SPACE.s2 }}>
      <Text style={{ ...TYPE.meta, color: palette.ink }}>{children}</Text>
    </View>
  );
}

/**
 * THE ONE FOLD. Closed by default; its label is core's, and opening it changes no words —
 * it only stops the small print competing with the answer.
 */
export function Fold({ palette, children, label = CONDITIONS_WORDS.fold, testID, head }: {
  palette: Palette; children: ReactNode;
  /** (T920) the fold's words; default "Sources and notes" (the gauge legend's is its count, `gaugesFold`) */
  label?: string; testID?: string;
  /**
   * (T991 round 3) a line of links drawn in place of the label (the Conditions tab's Source row): the chevron alone then
   * opens the fold, a 44 × 44 press named by `label`, so the links stay presses of their own.
   */
  head?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  if (head) return (
    <View testID={testID}>
      <Divider palette={palette} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
        <View style={{ flex: 1 }}>{head}</View>
        <Pressable {...hitProps({ w: 44, h: 44 })} onPress={() => setOpen(!open)} accessibilityRole="button" testID="fold-toggle"
                   aria-expanded={open} accessibilityLabel={label}
                   style={{ width: 44, height: 44, alignItems: "flex-end", justifyContent: "center" }}>
          <Icon name={open ? "collapse" : "expand"} colour={palette.sub} size={16} />
        </Pressable>
      </View>
      {open && <View style={{ gap: SPACE.s3, paddingBottom: SPACE.s3 }}>{children}</View>}
    </View>
  );
  return (
    <View testID={testID} >
      <Divider palette={palette} />
      <Pressable {...hitProps({ w: 300, h: 40 })} onPress={() => setOpen(!open)} accessibilityRole="button"
                 aria-expanded={open} accessibilityLabel={label}
                 style={{ flexDirection: "row", alignItems: "center",
                          paddingVertical: SPACE.s3, gap: SPACE.s2 }}>
        <Text style={{ ...TYPE.kicker, color: palette.sub, flex: 1 }}>
          {label}
        </Text>
        {/* The set's chevron (N1): down while closed, up while open; it carries no words. */}
        <Icon name={open ? "collapse" : "expand"} colour={palette.sub} size={16} />
      </Pressable>
      {open && <View style={{ gap: SPACE.s3, paddingBottom: SPACE.s3 }}>{children}</View>}
    </View>
  );
}

