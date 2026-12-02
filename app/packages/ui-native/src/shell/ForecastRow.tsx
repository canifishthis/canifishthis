/**
 * (T1189, owner 2026-11-28: "C: forecast row"; "we want really easy to read ui for knowing what it is saying") THE CONDITIONS
 * FOOT'S FORECAST ROW, drawn: for the watershed in view ONE plain sentence, ONE tile per day (Now + 7) in its band's colour with
 * its flow's move from the day before as arrows (T1299), pale tiles for the days few of the water's gauges forecast, and a key in words. It decides nothing:
 * `forecastRowVM` (@app/core) words it, `useForecastRow` (@app/ui) reads it, a tap on a tile is the one day pick (`col.pickDay`).
 *
 *   - THE ARROWS ARE THE FLOW'S MOVE (T1299, owner 2026-11-29: "1 arrow for a bit and 2 for a lot"): one up or down for a little,
 *     two for a lot, a flat line for about the same (core's `dayMove`, `MOVE_A_LITTLE` / `MOVE_A_LOT`); never the band, which the
 *     colour and the word say. Now, Level and a day with no move known draw no arrow. The arrows' key is its own line under the
 *     band key, its room held on every Flow row so the row keeps one height while the map moves.
 *   - A PALE tile (few gauges forecast the day: `FORECAST_PALE_WORD`) wears its band's colour washed toward the card with a
 *     dashed edge; a day no gauge forecasts is an empty dashed tile with its dash. The three reasons a day is missing are
 *     core's three tile labels (the tile's spoken name).
 *   - Level has no forecast and Temperature none and no group: the row says so in words (`note`), in place of the tiles.
 *   - A TILE WEARS THE MAP'S OWN COLOUR for its percentile (`rampColour`, the map's linear ramp, once), so a river at the 30th
 *     percentile is the same colour on the map and in its tile; the arrow and the word say the band. The key's five swatches are
 *     each band's typical colour (`palette.band`). (PROPOSAL)
 *   - NINE CELLS, ROOM TO SPARE (T1284 review): each cell is as wide as its word needs (`flexBasis: auto`, never cut: the Change cell's word is
 *     the widest) and the room left is shared equally, so nine fit a 320 px phone at normal text with no sideways scroll. At a large
 *     system text size the words need more than the row has, and then, and only then, the row scrolls (the sweep's 2.0x).
 *   - THE KEY IS ONE LINE (T1284 follow-up): small swatches and tight gaps put the five bands on one line at 360 px and wider at normal
 *     text (`forecast-row-layout.test.ts`); at 320 px or a large system text it may wrap (the key's own row wraps, never cuts a word).
 *   - THE ROW KEEPS ONE HEIGHT while the map moves (T1283): two sentence lines and the "Pale days" slot are reserved.
 */
import { BASIN_DAYS_WORDS, FORECAST_ROW_WORDS, temperatureFootVM, type DayHorizon, type ForecastRowVM, type ForecastTile, type Horizon,
         type Move } from "@app/core";
