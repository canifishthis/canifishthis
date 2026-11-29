/**
 * (T1189, owner 2026-11-28: "C: forecast row"; "we want really easy to read ui for knowing what it is saying") THE CONDITIONS
 * FOOT'S FORECAST ROW, drawn: for the watershed in view ONE plain sentence, ONE tile per day (Now + 7) in its band's colour with
 * the band's arrow, pale tiles for the days few of the water's gauges forecast, and a key in words. It decides nothing:
 * `forecastRowVM` (@app/core) words it, `useForecastRow` (@app/ui) reads it, a tap on a tile is the one day pick (`col.pickDay`).
 *
 *   - THE ARROW IS THE BAND's (double up very high, up high, dot normal, down low, double down very low), never the day-to-day
 *     trend: the colour is not the only thing that says it (`bandArrow`, icons.tsx); the tile's spoken label carries the
 *     trend and the word (core's `label`).
 *   - A PALE tile (few gauges forecast the day: `FORECAST_PALE_WORD`) wears its band's colour washed toward the card with a
 *     dashed edge; a day no gauge forecasts is an empty dashed tile with its dash. The three reasons a day is missing are
 *     core's three tile labels (the tile's spoken name).
 *   - Level has no forecast and Temperature none and no group: the row says so in words (`note`), in place of the tiles.
 *   - A TILE WEARS THE MAP'S OWN COLOUR for its percentile (`rampColour`, the map's linear ramp, once), so a river at the 30th
 *     percentile is the same colour on the map and in its tile; the arrow and the word say the band. The key's five swatches are
 *     each band's typical colour (`palette.band`). (PROPOSAL)
 *   - EIGHT TILES FIT A 360 PX PHONE (8 x 44 = 352: the row bleeds into the foot's edges, `ROW_BLEED`); with the Change cell (T1284) there
 *     are nine cells (396 px), so a phone under 396 px wide scrolls. Narrower, or at large text, the row scrolls sideways, and its
 *     cells are sized so a next one is cut about in half by the edge: a visible cue, never a hidden "Sat" or "Change" (PROPOSAL).
 *   - THE ROW KEEPS ONE HEIGHT while the map moves (T1283): two sentence lines and the "Pale days" slot are reserved.
 */
import { BASIN_DAYS_WORDS, FORECAST_ROW_DAYS, FORECAST_ROW_WORDS, temperatureFootVM, type DayHorizon, type ForecastRowVM, type ForecastTile, type Horizon } from "@app/core";
import type { ForecastRowState } from "@app/ui";
import { useMemo } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { PartPending } from "../regs/NetWaiting";
import { hitProps, MIN_HIT } from "../regs/hit";
import { Icon, type IconName } from "../icons";
import { LegendCount } from "../Chrome";
import { FORECAST_PALE_ALPHA, changeRampStops, flowRampStops, inkOn, laid, rampColour, SPACE, type Palette, type StandingBand } from "../theme";
import { TYPE } from "../type";

/** the band's arrow in the one icon table */
const BAND_ICON: Readonly<Record<StandingBand, IconName>> = {
  "much-above": "bandVeryHigh", above: "bandHigh", normal: "bandNormal", below: "bandLow", "much-below": "bandVeryLow",
};
/** the foot bar's own side padding (`LegendStrip`, full) and how far the row bleeds into it, so 8 x 44 px fits a 360 px phone */
const BAR_EDGE = 14;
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
const PALE_SLOT_H = 20;
const ARROW = 20;
/** the normal band's dot is Lucide's `dot`, a 3.75 px mark on its grid: drawn larger than the chevrons so it reads at a glance */
const arrowSize = (band: StandingBand, base: number): number => (band === "normal" ? Math.round(base * 1.6) : base);

/** a band's swatch: its typical colour with its arrow in the ink that holds on it (the tile's own look, small, for the key) */
function BandSwatch({ palette, band, pale = false }: { palette: Palette; band: StandingBand; pale?: boolean }) {
  const fill = pale ? laid(palette.band[band], palette.card, FORECAST_PALE_ALPHA) : palette.band[band];
  return (
    <View style={{ width: 24, height: 18, alignItems: "center", justifyContent: "center", borderWidth: 1.5,
                   borderColor: palette.band[band], borderStyle: pale ? "dashed" : "solid", backgroundColor: fill }}>
      <Icon name={BAND_ICON[band]} colour={pale ? palette.ink : inkOn(fill, palette)} size={arrowSize(band, 14)} />
    </View>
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
               onPress={() => onPick(tile.day)} {...hitProps({ w: MIN_HIT, h: MIN_HIT })}
               style={{ ...(width === null ? { flexGrow: 1, flexShrink: 0, flexBasis: MIN_HIT } : { width, flexShrink: 0 }),
                        minWidth: MIN_HIT, alignItems: "stretch", gap: 2, padding: 2, borderWidth: 2,
                        borderColor: tile.on ? palette.ink : "transparent", borderRadius: palette.r.box }}>
      <Text numberOfLines={1} style={{ ...TYPE.caption, fontSize: 11, lineHeight: 14, textAlign: "center",
                                       fontWeight: tile.on ? "700" : "400", color: tile.on ? palette.ink : palette.sub }}>{tile.chip}</Text>
      <View style={{ minHeight: TILE_H, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: edge,
                     borderStyle: pale || empty ? "dashed" : "solid", backgroundColor: fill }}>
        {empty
          ? <Text style={{ ...TYPE.caption, color: ink }}>{FORECAST_ROW_WORDS.emptyTile}</Text>
          : <Icon name={BAND_ICON[band]} colour={ink} size={arrowSize(band, ARROW)} />}
      </View>
    </Pressable>
  );
}

