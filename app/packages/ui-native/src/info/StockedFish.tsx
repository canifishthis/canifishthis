/**
 * (T200) THE STOCKED FISH of a lake on its Facts tab: the calendar the owner picked (2026-12-23, "A: Calendar, when and how big"),
 * a square per month and year. The square is the badge the lake wears on the Facts map. Every word and date is core's (`stockingOf`).
 */
import { useState } from "react";
import { View } from "react-native";
import { Pressable } from "../Pressable";
import Svg, { G, Path } from "react-native-svg";
import { FISH_AT, FISH_PATH, FISH_SIZES, STOCK_LINES_FIRST, STOCK_MONTHS, STOCK_RECENCY, STOCKING_WORDS as W, type FishSize, type Stocking, type StockLine,
         type StockRecency } from "@app/core";
import { StockAlertSwitch, type StockAlertLake } from "./StockAlert";
import { Text } from "../Text";
import { Button } from "../Button";
import { Divider } from "../Divider";
import { InfoSection } from "../InfoPanels";
import { inkOn, SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { useScaleUpTo } from "../textScale";
import { hitProps } from "../regs/hit";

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

/** a label's own room, centred under its line between two bands */
const LABEL_W = 80;
/** THE KEY (T200, owner 2026-12-31, "A: Scale from Now to 10 years"): the calendar's colours as one bar of time, and the sizes in a row. `old`: the lake has fish of over ten years ago. */
function Scale({ old, palette }: { old: boolean; palette: Palette }) {
  const bands = BANDS.filter((b) => b !== "old" || old), n = bands.length, small = { ...TYPE.caption, color: palette.ink } as const;
  // the last band is a little longer when the bar ends with it: "3 years" and "10 years" keep apart on the narrowest phone
  const last = old ? 1 : 1.25, wide = n - 1 + last;
  const scale = useScaleUpTo(1.15);                                    // as the calendar's own letters: five labels share the bar
  const at = (i: number) => (i === 0 ? { left: 0 } : i === n ? { right: 0, alignItems: "flex-end" as const }
    : { left: `${(100 * i) / wide}%` as const, marginLeft: -LABEL_W / 2, alignItems: "center" as const });
  return (
    <View testID="info-stocked-key" style={{ rowGap: SPACE.s2 }}>
      <View accessible accessibilityLabel={bands.map((b) => W.band[b]).join(", ")}>
        <View style={{ flexDirection: "row", borderWidth: 1, borderColor: palette.ink }}>
          {bands.map((b, i) => <View key={b} style={{ flex: i === n - 1 ? last : 1, height: 12, backgroundColor: palette.stock[i]!, borderLeftWidth: i ? 1 : 0, borderColor: palette.ink }} />)}
        </View>
        <View style={{ height: TYPE.caption.lineHeight * scale, marginTop: SPACE.s1 }}>
          {W.scale.slice(0, n + 1).map((w, i) => (
            <View key={w} style={{ position: "absolute", width: LABEL_W, ...at(i) }}><Text maxFontSizeMultiplier={1.15} numberOfLines={1} style={small}>{w}</Text></View>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: SPACE.s3, rowGap: SPACE.s1 }}>
        {FISH_SIZES.map((z) => (
          <View key={z} style={{ flexDirection: "row", alignItems: "center", columnGap: SPACE.s2 }}>
            <StockBadge band={null} size={z} w={20} palette={palette} /><Text style={small}>{W.sizeShort[z]}</Text>
          </View>
        ))}
      </View>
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
  /** the list: shut, its first lines, or all of them */
  const [list, setList] = useState<"shut" | "first" | "all">("shut");
  /** (T2123) the square pressed: "2024-3"; its answer is written under the calendar */
  const [asked, setAsked] = useState<string | null>(null);
  const answer = s.years.flatMap((y) => y.marks.map((m, i) => (`${y.year}-${i}` === asked ? m?.said ?? null : null))).find((x) => x !== null) ?? null;
  const reach = (r: number, i: number) => (s.years[r]?.marks[i] ? GAP / 2 : 12);
  const lines = list === "first" ? s.all.slice(0, STOCK_LINES_FIRST) : s.all;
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
        {s.years.map((y, r) => (
          <View key={y.year} style={{ flexDirection: "row", gap: GAP, alignItems: "center" }}>
            <Text maxFontSizeMultiplier={1.15} style={{ ...TYPE.small, width: YEAR_W, color: palette.ink }}>{y.year}</Text>
            {y.marks.map((m, i) => (
              // a square takes the empty squares round it to press, and stops at one that has an answer of its own
              m ? <Pressable key={STOCK_MONTHS[i]} style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={m.said}
                             {...hitProps({ w: 20, h: 20 }, { top: reach(r - 1, i), bottom: reach(r + 1, i), left: reach(r, i - 1), right: reach(r, i + 1) })}
                             onPress={() => setAsked(`${y.year}-${i}`)}>
                    <StockBadge band={m.band} size={m.size} w="100%" palette={palette} />
                  </Pressable>
                : <View key={STOCK_MONTHS[i]} style={{ flex: 1 }}><View style={{ aspectRatio: 1, borderWidth: 1, borderColor: palette.line }} /></View>
            ))}
          </View>
        ))}
      </View>
      {answer && <Text testID="info-stocked-answer" aria-live="polite" style={{ ...TYPE.body, color: palette.ink }}>{answer}</Text>}
      <Scale old={s.bands.includes("old")} palette={palette} />
      {small(W.biggest)}
      <Button palette={palette} kind="ghost" onPress={() => setList(list === "shut" ? "first" : "shut")} testID="info-stocked-all" label={list === "shut" ? W.all : W.hide} />
      {list !== "shut" && <View testID="info-stocked-lines">{lines.map((l) => <Line key={l.key} line={l} palette={palette} />)}</View>}
      {list !== "shut" && lines.length < s.all.length && (
        <Button palette={palette} kind="ghost" onPress={() => setList("all")} testID="info-stocked-more" label={W.showAll(s.all.length)} />
      )}
      {small(s.source, "info-stocked-source")}
    </InfoSection>
  );
}
