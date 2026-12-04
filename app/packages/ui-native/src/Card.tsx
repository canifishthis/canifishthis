/**
 * (T1399, UI-SPEC 2, 6.4) THE CARD: `card` ground, a 1 px `line` frame, padding 12. Not tappable: no `ink`, no accent.
 */
import type { ReactNode } from "react";
import { View } from "react-native";
import type { Palette } from "./theme";

export function Card({ palette, children, testID }: { palette: Palette; children: ReactNode; testID?: string }) {
  return <View testID={testID} style={{ backgroundColor: palette.card, borderWidth: 1, borderColor: palette.line, borderRadius: palette.r.box, padding: 12 }}>{children}</View>;
}
