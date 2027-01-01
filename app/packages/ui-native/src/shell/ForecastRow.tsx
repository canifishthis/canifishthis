/**
 * (T1189, owner 2026-11-28: "C: forecast row"; "we want really easy to read ui for knowing what it is saying") THE CONDITIONS
 * FOOT'S FORECAST ROW, drawn: for the watershed in view ONE plain sentence, ONE tile per day (Now + 7) in its band's colour with
 * its flow's move from the day before as arrows (T1299), pale tiles for the days few of the water's gauges forecast, and a key in words. It decides nothing:
 * `forecastRowVM` (@app/core) words it, `useForecastRow` (@app/ui) reads it, a tap on a tile is the one day pick (`col.pickDay`).
 *
 *   - THE ARROWS ARE THE FLOW'S MOVE (T1299; T1401, owner 2026-12-04 "A: arrows"): an arrow up for a little more water, two for much
 *     more, an arrow down for less, two for much less, a flat line for the same (core's `dayMove`); never the band, which the colour
 *     and the word say. Now, Level and a day with no move known draw no arrow. Their key is the Key card's (`MapKey`), not a line here.
 *   - THE ROW'S LAST CELL, CHANGE, IS GONE (T1401): Change is the picker's fourth segment (Flow | Level | Temp | Change).
 *   - A PALE tile (few gauges forecast the day: `FORECAST_PALE_WORD`) wears its band's colour washed toward the card with a
 *     dashed edge; a day no gauge forecasts is an empty dashed tile with its dash. The three reasons a day is missing are
 *     core's three tile labels (the tile's spoken name).
 *   - Level has no forecast and Temperature none and no group: the row says so in words (`note`), in place of the tiles. A watershed with no
 *     FLOW forecast keeps its days as empty tiles, the note under them (T1933).
 *   - A TILE WEARS ITS BAND'S COLOUR (T1401, owner 2026-12-04 "A: 5 flat colours"): `palette.band`, the five colours the map, the gauge
 *     dots and the key use, cut at the percentiles 10, 25, 75 and 90. No blend between bands.
 *   - EIGHT CELLS, ROOM TO SPARE (T1284 review, T1401): each cell is as wide as its day name needs (`flexBasis: auto`, never cut)
 *     and the room left is shared equally, so eight fit a 320 px phone at normal text with no sideways scroll. At a large
 *     system text size the words need more than the row has, and then, and only then, the row scrolls (the sweep's 2.0x).
 *   - THE ROW KEEPS ONE HEIGHT while the map moves (T1283): two sentence lines and one key line (two at a large text size, T1408) are reserved.
 */