import type { ForecastRowState } from "@app/ui";
import { useMemo } from "react";
import { ScrollView, View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { PartPending } from "../regs/NetWaiting";
import { hitProps, MIN_HIT } from "../regs/hit";
import { Icon, type IconName } from "../icons";
import { LegendCount } from "../Chrome";
import { FORECAST_PALE_ALPHA, flowRampStops, inkOn, laid, rampColour, round, SPACE, type Palette, type StandingBand } from "../theme";
import { TYPE } from "../type";

/** how far the row bleeds into the foot bar's side padding (`LegendStrip`, full: 14 px), so nine cells share 356 px of a 360 px phone */
const ROW_BLEED = 12;
const TILE_H = 34;
/**
 * (T1283, owner 2026-11-28: "make sure as we scroll around the condition forecast row doesn't change size") THE ROW'S ROOM IS
 * RESERVED, so it never moves while the map does: the sentence two lines (`SENTENCE_LINES` x its 19 px line), and the "Pale days"
 * line's slot (the swatch is 18 px) kept whether or not some day is pale. A sentence on a third line (a very long name, large
 * text) is the one thing that may still grow it.
 */
const SENTENCE_LINE = 19;
const SENTENCE_LINES = 2;
/** the key line's reserved room: TWO caption lines (the pale line and the gauge note side by side, or wrapped) */
const KEY_SLOT_H = 40;
/** a cell's share is never less than this (a 360 px phone gives 39.5 px; the press reaches 44 through `hitSlop`) */
const CELL_MIN = 32;
const ARROW = 20;
/** (T1299) a move's arrows in the one icon table */
const MOVE_ICON: Readonly<Record<Move, IconName>> = {
  upLot: "moveUpLot", up: "moveUp", same: "moveSame", down: "moveDown", downLot: "moveDownLot",
};
/** the arrow key's line: one caption line, held on every Flow row */
const MOVE_KEY_H = 18;
const MOVE_KEY_ICON = 13;

/** the key's swatch, small so the five bands and their words stand on ONE line from 360 px up (owner 2026-11-28: "legend stays one line generally for forecast") */
const SWATCH_W = 18;
const SWATCH_H = 16;
/** a band's swatch: its typical colour, no mark (the tile's own look, small, for the key; the word beside it names the band) */
function BandSwatch({ palette, band, pale = false }: { palette: Palette; band: StandingBand; pale?: boolean }) {
  const fill = pale ? laid(palette.band[band], palette.card, FORECAST_PALE_ALPHA) : palette.band[band];
  return (
    <View style={{ width: SWATCH_W, height: SWATCH_H, borderWidth: 1.5,
                   borderColor: palette.band[band], borderStyle: pale ? "dashed" : "solid", backgroundColor: fill }} />
  );
}

/** one day: its name over a tile in the map's colour for its percentile; the lit day is ringed in ink */
function DayTile({ tile, palette, stops, onPick, testID, width }: {
  tile: ForecastTile; palette: Palette; stops: readonly { at: number; colour: string }[]; onPick: (d: Horizon) => void; testID: string;
  /** a fixed width when the row scrolls (a next tile is cut by the edge); else the tile grows to share the row */
  width: number | null;
}) {
  const band = tile.standing === null || tile.standing === "no-record" ? null : tile.standing;
  const pale = tile.state === "unsure";
  const empty = band === null || tile.percentile === null;
  const ramp = empty ? null : rampColour(stops, tile.percentile!);
  const fill = ramp === null ? "transparent" : pale ? laid(ramp, palette.card, FORECAST_PALE_ALPHA) : ramp;
  const edge = ramp === null ? palette.line2 : ramp;
  const ink = ramp === null ? palette.sub : pale ? palette.ink : inkOn(ramp, palette);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={tile.label} aria-pressed={tile.on}
               onPress={() => onPick(tile.day)} {...hitProps({ w: CELL_MIN, h: MIN_HIT })}
               style={{ ...(width === null ? { flexGrow: 1, flexShrink: 0, flexBasis: "auto" } : { width, flexShrink: 0 }),
                        minWidth: width === null ? CELL_MIN : MIN_HIT, alignItems: "stretch", gap: 2, padding: 0, borderWidth: 2,
                        borderColor: tile.on ? palette.ink : "transparent", borderRadius: palette.r.box }}>
      <Text numberOfLines={1} style={{ ...TYPE.caption, fontSize: 11, lineHeight: 14, textAlign: "center",
                                       fontWeight: tile.on ? "700" : "400", color: tile.on ? palette.ink : palette.sub }}>{tile.chip}</Text>
      <View style={{ minHeight: TILE_H, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: edge,
                     borderStyle: pale || empty ? "dashed" : "solid", backgroundColor: fill }}>
        {empty
          ? <Text style={{ ...TYPE.caption, color: ink }}>{FORECAST_ROW_WORDS.emptyTile}</Text>
          : tile.move !== null ? <Icon name={MOVE_ICON[tile.move]} colour={ink} size={ARROW} /> : null}
      </View>
    </Pressable>
  );
}

