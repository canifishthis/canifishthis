/** (T200, T2197) A LAKE'S STOCKING, behind its card on the Facts page: the last one, the usual months, the fish of each year and every stocking on record. */
import { useState } from "react";
import { View } from "react-native";
import { FACTS_CARD_WORDS as C, FACTS_YEAR_WORDS as Y, STOCKING_WORDS as W, stockMonths, type FishSize, type StockRow, type StockYears } from "@app/core";
import { SoftSwitch } from "../Soft";
import { Text } from "../Text";
import { useCappedScale } from "../textScale";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { Answer, chartBar, FactsCard, ShowAll } from "./FactsCard";
import { StockAlertSwitch, type StockAlertLake } from "./StockAlert";
import { MonthBars } from "./YearList";

/** the lines the list shows first */
const FIRST = 5;

export function StockingBody({ stock, rows, today, note, source, alert, palette }: {
  stock: StockYears; rows: readonly StockRow[]; today: Date; note: string | null; source: string; /** the lake to tell of; null: it has no name to tell */ alert: StockAlertLake | null; palette: Palette;
}) {
  const [size, setSize] = useState<FishSize | null>(null), [all, setAll] = useState(false), scale = useCappedScale(), months = stockMonths(rows, today, size);
  // (T2212) all sizes first: a lake stocked last June said "2026: None" of the biggest
  const named = (z: FishSize | null) => (z === null ? Y.allSizes : W.sizeShort[z]);
  const shown = all ? stock.all : stock.all.slice(0, FIRST), words = { ...TYPE.body, color: palette.ink } as const;
  return (
    <View testID="info-stocked" style={{ gap: SPACE.s4 }}>
      <FactsCard palette={palette}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SPACE.s4 }}>
          <Answer label={C.stocked} big={stock.ago} sub={stock.last[0]?.date ?? null} palette={palette} testID="info-stocked-last" />
          {stock.last.map((l) => <Answer key={l.key} label={l.name} big={l.n} sub={`${l.size}, ${l.each}`} palette={palette} />)}
        </View>
        {note && <Text testID="info-stocked-note" style={words}>{note}</Text>}
        {alert && <StockAlertSwitch lake={alert} palette={palette} />}
      </FactsCard>
      <FactsCard title={Y.usual} palette={palette}>
        {stock.sizes.length > 1 && (
          <View style={{ alignSelf: "flex-start" }}>
            <SoftSwitch fill palette={palette} label={Y.sizes} testID="stocked-size" options={[null, ...stock.sizes].map((z) => ({ key: z ?? "all", label: named(z), on: z === size, onPress: () => setSize(z) }))} />
          </View>
        )}
        {months.usual && <Text testID="stocked-usual" style={words}>{`${Y.mostYears} `}<Text style={TYPE.bodyStrong}>{months.usual}</Text></Text>}
        <MonthBars of={months} month={today.getMonth()} height={72} palette={palette} />
        <Text style={{ ...TYPE.meta, color: palette.sub }}>{Y.since(months.since)}</Text>
      </FactsCard>
      <FactsCard title={Y.eachYear} aside={named(size ?? (stock.sizes.length > 1 ? null : stock.sizes[0]!))} palette={palette}>
        <View>
          {months.years.map((y) => (
            <View key={y.year} testID="stocked-year" accessible accessibilityLabel={y.said} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, minHeight: 30, borderTopWidth: 1, borderTopColor: palette.line }}>
              <Text style={{ ...words, width: 42 * scale }}>{y.year}</Text>
              <View style={{ flex: 1 }}><View style={{ width: `${100 * y.share}%`, height: 12, backgroundColor: chartBar(palette) }} /></View>
              <Text style={{ ...TYPE.bodyStrong, color: y.any ? palette.ink : palette.sub, minWidth: 68 * scale, textAlign: "right" }}>{y.fish}</Text>
            </View>
          ))}
        </View>
      </FactsCard>
      <FactsCard title={Y.every} palette={palette}>
        <View>
          {shown.map((l) => (
            <View key={l.key} testID="info-stocked-line" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: SPACE.s3, paddingVertical: SPACE.s2, borderTopWidth: 1, borderTopColor: palette.line }}>
              <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 160 }}>
                <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{l.name}</Text>
                <Text style={{ ...TYPE.meta, color: palette.sub }}>{l.date}</Text>
                <Text style={{ ...TYPE.meta, color: palette.sub }}>{`${l.size}, ${l.each}`}</Text>
              </View>
              <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{l.n}</Text>
            </View>
          ))}
          {shown.length < stock.all.length && <ShowAll words={C.all(stock.all.length)} onPress={() => setAll(true)} palette={palette} testID="info-stocked-more" />}
        </View>
        <Text testID="info-stocked-source" style={{ ...TYPE.small, color: palette.sub }}>{source}</Text>
      </FactsCard>
    </View>
  );
}