import { BASIN_DAYS_WORDS, FORECAST_ROW_WORDS, temperatureFootVM, type DayHorizon, type ForecastRowVM, type ForecastTile, type Horizon } from "@app/core";
import { useUnits, type ForecastFrom, type ForecastRowState } from "@app/ui";
import { ScrollView, View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { PartPending } from "../regs/NetWaiting";
import { hitProps, MIN_HIT } from "../regs/hit";
import { Icon } from "../icons";
import { LegendCount } from "../Chrome";
import { ForecastFromLine } from "../ForecastFrom";
import { FORECAST_PALE_ALPHA, inkOn, laid, round, satelliteKeyEdge, SPACE, type Palette, type StandingBand } from "../theme";
import { TYPE } from "../type";
import { useCappedScale } from "../textScale";
import { useAreaWidth } from "../sidePanel";

/** how far the row bleeds into the foot bar's side padding (`LegendStrip`, full: 14 px), so nine cells share 356 px of a 360 px phone */
const ROW_BLEED = 12;
/** the legend bar's side padding (`LegendStrip`, full): the row is the window less two of these */
const LEGEND_PAD = 14;
const TILE_H = 34;
/** the gap between a day's name and its box (the note's cell keeps the same, T1499) */
const TILE_GAP = 2;
/**
 * (T1283, owner 2026-11-28: "make sure as we scroll around the condition forecast row doesn't change size") THE ROW'S ROOM IS
 * RESERVED, so it never moves while the map does: the sentence two lines (`SENTENCE_LINES` x its 19 px line), and the "Pale days"
 * line's slot (the swatch is 18 px) kept whether or not some day is pale. A sentence on a third line (a very long name, large
 * text) is the one thing that may still grow it.
 */
const SENTENCE_LINE = 19;
const SENTENCE_LINES = 2;
/**
 * (T1408, owner 2026-12-04 "so much white space here") the key line's reserved room: ONE caption line where it holds what can show, TWO where it cannot.
 * The tap hint and the pale line ("Pale days mean the forecast is unsure", T1343) stand side by side on one line when the row is wide enough for both:
 * `KEY_LINE_FIT` px at normal text (measured in Chrome with the real face: 51 + 12 + 228 = 291; `tools/system-text-labels.test.ts` "key slot never
 * grows" pins it, so a longer wording fails there), with 4 px to spare. A narrower row (a 320 px phone: 292), a larger text size, or the ring note
 * (`gaugeNote`, a third part) reserves TWO lines, so the row never changes height while the map moves (T1283). A line is its caption line
 * (18 px, 20 where the pale key's own minimum is larger) times the text size, `useCappedScale` (`textScale.ts`: the same on web and native).
 */
const KEY_LINE_H = 20;
const KEY_LINE_FIT = 291;
const KEY_LINE_SPARE = 4;
export const keySlotHeight = (fontScale: number, rowWidth: number, ringNote = false): number =>
  Math.ceil(Math.max(KEY_LINE_H, 18 * fontScale)) * (ringNote || KEY_LINE_FIT * fontScale + KEY_LINE_SPARE > rowWidth ? 2 : 1);
/** a cell's share is never less than this (a 360 px phone gives 39.5 px; the press reaches 44 through `hitSlop`) */
const CELL_MIN = 32;
const ARROW = 16;
/** (T1401, owner 2026-12-04 "A: arrows") THE DAY NAMES' size: words are never under 12 px (owner 2026-11-30) */
const DAY_NAME = { ...TYPE.pill, lineHeight: 14, letterSpacing: 0, textTransform: "none" } as const;

/**
 * (T1401, "A: arrows") A MOVE, AS ARROWS: an arrow up for a little more water, two for much more, an arrow down for less, two for much
 * less, a flat line for the same (Lucide's arrow-up, arrow-down, minus). Never a chevron: a chevron means a screen (UI-SPEC 6.2). The
 * tile's spoken name says it in words (core's `move`), so the arrows are hidden from a screen reader.
 */
function MoveMark({ move, colour }: { move: NonNullable<ForecastTile["move"]>; colour: string }) {
  const name = move === "same" ? "moveSame" : move === "up" || move === "upLot" ? "moveUp" : "moveDown";
  const count = move === "upLot" || move === "downLot" ? 2 : 1;
  return (
    <View testID={`move-${move}`} aria-hidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", alignItems: "center" }}>
      {Array.from({ length: count }, (_, i) => <Icon key={i} name={name} colour={colour} size={ARROW} />)}
    </View>
  );
}

/** the key's swatch, small so the five bands and their words stand on ONE line from 360 px up (owner 2026-11-28: "legend stays one line generally for forecast") */
const SWATCH_W = 18;
const SWATCH_H = 16;
/** a band's swatch: its typical colour, no mark (the tile's own look, small, for the key; the word beside it names the band) */
export function BandSwatch({ palette, band, pale = false, width = SWATCH_W, height = SWATCH_H }: { palette: Palette; band: StandingBand; pale?: boolean; width?: number; height?: number }) {
  const fill = pale ? laid(palette.band[band], palette.card, FORECAST_PALE_ALPHA) : palette.band[band];
  return (
    <View style={{ width, height, borderWidth: 1.5,
                   borderColor: palette.band[band], borderStyle: pale ? "dashed" : "solid", backgroundColor: fill }} />
  );
}

/** one day: its name over a tile in the map's colour for its percentile; the lit day is ringed in ink */
function DayTile({ tile, palette, onPick, testID, width, selectable }: {
  tile: ForecastTile; palette: Palette; onPick: (d: Horizon) => void; testID: string;
  /** the spot page's picker (T1379): the ringed tile is also `aria-selected` for the screen reader */
  selectable: boolean;
  /** a fixed width when the row scrolls (a next tile is cut by the edge); else the tile grows to share the row */
  width: number | null;
}) {
  const band = tile.standing === null || tile.standing === "no-record" ? null : tile.standing;
  const pale = tile.state === "unsure";
  const empty = band === null || tile.percentile === null;
  // (T1401, "A: 5 flat colours") the band's own colour, the map's and the key's: no blend between bands
  const ramp = empty ? null : palette.band[band as StandingBand];
  const fill = ramp === null ? "transparent" : pale ? laid(ramp, palette.card, FORECAST_PALE_ALPHA) : ramp;
  const edge = ramp === null ? palette.line2 : ramp;
  const ink = ramp === null ? palette.sub : pale ? palette.ink : inkOn(ramp, palette);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={tile.label} aria-pressed={tile.on} {...(selectable ? { "aria-selected": tile.on } : {})}
               onPress={() => onPick(tile.day)} {...hitProps({ w: CELL_MIN, h: MIN_HIT })}
               style={{ ...(width === null ? { flexGrow: 1, flexShrink: 0, flexBasis: "auto" } : { width, flexShrink: 0 }),
                        minWidth: width === null ? CELL_MIN : MIN_HIT, alignItems: "stretch", gap: TILE_GAP, padding: 0, borderWidth: 2,
                        borderColor: tile.on ? palette.ink : "transparent", borderRadius: palette.r.box }}>
      <Text numberOfLines={1} style={{ ...DAY_NAME, textAlign: "center",
                                       fontWeight: tile.on ? "700" : "400", color: tile.on ? palette.ink : palette.sub }}>{tile.chip}</Text>
      <View style={{ flexGrow: 1, minHeight: TILE_H, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: edge,
                     borderStyle: pale || empty ? "dashed" : "solid", backgroundColor: fill }}>
        {empty
          ? <Text style={{ ...TYPE.caption, color: ink }}>{tile.said ?? FORECAST_ROW_WORDS.emptyTile}</Text>
          : tile.move !== null ? <MoveMark move={tile.move} colour={ink} /> : null}
      </View>
    </Pressable>
  );
}

