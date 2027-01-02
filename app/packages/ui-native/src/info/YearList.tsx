/** (T2197) THE YEAR CHARTS OF THE FACTS PAGE: a row a fish or an insect with its months in words and as a band, today through all of them; and bars over the months. */
import type { ReactNode } from "react";
import { View } from "react-native";
import { isPrerendering } from "@app/ui";
import { STOCK_MONTHS, type StockMonths, type YearRow } from "@app/core";
import { Text } from "../Text";
import { SPACE, type Palette } from "../theme";
import { LABEL_PROPS, TYPE } from "../type";
import { chartBar, chartPale } from "./FactsCard";

const BAND = 12;
/** a part too short to see is drawn this wide, percent */
const LEAST = 0.6;

function Letters({ month, palette }: { month: number; palette: Palette }) {
  return (
    <View aria-hidden style={{ flexDirection: "row", borderTopWidth: 1, borderTopColor: palette.ink }}>
      {STOCK_MONTHS.map((m, i) => (
        <View key={m} style={{ flex: 1, alignItems: "center" }}><Text {...LABEL_PROPS} style={{ ...(i === month ? TYPE.metaBold : TYPE.meta), color: i === month ? palette.ink : palette.sub }}>{m[0]}</Text></View>
      ))}
    </View>
  );
}

export function YearList({ rows, now, month, art, best = null, pale = null, palette, testID }: {
  rows: readonly YearRow[]; /** today in the year, 0 to 1 */ now: number; month: number;
  art?: (code: string | null) => ReactNode; /** what a full band is, and a pale one; null: not said */ best?: string | null; pale?: string | null; palette: Palette; testID?: string;
}) {
  const dayless = isPrerendering();   // (T1152) the website's built page is read for weeks: no day is marked in it
  return (
    <View testID={testID} style={{ gap: SPACE.s3 }}>
      <View>
        {rows.map((r) => (
          <View key={r.key} accessible accessibilityLabel={r.said} style={{ borderTopWidth: 1, borderTopColor: palette.line, paddingTop: SPACE.s2, paddingBottom: SPACE.s3, gap: SPACE.s1 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s2, minHeight: 28 }}>
              {art?.(r.code)}
              <Text style={{ ...TYPE.bodyStrong, color: palette.ink, flexGrow: 1 }}>{r.name}</Text>
              {r.tag && <View style={{ backgroundColor: palette.ink, paddingHorizontal: SPACE.s2 }}><Text style={{ ...TYPE.metaBold, color: palette.card }}>{r.tag}</Text></View>}
              <Text style={{ ...TYPE.bodyStrong, color: palette.ink, marginLeft: "auto" }}>{r.when}</Text>
            </View>
            {r.sub && <Text style={{ ...TYPE.meta, color: palette.sub }}>{r.sub}</Text>}
            <View style={{ height: BAND, backgroundColor: palette.wash }}>
              <View style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, flexDirection: "row" }}>
                {STOCK_MONTHS.map((m, i) => <View key={m} style={{ flex: 1, borderLeftWidth: i ? 1 : 0, borderLeftColor: palette.card }} />)}
              </View>
              {r.spans.map((s, i) => (
                <View key={i} style={{ position: "absolute", top: 0, height: BAND, left: `${s.from * 100}%`, width: `${Math.max(LEAST, (s.to - s.from) * 100)}%`, backgroundColor: s.soft ? chartPale(palette) : chartBar(palette) }} />
              ))}
              {!dayless && <View style={{ position: "absolute", top: -3, bottom: -3, left: `${now * 100}%`, width: 2, backgroundColor: palette.ink }} />}
            </View>
          </View>
        ))}
        <Letters month={dayless ? -1 : month} palette={palette} />
      </View>
      {pale && (
        <View style={{ flexDirection: "row", gap: SPACE.s4 }}>
          {([[chartBar(palette), best], [chartPale(palette), pale]] as const).map(([colour, word]) => word && (
            <View key={word} style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
              <View style={{ width: 20, height: BAND, backgroundColor: colour }} />
              <Text style={{ ...TYPE.meta, color: palette.sub }}>{word}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/** in how many years each month had fish, as bars with their numbers */
export function MonthBars({ of, month, height, palette }: { of: StockMonths; month: number; height: number; palette: Palette }) {
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
        {of.months.map((m, i) => (
          <View key={i} accessible accessibilityLabel={m.said} style={{ flex: 1, alignItems: "center" }}>
            {m.n > 0 && <Text {...LABEL_PROPS} style={{ ...TYPE.metaSemi, color: palette.ink }}>{m.n}</Text>}
            <View style={{ width: "62%", height: (height * m.n) / of.of, backgroundColor: chartBar(palette) }} />
          </View>
        ))}
      </View>
      <Letters month={month} palette={palette} />
    </View>
  );
}
