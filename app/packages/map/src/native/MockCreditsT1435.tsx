// T1435 MOCK ONLY (never merged): the printed credit line options beside the Mapbox logo, drawn over the real phone map.
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import type { FootRow } from "../chrome";
import type { MapChrome } from "../map-props";

export type Opt = "today" | "A" | "B" | "C";
export const OPTS: Opt[] = ["today", "A", "B", "C"];
const SEMI = "Archivo_600SemiBold";

export function mockRow(row: FootRow, opt: Opt): FootRow {
  // A and B remove the SDK's (i): the scale follows the logo (B: scale on its own line over the logo row)
  if (opt === "A") return { ...row, scaleLeft: row.scaleLeft - 44 + 8 };
  if (opt === "B") return row;
  return row;
}

export function MockCredits({ opt, row, chrome, satellite, onCycle }: { opt: Opt; row: FootRow; chrome: MapChrome; satellite: boolean; onCycle: () => void }) {
  const { width } = useWindowDimensions();
  const text = `© Mapbox  © OpenStreetMap${satellite ? "  © Maxar" : ""}  ·  Province of BC`;
  const cycle = <Pressable testID="mock-cycle" accessible accessibilityRole="button" accessibilityLabel="mock cycle" onPress={onCycle} style={{ position: "absolute", top: "42%", left: 60, width: 48, height: 48 }} />;
  if (opt === "today") return cycle;
  const base = { fontFamily: SEMI, fontSize: 12, lineHeight: 15, color: chrome.ink };
  if (opt === "B") {
    // bare text on the logo's baseline, right of the logo, with a paper halo; the scale stands over the logo
    const left = 16 + 85 + 8;
    return (<>{cycle}
      <View pointerEvents="none" style={{ position: "absolute", left, bottom: row.logo.bottom - 1, width: width - left - 12 }}>
        <Text style={{ ...base, textShadowColor: chrome.card, textShadowRadius: 3, textShadowOffset: { width: 0, height: 0 } }}>{text}</Text>
      </View></>);
  }
  // A and C: the line in the scale's own card, over the row, from the grid's left edge
  return (<>{cycle}
    <View pointerEvents="none" style={{ position: "absolute", left: 16, bottom: row.foot + 44, maxWidth: width - 32,
                                       paddingHorizontal: 6, paddingVertical: 4, backgroundColor: chrome.card, borderWidth: 1, borderColor: chrome.sub }}>
      <Text style={base}>{text}</Text>
    </View></>);
}
