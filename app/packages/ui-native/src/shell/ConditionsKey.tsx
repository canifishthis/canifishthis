/**
 * (T1399, T1372 items 1, 2, 7, 9; UI-SPEC 6.7) THE CONDITIONS MAP'S KEY, in the one key card (`MapKeyCard`) and its chip
 * (`MapKeyChip`), the same pattern as the Rules tab. It left the foot: the forecast row's key lines, the floating `ChangeKey` and the ring
 * note are `LegendRow` groups here, for the quantity shown. Every row is `[swatch cell][words, wrapped]` at `LEGEND_TEXT`: a word is never
 * cut at any text size, and an instruction ("Tap a day") is its own sentence with its symbol as the row's swatch. The words are core's
 * (`BAND_SHORT_ORDER`, `TEMP_LEGEND`, `CHANGE_LEGEND`, `MOVE_KEY_WORDS`, `BASIN_DAYS_WORDS.tapDay`, `LEVEL_RING_KEY`); the colours the
 * palette's and the map's own ramps (`palette.band`, `palette.temp`, `changeRampStops`). The day tiles stay in the foot: they are a control.
 */
import { BASIN_DAYS_WORDS, BAND_SHORT_ORDER, bandShort, CHANGE_LEGEND, MOVE_KEY_WORDS, TEMP_LEGEND } from "@app/core";
import { View } from "react-native";
import { LegendRow, MarkSwatch, Swatch } from "../Legend";
import { Text } from "../Text";
import { changeRampStops, FORECAST_PALE_ALPHA, laid, rampColour, SPACE, type Palette, type StandingBand } from "../theme";
import { LEGEND_TEXT, typeAt } from "../type";
import type { GaugeNote } from "./ForecastRow";

/** the Conditions key card's rows are for this quantity and horizon */
export interface ConditionsKeyFor {
  /** "temperature": its three bands; else the five standing bands */
  temperature: boolean;
  /** the day tiles are drawn: "Tap a day" and the flow-change line say how to read them (Flow only draws the change line) */
  tiles: boolean;
  /** Flow shows each day's move from the day before */
  moves: boolean;
  /** Change (the delta colouring of the streams) is the horizon shown: its three colours */
  change: boolean;
  /** some day is pale: its line (core's words, null when none) */
  paleKey: string | null;
  /** the gauge dots are drawn and report level: the ring's line */
  ring: GaugeNote | null;
}

/** the lead colours the chip shows: the lowest, the middle and the highest band (or Change's three, or Temperature's) */
export function conditionsKeySamples(palette: Palette, theme: string, f: Pick<ConditionsKeyFor, "temperature" | "change">): readonly string[] {
  if (f.temperature) return TEMP_LEGEND.map((b) => palette.temp[b.band]);
  if (f.change) { const s = changeRampStops(theme); return [rampColour(s, 1), rampColour(s, 0.5), rampColour(s, 0)]; }
  return [palette.band["much-above"], palette.band.normal, palette.band["much-below"]];
}

const BANDS_HIGH_TO_LOW: readonly StandingBand[] = [...BAND_SHORT_ORDER].reverse();

export function ConditionsKeyGroups({ palette, theme, f }: { palette: Palette; theme: string; f: ConditionsKeyFor }) {
  const stops = changeRampStops(theme);
  const sentence = { ...typeAt("small", LEGEND_TEXT), color: palette.ink } as const;
  return (
    <View testID="conditions-key" style={{ rowGap: SPACE.s2 }}>
      {f.change ? (
        <View testID="change-key" accessibilityRole="image" accessibilityLabel={CHANGE_LEGEND.describe} style={{ rowGap: SPACE.s1 }}>
          {([[CHANGE_LEGEND.high, 1], [CHANGE_LEGEND.mid, 0.5], [CHANGE_LEGEND.low, 0]] as const).map(([w, at]) => (
            <LegendRow key={w} palette={palette} swatch={<Swatch kind="area" colour={rampColour(stops, at)} />}>{w}</LegendRow>
          ))}
        </View>
      ) : (
        <View testID="conditions-key-bands" style={{ rowGap: SPACE.s1 }}>
          {f.temperature
            ? TEMP_LEGEND.map((b) => <LegendRow key={b.band} palette={palette} swatch={<Swatch kind="area" colour={palette.temp[b.band]} />}>{b.label}</LegendRow>)
            : BANDS_HIGH_TO_LOW.map((b) => (
                <LegendRow key={b} palette={palette} swatch={<Swatch kind="area" colour={palette.band[b]} />}>{bandShort(b) ?? b}</LegendRow>
              ))}
          {f.paleKey !== null && (
            <LegendRow testID="conditions-key-pale" palette={palette}
                       swatch={<View style={{ width: 16, height: 16, borderWidth: 1.5, borderStyle: "dashed", borderColor: palette.band.normal,
                                              backgroundColor: laid(palette.band.normal, palette.card, FORECAST_PALE_ALPHA) }} />}>
              {f.paleKey}
            </LegendRow>
          )}
        </View>
      )}
      {f.moves && !f.change && (
        <View testID="conditions-key-moves" style={{ rowGap: SPACE.s1 }}>
          <Text style={{ ...sentence, color: palette.sub }}>{MOVE_KEY_WORDS.lead}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: SPACE.s3, rowGap: SPACE.s1 }}>
            {MOVE_KEY_WORDS.moves.map((m) => <Text key={m.move} style={{ ...sentence, flexShrink: 0 }}>{m.word}</Text>)}
          </View>
        </View>
      )}
      {f.tiles && (
        <LegendRow testID="conditions-key-tap" palette={palette} swatch={<MarkSwatch shape="square" colour={palette.ink} />}>
          {BASIN_DAYS_WORDS.tapDay}
        </LegendRow>
      )}
      {f.ring !== null && (
        <LegendRow testID="conditions-key-ring" palette={palette} swatch={<MarkSwatch shape="ring" colour={f.ring.ring} />}>
          {f.ring.label}
        </LegendRow>
      )}
    </View>
  );
}
