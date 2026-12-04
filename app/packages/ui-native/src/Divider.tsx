/**
 * (T1401, UI-SPEC 6.6) THE DIVIDER: 1 px `line` (a real 1, not hairlineWidth). `full` bleeds through the page gutter
 * (inside `WaterInset`); `inset` keeps it (list rows).
 */
import { View } from "react-native";
import { GUTTER, type Palette } from "./theme";

export function Divider({ palette, kind = "inset", testID }: { palette: Palette; kind?: "full" | "inset"; testID?: string }) {
  return <View testID={testID} aria-hidden style={{ height: 1, backgroundColor: palette.line, ...(kind === "full" ? { marginHorizontal: -GUTTER } : {}) }} />;
}