/**
 * (T1284, owner 2026-11-28: "we still have a way to see the change visually with the delta colouring of streams") THE ROW'S LAST CELL,
 * Change: its word over a box of the change ramp's own three colours (falling, steady, rising: the colours the streams wear). A
 * tap is the one day pick with "change" (the existing horizon); lit it is ringed in ink like the lit day, and no day is lit.
 */
function ChangeCell({ change, palette, theme, onPick, testID, width }: {
  change: NonNullable<ForecastRowVM["change"]>; palette: Palette; theme: string; onPick: (d: Horizon) => void; testID: string; width: number | null;
}) {
  const stops = useMemo(() => changeRampStops(theme), [theme]);
  const swatches = [0.05, 0.5, 0.95].map((at) => rampColour(stops, at));
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={change.label} aria-pressed={change.on}
               onPress={() => onPick("change")} {...hitProps({ w: MIN_HIT, h: MIN_HIT })}
               style={{ ...(width === null ? { flexGrow: 1, flexShrink: 0, flexBasis: MIN_HIT } : { width, flexShrink: 0 }),
                        minWidth: MIN_HIT, alignItems: "stretch", gap: 2, padding: 2, borderWidth: 2,
                        borderColor: change.on ? palette.ink : "transparent", borderRadius: palette.r.box }}>
      <Text numberOfLines={1} style={{ ...TYPE.caption, fontSize: 11, lineHeight: 14, textAlign: "center",
                                       fontWeight: change.on ? "700" : "400", color: change.on ? palette.ink : palette.sub }}>{change.chip}</Text>
      <View style={{ minHeight: TILE_H, flexDirection: "row", borderWidth: 1.5, borderColor: palette.line2 }}>
        {swatches.map((c, i) => <View key={i} style={{ flex: 1, backgroundColor: c }} />)}
      </View>
    </Pressable>
  );
}

/** the key, in words, low to high; the pale line when some day is pale */
function Key({ vm, palette }: { vm: ForecastRowVM; palette: Palette }) {
  return (
    <View style={{ gap: 4 }}>
      <View testID="forecast-key" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, rowGap: 4 }}>
        {[...vm.key].reverse().map((k) => (
          <View key={k.standing} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <BandSwatch palette={palette} band={k.standing as StandingBand} />
            <Text style={{ ...TYPE.caption, color: palette.ink }}>{k.word}</Text>
          </View>
        ))}
      </View>
      <Text testID="forecast-key-note" style={{ ...TYPE.caption, color: palette.sub }}>{FORECAST_ROW_WORDS.keyNote}</Text>
      {/* the pale line's slot is there whether or not some day is pale (T1283): the row keeps one height while the map moves */}
      <View testID="forecast-pale-slot" style={{ minHeight: PALE_SLOT_H, justifyContent: "center" }}>
        {vm.paleKey !== null && (
          <View testID="forecast-pale-key" style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <BandSwatch palette={palette} band="normal" pale />
            <Text style={{ ...TYPE.caption, color: palette.ink }}>{vm.paleKey}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

/** The forecast row for Flow or Level: every state a shown one (loading, failed, in no group, offline, no reading now, no forecast). */
export function ForecastRow({ state, palette, theme, onPick, testID = "forecast-row" }: {
  state: ForecastRowState; palette: Palette; theme: string; onPick: (d: Horizon) => void; testID?: string;
}) {
  const stops = useMemo(() => flowRampStops(theme), [theme]);
  // the row's room: the window less the bar's edges plus the bleed. Eight press-floor tiles fit it, or it scrolls, with a next tile cut in half
  const rowW = useWindowDimensions().width - 2 * (BAR_EDGE - ROW_BLEED);
  // (T1284) the Change cell is one more press-floor cell at the end: 9 x 44 = 396, so a phone under 396 px wide scrolls with its half-cell cue
  const cells = FORECAST_ROW_DAYS + 1 + (state.state === "ready" && state.vm.change !== null ? 1 : 0);
  const fits = rowW >= cells * MIN_HIT;
  const scrollTile = fits ? null : rowW / (Math.floor(rowW / (MIN_HIT + 4)) + 0.5);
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
                     width={vm.note !== null ? MIN_HIT : scrollTile} />
          ))}
          {vm.change !== null && (
            <ChangeCell change={vm.change} palette={palette} theme={theme} onPick={onPick} testID={`${testID}-change`} width={scrollTile} />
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
      {!vm.offline && <Key vm={vm} palette={palette} />}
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