/** (T1401) the band key and the arrows' key moved into the map's one Key card (`MapKey`); this is what stays under the tiles: the tap hint, the pale line, the ring note */
function Foot({ vm, palette, gaugeNote, tapHint, note, from }: { from: ForecastFrom | null; vm: ForecastRowVM; palette: Palette; gaugeNote: GaugeNote | null; tapHint: boolean; note: string | null }) {
  const fontScale = useCappedScale();
  const rowWidth = useAreaWidth() - 2 * LEGEND_PAD;
  return (
    <View style={{ gap: 4 }}>
      {/* the key line's slot (T1283, T1284): the pale line and the gauge note live in it side by side, or wrapped inside it; the slot is
          there whether or not either shows: the row keeps one height while the map moves */}
      <View testID="forecast-pale-slot" style={{ minHeight: keySlotHeight(fontScale, rowWidth, gaugeNote !== null), flexDirection: "row", flexWrap: "wrap", alignContent: "flex-start",
                                                 alignItems: "center", columnGap: 12, rowGap: 0 }}>
        {/* (T2169) where there is a forecast to pick its name stands here, in the hint's place: the row keeps its height */}
        {tapHint && from && vm.quantity !== "level" ? <ForecastFromLine from={from} palette={palette} over /> : tapHint && (
          <Text testID="forecast-tap-hint" style={{ ...TYPE.caption, color: palette.sub }}>{BASIN_DAYS_WORDS.tapDay}</Text>
        )}
        {/* (T1933) beside the empty days: why they are empty. A row with a note has no pale day, so the slot keeps its one line */}
        {note !== null && <Text testID="forecast-row-note" style={{ ...TYPE.caption, color: palette.ink }}>{note}</Text>}
        {vm.paleKey !== null && (
          <View testID="forecast-pale-key" style={{ minHeight: 20, flexDirection: "row", alignItems: "center", gap: 4 }}>
            <BandSwatch palette={palette} band="normal" pale />
            <Text style={{ ...TYPE.caption, color: palette.ink }}>{vm.paleKey}</Text>
          </View>
        )}
        {gaugeNote !== null && (
          <View testID="gauge-only-key" style={{ minHeight: 20, flexDirection: "row", alignItems: "center", gap: 4 }}>
            <View testID="legend-ring" style={{ width: 12, height: 12, borderRadius: round(12), backgroundColor: gaugeNote.fill,
                                                borderWidth: 2.5, borderColor: gaugeNote.ring }} />
            <Text style={{ ...TYPE.caption, color: palette.sub }}>{gaugeNote.label}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

/** the ring's note: its words and the grey dot's fill and ring colours (the map's own, `gaugeOnlyColours`) */
export interface GaugeNote { readonly label: string; readonly fill: string; readonly ring: string }

/** The forecast row for Flow or Level: every state a shown one (loading, failed, in no group, offline, no reading now, no forecast). */
export function ForecastRow({ state, palette, onPick, gaugeNote = null, testID = "forecast-row", selectable = false, from = null }: {
  /** (T2169) the forecast the days are from, where the reader can pick one */
  from?: ForecastFrom | null;
  selectable?: boolean;
  state: ForecastRowState; palette: Palette; onPick: (d: Horizon) => void;
  /** (T1283) the ring's note ("Ring: gauge reports level"), in the key line's slot; null: not shown (gauge dots off, Temperature) */
  gaugeNote?: GaugeNote | null; testID?: string;
}) {
  // the row's own box is there in every state (the states below are inside it), so the foot is findable while it waits or fails
  if (state.state === "loading" || state.state === "failed")
    return <View testID={testID}><PartPending palette={palette} what={BASIN_DAYS_WORDS.part} state={state.state} onRetry={state.state === "failed" ? state.again : undefined} testID={`${testID}-${state.state}`} /></View>;
  if (state.state === "none")
    return <View testID={testID}><Text testID={`${testID}-none`} style={{ ...TYPE.small, color: palette.sub }}>{state.line}</Text></View>;
  const { vm } = state;
  // (T2103, owner 2026-12-28 "A: One sentence") Change is one answer for its ten days: no row of days in Flow's colours under the map's
  if (vm.changeNote !== undefined)
    return (
      <View testID={testID} style={{ gap: SPACE.s1, paddingBottom: SPACE.s1 }}>
        <Text testID={`${testID}-sentence`} accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{vm.sentence}</Text>
        <Text testID={`${testID}-change-note`} style={{ ...TYPE.small, color: palette.sub }}>{vm.changeNote}</Text>
      </View>
    );
  const now = vm.tiles[0];
  // (T1933, Dawson 2026-12-25, r47-map-3) FLOW'S DAYS ARE ALWAYS THERE TO TAP: the day picked is the whole map's, and other rivers on it may
  // have a forecast where this watershed has none. Its days are then empty tiles, and the note stands under them. Under Level no water has
  // a forecast: only Now keeps a tile and the note stands for the rest
  const inPlace = vm.quantity === "level" ? vm.note : null;
  const tiles = inPlace === null ? vm.tiles : vm.tiles.slice(0, 1);
  return (
    <View testID={testID} style={{ gap: SPACE.s2 }}>
      {vm.sentence !== "" && <Text testID={`${testID}-sentence`} accessibilityRole="header"
            style={{ ...TYPE.bodyStrong, fontSize: 13.5, lineHeight: SENTENCE_LINE, minHeight: SENTENCE_LINE * SENTENCE_LINES,
                      color: palette.ink }}>{vm.sentence}</Text>}
      {!vm.offline && now && (
        <ScrollView testID={`${testID}-days`} horizontal showsHorizontalScrollIndicator={false} role="group"
                    style={{ marginHorizontal: -ROW_BLEED }} contentContainerStyle={{ flexGrow: 1, alignItems: "stretch" }}>
          {tiles.map((t) => (
            <DayTile key={t.day} tile={t} palette={palette} onPick={onPick} selectable={selectable} testID={`${testID}-day-${t.day as DayHorizon}`}
                     width={inPlace !== null ? MIN_HIT : null} />
          ))}
          {inPlace !== null && (
            // (T1499) THE NOTE'S BOX IS THE NOW TILE'S TWIN: the same frame (2 px) and the same name slot above the box (an unseen `DAY_NAME`
            // line + 2 gap), and the row stretches both cells, so the Now box and this box share one top and one height at any text size
            <View testID={`${testID}-note-cell`} style={{ flex: 1, borderWidth: 2, borderColor: "transparent", gap: TILE_GAP, paddingRight: SPACE.s2 }}>
              {/* the name slot: the tile's own day-name line, unseen, so the slot grows with the text size exactly as the tile's name does */}
              <Text aria-hidden numberOfLines={1} style={{ ...DAY_NAME, color: "transparent" }}>{"\u00A0"}</Text>
              <View style={{ flexGrow: 1, minHeight: TILE_H, justifyContent: "center", paddingHorizontal: SPACE.s2, borderWidth: 1.5,
                             borderStyle: "dashed", borderColor: palette.line2 }}>
                <Text testID={`${testID}-note`} style={{ ...TYPE.small, color: palette.sub }}>{inPlace}</Text>
              </View>
            </View>
          )}
        </ScrollView>
      )}
      {!vm.offline && <Foot vm={vm} palette={palette} gaugeNote={gaugeNote} tapHint={tiles.length > 0} note={inPlace === null ? vm.note : null} from={from} />}
    </View>
  );
}

/** Temperature's foot: no group sentence and no forecast, so its title, that there is none, and its six steps in words. */
export function TemperatureRow({ palette, sat = false, keyOpen = false, testID = "temperature-row" }: { palette: Palette; /** (T2123) the open Key says the six colours: here they would be said twice */ keyOpen?: boolean; /** (T2151) over satellite: a pale swatch gets the key's outline */ sat?: boolean; testID?: string }) {
  const t = temperatureFootVM(useUnits());
  return (
    <View testID={testID} style={{ gap: SPACE.s2 }}>
      <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, fontSize: 13.5, lineHeight: 19, color: palette.ink }}>{t.title}</Text>
      <Text testID={`${testID}-note`} style={{ ...TYPE.small, color: palette.sub }}>{t.note}</Text>
      {!keyOpen && <View testID={`${testID}-colours`} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 18, rowGap: 4 }}>
        {t.key.map((b) => <LegendCount key={b.band} palette={palette} colour={palette.temp[b.band]} outline={sat ? satelliteKeyEdge(palette, palette.temp[b.band]) : undefined} label={b.label} />)}
      </View>}
    </View>
  );
}
