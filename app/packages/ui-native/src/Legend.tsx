/**
 * (T1401, UI-SPEC 6.7) THE KEY'S PARTS, drawn once: `LegendRow` is `[swatch cell 24 fixed][words, their own width, wrap at the edge]`, the words at
 * `LEGEND_TEXT` with no `numberOfLines` (a legend sentence is never cut: it wraps). `Swatch` copies the map's line (24 x 4) and
 * area (16 x 16 square); `MarkSwatch` the square, diamond or ring the map's marks are. Colours are tokens passed in; the
 * words are props (rule 25). `Chrome.tsx`'s `LegendCount` still draws today's keys; the screens move here in the sweep.
 */
import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "./Text";
import { LEGEND_TEXT, typeAt } from "./type";
import type { Palette } from "./theme";

/** the swatch cell's width: every row's words start at the same x */
export const SWATCH_CELL = 24;

export type SwatchKind = "line" | "area";
export type MarkShape = "square" | "diamond" | "ring";

export function Swatch({ kind, colour, testID }: { kind: SwatchKind; colour: string; testID?: string }) {
  return <View testID={testID ?? `swatch-${kind}`} style={kind === "line" ? { width: SWATCH_CELL, height: 4, backgroundColor: colour }
                                                        : { width: 16, height: 16, backgroundColor: colour }} />;
}

/** a map mark's swatch: the square, the diamond (a square turned) or the ring (a hollow square), 14 px as the gauge mark */
export function MarkSwatch({ shape, colour, testID }: { shape: MarkShape; colour: string; testID?: string }) {
  return <View testID={testID ?? `swatch-${shape}`}
               style={shape === "ring" ? { width: 14, height: 14, borderWidth: 3, borderColor: colour }
                    : shape === "diamond" ? { width: 12, height: 12, backgroundColor: colour, transform: [{ rotate: "45deg" }] }
                    : { width: 14, height: 14, backgroundColor: colour }} />;
}

/** One key row. `swatch` is a `Swatch`, a `MarkSwatch` or an icon; `children` are the words (a string, or Texts the caller styles). */
export function LegendRow({ palette, swatch, children, testID, cell = SWATCH_CELL }: {
  palette: Palette; swatch: ReactNode; children: ReactNode; testID?: string;
  /** (T1555) a wider swatch cell, for a key whose icons are wider than 24 (the access marks): the caller gives every row of one key the same */
  cell?: number;
}) {
  return (
    <View testID={testID ?? "legend-row-item"} style={{ flexDirection: "row", alignItems: "flex-start", columnGap: 8 }}>
      <View style={{ width: cell, minHeight: 22, flexShrink: 0, alignItems: "center", justifyContent: "center" }}>{swatch}</View>
      {/* (T1533) the words take their own width and wrap only at the card's edge: `flex: 1` (a zero basis) measured them at width 0 inside the
          map key card, which is as wide as its rows, so on the phone (Yoga) each word went on its own line and the card came out
          shorter than its rows (the Facts and Conditions keys; the Rules key's rows are `LegendRows`, never `flex: 1`) */}
      {/* (owner 2026-12-11 "Very low" on two lines) on Android the words draw a few px wider than Yoga measured them (measured on the
          Mapbox phone: "Very low" given 167 px wrapped at text 1 and lost its second word at 1.3; "Ring: gauge reports level" wrapped
          with room left; the card had room, and the simple line breaker did not help). So the words also grow into the row's free
          room (`flexGrow`, basis still their own width): a row wraps only at the card's edge. */}
      <Text style={{ ...typeAt("small", LEGEND_TEXT), color: palette.ink, flexGrow: 1, flexShrink: 1 }}>{children}</Text>
    </View>
  );
}
