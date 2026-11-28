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
 *   - (PROPOSAL: eight tiles scroll sideways when the foot is narrower than 8 x 44 px: a phone at 360 px or at large text; the
 *     repo's own pattern for a day strip, as `BasinDays` did.)
 */
import { BASIN_DAYS_WORDS, temperatureFootVM, type DayHorizon, type ForecastRowVM, type ForecastTile, type Horizon } from "@app/core";
import type { ForecastRowState } from "@app/ui";
import { ScrollView, View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { PartPending } from "../regs/NetWaiting";
import { hitProps, MIN_HIT } from "../regs/hit";
import { Icon, type IconName } from "../icons";
import { LegendCount } from "../Chrome";
import { FORECAST_PALE_ALPHA, laid, SPACE, type Palette, type StandingBand } from "../theme";
import { TYPE } from "../type";

/** the band's arrow in the one icon table */
const BAND_ICON: Readonly<Record<StandingBand, IconName>> = {
  "much-above": "bandVeryHigh", above: "bandHigh", normal: "bandNormal", below: "bandLow", "much-below": "bandVeryLow",
};
const TILE_H = 34;
const ARROW = 20;
/** the normal band's dot is Lucide's `dot`, a 3.75 px mark on its grid: drawn larger than the chevrons so it reads at a glance */
const arrowSize = (band: StandingBand, base: number): number => (band === "normal" ? Math.round(base * 1.6) : base);

/** a band's swatch: its colour with its arrow in the ink that holds on it (the tile's own look, small, for the key) */
function BandSwatch({ palette, band, pale = false }: { palette: Palette; band: StandingBand; pale?: boolean }) {
  return (
    <View style={{ width: 24, height: 18, alignItems: "center", justifyContent: "center", borderWidth: 1.5,
                   borderColor: palette.band[band], borderStyle: pale ? "dashed" : "solid",
                   backgroundColor: pale ? laid(palette.band[band], palette.card, FORECAST_PALE_ALPHA) : palette.band[band] }}>
      <Icon name={BAND_ICON[band]} colour={pale ? palette.ink : palette.onBand[band]} size={arrowSize(band, 14)} />
    </View>
  );
}

/** one day: its name over a tile in its band's colour; the lit day is ringed in ink */
function DayTile({ tile, palette, onPick, testID }: { tile: ForecastTile; palette: Palette; onPick: (d: Horizon) => void; testID: string }) {
  const band = tile.standing === null || tile.standing === "no-record" ? null : tile.standing;
  const pale = tile.state === "unsure";
  const empty = band === null;
  const fill = empty ? "transparent" : pale ? laid(palette.band[band], palette.card, FORECAST_PALE_ALPHA) : palette.band[band];
  const edge = empty ? palette.line2 : palette.band[band];
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={tile.label} aria-pressed={tile.on}
               onPress={() => onPick(tile.day)} {...hitProps({ w: MIN_HIT, h: MIN_HIT })}
               style={{ flex: 1, minWidth: MIN_HIT, alignItems: "stretch", gap: 2, padding: 2, borderWidth: 2,
                        borderColor: tile.on ? palette.ink : "transparent", borderRadius: palette.r.box }}>
      <Text numberOfLines={1} style={{ ...TYPE.caption, fontSize: 11, lineHeight: 14, textAlign: "center",
                                       fontWeight: tile.on ? "700" : "400", color: tile.on ? palette.ink : palette.sub }}>{tile.chip}</Text>
      <View style={{ minHeight: TILE_H, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: edge,
                     borderStyle: pale || empty ? "dashed" : "solid", backgroundColor: fill }}>
        {band === null
          ? <Text style={{ ...TYPE.caption, color: palette.sub }}>–</Text>
          : <Icon name={BAND_ICON[band]} colour={pale ? palette.ink : palette.onBand[band]} size={arrowSize(band, ARROW)} />}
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
      {vm.paleKey !== null && (
        <View testID="forecast-pale-key" style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <BandSwatch palette={palette} band="normal" pale />
          <Text style={{ ...TYPE.caption, color: palette.ink }}>{vm.paleKey}</Text>
        </View>
      )}
    </View>
  );
}

/** The forecast row for Flow or Level: every state a shown one (loading, failed, in no group, offline, no reading now, no forecast). */
export function ForecastRow({ state, palette, onPick, testID = "forecast-row" }: {
  state: ForecastRowState; palette: Palette; onPick: (d: Horizon) => void; testID?: string;
}) {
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
            style={{ ...TYPE.bodyStrong, fontSize: 13.5, lineHeight: 19, color: palette.ink }}>{vm.sentence}</Text>
      {!vm.offline && now && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} role="group" accessibilityLabel={vm.sentence}
                    contentContainerStyle={{ flexGrow: 1, alignItems: "flex-start", gap: 2 }}>
          {tiles.map((t) => (
            <View key={t.day} style={{ flex: vm.note === null ? 1 : 0, minWidth: MIN_HIT }}>
              <DayTile tile={t} palette={palette} onPick={onPick} testID={`${testID}-day-${t.day as DayHorizon}`} />
            </View>
          ))}
          {vm.note !== null && (
            <View style={{ flex: 1, minHeight: MIN_HIT, justifyContent: "flex-end" }}>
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