/**
 * (T1284, owner 2026-11-28: "we still have a way to see the change visually with the delta colouring of streams") THE ROW'S LAST CELL,
 * Change: its word over a neutral tile with ONE symbol, a line that rises and falls (the colours are explained by the change key in the foot). A
 * tap is the one day pick with "change" (the existing horizon); lit it is ringed in ink like the lit day, and no day is lit.
 */
function ChangeCell({ change, palette, onPick, testID, width }: {
  change: NonNullable<ForecastRowVM["change"]>; palette: Palette; onPick: (d: Horizon) => void; testID: string; width: number | null;
}) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={change.label} aria-pressed={change.on}
               onPress={() => onPick("change")} {...hitProps({ w: CELL_MIN, h: MIN_HIT })}
               style={{ ...(width === null ? { flexGrow: 1, flexShrink: 0, flexBasis: "auto" } : { width, flexShrink: 0 }),
                        minWidth: width === null ? CELL_MIN : MIN_HIT, alignItems: "stretch", gap: 2, padding: 0, borderWidth: 2,
                        borderColor: change.on ? palette.ink : "transparent", borderRadius: palette.r.box }}>
      <Text numberOfLines={1} style={{ ...TYPE.caption, fontSize: 10, lineHeight: 14, textAlign: "center",
                                       fontWeight: change.on ? "700" : "400", color: change.on ? palette.ink : palette.sub }}>{change.chip}</Text>
      <View style={{ minHeight: TILE_H, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: palette.sub,
                     backgroundColor: palette.tint }}>
        <Icon name="change" colour={palette.ink} size={ARROW} />
      </View>
    </Pressable>
  );
}

