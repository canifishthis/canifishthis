/**
 * (T1401, T1372 items 1, 2, 7, 9; UI-SPEC 6.7) THE CONDITIONS MAP'S KEY, in the one key card (`MapKeyCard`) and its chip
 * (`MapKeyChip`), the same pattern as the Rules tab. It left the foot: the forecast row's key lines, the floating `ChangeKey` and the ring
 * note are `LegendRow` groups here, for the quantity shown. Every row is `[swatch cell][words, wrapped]` at `LEGEND_TEXT`: a word is never
 * cut at any text size. The words are core's (`BAND_SHORT_ORDER`, `TEMP_LEGEND`, `CHANGE_LEGEND`, `MOVE_KEY_WORDS`, `LEVEL_RING_KEY`);
 * the colours the palette's and the map's own ramps (`palette.band`, `palette.temp`, `changeRampStops`). The day tiles stay in the foot: they
 * are a control, and the lines about them ("Tap a day", the pale days) stay under them, once (T1401: the card no longer repeats them).
 */
import { BAND_SHORT_ORDER, bandShort, CHANGE_LEGEND, MOVE_KEY_WORDS, NO_ESTIMATE_KEY, NO_TEMPERATURE_KEY, TEMP_LEGEND } from "@app/core";
import { useUnits } from "@app/ui";
import { View } from "react-native";
import { Outlined } from "../Chrome";
import { LegendRow, MarkSwatch, Swatch } from "../Legend";
import { Text } from "../Text";
import { changeRampStops, rampColour, satelliteKeyEdge, SPACE, ungaugedColour, type Palette, type StandingBand } from "../theme";
import { LEGEND_TEXT, typeAt } from "../type";
import type { GaugeNote } from "./ForecastRow";

/** the Conditions key card's rows are for this quantity and horizon */
export interface ConditionsKeyFor {
  /** "temperature": its six steps; else the five standing bands */
  temperature: boolean;
  /** Flow shows each day's move from the day before */
  moves: boolean;
  /** Change (the delta colouring of the streams) is the horizon shown: its three colours */
  change: boolean;
  /** the gauge dots are drawn and report level: the ring's line */
  ring: GaugeNote | null;
  /** (T2151) the map is over satellite: a pale temperature swatch gets the satellite key's outline (T940, `satelliteKeyEdge`) */
  sat?: boolean;
}

const BANDS_HIGH_TO_LOW: readonly StandingBand[] = [...BAND_SHORT_ORDER].reverse();

export function ConditionsKeyGroups({ palette, theme, f }: { palette: Palette; theme: string; f: ConditionsKeyFor }) {
  const units = useUnits();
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
            ? TEMP_LEGEND[units].map((b) => <LegendRow key={b.band} palette={palette} swatch={
                <Outlined outline={f.sat ? satelliteKeyEdge(palette, palette.temp[b.band]) : undefined}><Swatch kind="area" colour={palette.temp[b.band]} /></Outlined>}>{b.label}</LegendRow>)
            : BANDS_HIGH_TO_LOW.map((b) => (
                <LegendRow key={b} palette={palette} swatch={<Swatch kind="area" colour={palette.band[b]} />}>{bandShort(b) ?? b}</LegendRow>
              ))}
        </View>
      )}
      {/* (T2001, owner 2026-10-21: "an uncovered feature draws neutral and the legend says so") under every quantity */}
      <LegendRow testID="conditions-key-none" palette={palette} swatch={<Swatch kind="area" colour={ungaugedColour(theme)} />}>{f.temperature ? NO_TEMPERATURE_KEY : NO_ESTIMATE_KEY}</LegendRow>
      {f.moves && !f.change && (
        <View testID="conditions-key-moves" style={{ rowGap: SPACE.s1 }}>
          <Text style={{ ...sentence, color: palette.sub }}>{MOVE_KEY_WORDS.lead}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: SPACE.s3, rowGap: SPACE.s1 }}>
            {MOVE_KEY_WORDS.moves.map((m) => <Text key={m.move} style={{ ...sentence, flexShrink: 0 }}>{m.word}</Text>)}
          </View>
        </View>
      )}
      {f.ring !== null && (
        <LegendRow testID="conditions-key-ring" palette={palette} swatch={<MarkSwatch shape="ring" colour={f.ring.ring} />}>
          {f.ring.label}
        </LegendRow>
      )}
    </View>
  );
}
