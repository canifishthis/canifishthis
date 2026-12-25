/**
 * (T200) THE STOCKED FISH of a lake on its Facts tab: the calendar the owner picked (2026-12-23, "A: Calendar, when and how big"),
 * a square per month and year. The square is the badge the lake wears on the Facts map. Every word and date is core's (`stockingOf`).
 */
import { useState } from "react";
import { View } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { FISH_AT, FISH_PATH, FISH_SIZES, STOCK_MONTHS, STOCK_RECENCY, STOCKING_WORDS as W, type FishSize, type Stocking, type StockLine,
         type StockRecency } from "@app/core";
import { StockAlertSwitch, type StockAlertLake } from "./StockAlert";
import { Text } from "../Text";
import { Button } from "../Button";
import { Divider } from "../Divider";
import { InfoSection } from "../InfoPanels";
import { LegendRow } from "../Legend";
import { inkOn, SPACE, type Palette } from "../theme";
import { TYPE } from "../type";

const BANDS = STOCK_RECENCY.map((b) => b.band);
const GAP = 3;
/** the year column: "2026" at the largest size the calendar's words grow to */
const YEAR_W = 40;

/** THE BADGE: a square in the map's colour, with a fish as big as the biggest fish stocked. No band: a key's plain square; no size: colour alone. */
export function StockBadge({ band, size, w, palette, likely = false }: {
  band: StockRecency | null; size: FishSize | null; w: number | "100%"; palette: Palette; /** the map's "?" of a lake not confirmed */ likely?: boolean;
}) {
  const fill = band ? palette.stock[BANDS.indexOf(band)]! : palette.card;
  return (
    <View style={{ width: w, aspectRatio: 1, backgroundColor: fill, borderWidth: 1, borderColor: palette.ink }}>
      {size && (
        <Svg width="100%" height="100%" viewBox="0 0 24 24">
          {FISH_AT[size].map(([x, y, s]) => <G key={x} transform={`translate(${x} ${y}) scale(${s})`}><Path d={FISH_PATH} fill={inkOn(fill, palette)} /></G>)}
        </Svg>
      )}
      {likely && <Text maxFontSizeMultiplier={1} style={{ ...TYPE.bodyStrong, color: palette.ink, textAlign: "center" }}>?</Text>}
    </View>
  );
}

/** The map's badge of several lakes, for its key: the number is an example. */
export function StockGroupBadge({ palette }: { palette: Palette }) {
  return (
    <View style={{ width: 26, flexDirection: "row", alignItems: "center", justifyContent: "center", backgroundColor: palette.card, borderWidth: 1, borderColor: palette.ink }}>
      <Svg width={12} height={6} viewBox="0 0 24 12"><Path d={FISH_PATH} fill={palette.ink} /></Svg>
      <Text maxFontSizeMultiplier={1} style={{ ...TYPE.small, color: palette.ink }}>3</Text>
    </View>
  );
}

function Line({ line, palette }: { line: StockLine; palette: Palette }) {
  return (
    <View testID="info-stocked-line">
      <Divider palette={palette} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: SPACE.s3, paddingVertical: SPACE.s1 }}>
        <View style={{ flexShrink: 1 }}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{line.name}</Text>
          <Text style={{ ...TYPE.small, color: palette.sub }}>{`${line.date}, ${line.size}`}</Text>
        </View>
        <View style={{ flexShrink: 1, alignItems: "flex-end" }}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{line.qty}</Text>
          <Text style={{ ...TYPE.small, color: palette.sub }}>{line.each}</Text>
        </View>
      </View>
    </View>
  );
}

export function StockedFish({ stocking: s, alert, palette }: { stocking: Stocking; /** the lake to tell of; null: it has no name to tell */ alert: StockAlertLake | null; palette: Palette }) {
  const [all, setAll] = useState(false);
  const small = (words: string, testID?: string) => <Text testID={testID} style={{ ...TYPE.small, color: palette.sub }}>{words}</Text>;
  return (
    <InfoSection testID="info-stocked" title={W.title} summary={s.note ?? s.last} palette={palette}>
      {s.note && <Text testID="info-stocked-note" style={{ ...TYPE.body, color: palette.ink }}>{s.note}</Text>}
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s3 }}>
        <StockBadge band={s.badge.band} size={s.badge.size} w={48} palette={palette} />
        <View style={{ flex: 1 }}>
          <Text testID="info-stocked-last" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{s.last}</Text>
          {s.lastLines.map((l) => <Text key={l.key} style={{ ...TYPE.small, color: palette.sub }}>{l.short}</Text>)}
        </View>
      </View>
      {alert && <StockAlertSwitch lake={alert} palette={palette} />}
      <View testID="info-stocked-grid" style={{ gap: GAP }}>
        <View style={{ flexDirection: "row", gap: GAP }} aria-hidden>
          <View style={{ width: YEAR_W }} />
          {STOCK_MONTHS.map((m) => <Text key={m} maxFontSizeMultiplier={1.15} style={{ ...TYPE.small, flex: 1, textAlign: "center", color: palette.sub }}>{m[0]}</Text>)}
        </View>
        {s.years.map((y) => (
          <View key={y.year} style={{ flexDirection: "row", gap: GAP, alignItems: "center" }}>
            <Text maxFontSizeMultiplier={1.15} style={{ ...TYPE.small, width: YEAR_W, color: palette.ink }}>{y.year}</Text>
            {y.marks.map((m, i) => (
              <View key={STOCK_MONTHS[i]} style={{ flex: 1 }} accessible={!!m} accessibilityLabel={m?.said} role={m ? "img" : undefined}>
                {m ? <StockBadge band={m.band} size={m.size} w="100%" palette={palette} />
                   : <View style={{ aspectRatio: 1, borderWidth: 1, borderColor: palette.line }} />}
              </View>
            ))}
          </View>
        ))}
      </View>
      <View testID="info-stocked-key" style={{ rowGap: SPACE.s1 }}>
        {s.bands.map((b) => <LegendRow key={b} palette={palette} swatch={<StockBadge band={b} size={null} w={20} palette={palette} />}>{W.band[b]}</LegendRow>)}
        {FISH_SIZES.map((z) => <LegendRow key={z} palette={palette} swatch={<StockBadge band={null} size={z} w={20} palette={palette} />}>{W.size[z]}</LegendRow>)}
      </View>
      {small(W.biggest)}
      {all ? <View testID="info-stocked-lines">{s.all.map((l) => <Line key={l.key} line={l} palette={palette} />)}</View>
           : <Button palette={palette} kind="ghost" onPress={() => setAll(true)} testID="info-stocked-all" label={W.all} />}
      {small(s.source, "info-stocked-source")}
    </InfoSection>
  );
}