/** (T1299) the arrows' key: "From the day before:" then each pair of arrows and its words; shown when some tile has a move */
function MoveKey({ vm, palette }: { vm: ForecastRowVM; palette: Palette }) {
  const W = FORECAST_ROW_WORDS;
  return (
    <View testID="forecast-move-slot" style={{ minHeight: MOVE_KEY_H }}>
      {vm.moves && (
        <View testID="forecast-move-key" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8, rowGap: 2 }}>
          <Text style={{ ...TYPE.caption, color: palette.sub }}>{W.moveKeyLead}</Text>
          {W.moveKey.map((k) => (
            <View key={k.word} style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
              {k.moves.map((m) => <Icon key={m} name={MOVE_ICON[m]} colour={palette.ink} size={MOVE_KEY_ICON} />)}
              <Text style={{ ...TYPE.caption, color: palette.ink }}>{k.word}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/** the key, in words, low to high; the arrows' key (Flow); the pale line when some day is pale */
function Key({ vm, palette, gaugeNote, tapHint }: { vm: ForecastRowVM; palette: Palette; gaugeNote: GaugeNote | null; tapHint: boolean }) {
  return (
    <View style={{ gap: 4 }}>
      <View testID="forecast-key" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8, rowGap: 4 }}>
        {[...vm.key].reverse().map((k) => (
          <View key={k.standing} style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
            <BandSwatch palette={palette} band={k.standing as StandingBand} />
            <Text style={{ ...TYPE.caption, color: palette.ink }}>{k.word}</Text>
          </View>
        ))}
      </View>
      {vm.quantity === "discharge" && <MoveKey vm={vm} palette={palette} />}
      {/* the key line's slot (T1283, T1284): the pale line and the gauge note live in it side by side, or wrapped inside it; the slot is
          there whether or not either shows: the row keeps one height while the map moves */}
      <View testID="forecast-pale-slot" style={{ minHeight: KEY_SLOT_H, flexDirection: "row", flexWrap: "wrap", alignContent: "flex-start",
                                                 alignItems: "center", columnGap: 12, rowGap: 0 }}>
        {tapHint && (
          <Text testID="forecast-tap-hint" style={{ ...TYPE.caption, color: palette.sub }}>{BASIN_DAYS_WORDS.tapDay}</Text>
        )}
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
export function ForecastRow({ state, palette, theme, onPick, gaugeNote = null, testID = "forecast-row" }: {
  state: ForecastRowState; palette: Palette; theme: string; onPick: (d: Horizon) => void;
  /** (T1283) the ring's note ("Ring: gauge reports level"), in the key line's slot; null: not shown (gauge dots off, Temperature) */
  gaugeNote?: GaugeNote | null; testID?: string;
}) {
  const stops = useMemo(() => flowRampStops(theme), [theme]);
  // the row's own box is there in every state (the states below are inside it), so the foot is findable while it waits or fails
  if (state.state === "loading" || state.state === "failed")
    return <View testID={testID}><PartPending palette={palette} what={BASIN_DAYS_WORDS.part} state={state.state} testID={`${testID}-${state.state}`} /></View>;
  if (state.state === "none")
    return <View testID={testID}><Text testID={`${testID}-none`} style={{ ...TYPE.small, color: palette.sub }}>{state.line}</Text></View>;
  const { vm } = state;
  const now = vm.tiles[0];
  // the tiles that say something; with a `note` (nothing ahead can be read) only Now keeps a tile and the note stands for the rest
  const tiles = vm.note === null ? vm.tiles : vm.tiles.slice(0, 1);
  return (
    <View testID={testID} style={{ gap: SPACE.s2 }}>
      <Text testID={`${testID}-sentence`} accessibilityRole="header"
            style={{ ...TYPE.bodyStrong, fontSize: 13.5, lineHeight: SENTENCE_LINE, minHeight: SENTENCE_LINE * SENTENCE_LINES,
                      color: palette.ink }}>{vm.sentence}</Text>
      {!vm.offline && now && (
        <ScrollView testID={`${testID}-days`} horizontal showsHorizontalScrollIndicator={false} role="group"
                    style={{ marginHorizontal: -ROW_BLEED }} contentContainerStyle={{ flexGrow: 1, alignItems: "flex-start" }}>
          {tiles.map((t) => (
            <DayTile key={t.day} tile={t} palette={palette} stops={stops} onPick={onPick} testID={`${testID}-day-${t.day as DayHorizon}`}
                     width={vm.note !== null ? MIN_HIT : null} />
          ))}
          {vm.change !== null && (
            <ChangeCell change={vm.change} palette={palette} onPick={onPick} testID={`${testID}-change`} width={null} />
          )}
          {vm.note !== null && (
            <View style={{ flex: 1, minHeight: MIN_HIT, justifyContent: "flex-end", paddingBottom: 2, paddingRight: SPACE.s2 }}>
              <View style={{ minHeight: TILE_H, justifyContent: "center", paddingHorizontal: SPACE.s2, borderWidth: 1.5,
                             borderStyle: "dashed", borderColor: palette.line2 }}>
                <Text testID={`${testID}-note`} style={{ ...TYPE.small, color: palette.sub }}>{vm.note}</Text>
              </View>
            </View>
          )}
        </ScrollView>
      )}
      {!vm.offline && <Key vm={vm} palette={palette} gaugeNote={gaugeNote} tapHint={tiles.length > 0} />}
    </View>
  );
}

/** Temperature's foot: no group sentence and no forecast, so its title, that there is none, and its three bands in words. */
export function TemperatureRow({ palette, testID = "temperature-row" }: { palette: Palette; testID?: string }) {
  const t = temperatureFootVM();
  return (
    <View testID={testID} style={{ gap: SPACE.s2 }}>
      <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, fontSize: 13.5, lineHeight: 19, color: palette.ink }}>{t.title}</Text>
      <Text testID={`${testID}-note`} style={{ ...TYPE.small, color: palette.sub }}>{t.note}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 18, rowGap: 4 }}>
        {t.key.map((b) => <LegendCount key={b.band} palette={palette} colour={palette.temp[b.band]} label={b.label} />)}
      </View>
    </View>
  );
}
