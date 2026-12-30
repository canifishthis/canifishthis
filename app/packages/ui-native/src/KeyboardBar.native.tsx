/**
 * (T723) The phone's: see `KeyboardBar.d.ts`. iOS only, said here and not left to `InputAccessoryView` (as `DoneBar`):
 * Android lifts the page's own row with the keyboard (T819) and gets nothing from this.
 *
 * (T1426 items 1-2) THE BAR'S PLACE IN THE PAGE TAKES NO TOUCH. React Native lays an `InputAccessoryView` out `position:
 * absolute` at the top-left of its parent, as wide as the screen and as high as the bar, and on the iPhone that empty box
 * took the taps meant for what it lay over: step 3's Today / Yesterday / 2 days ago (the first line of the visit step) never
 * answered, "Pick a day…" on the line below did (TestFlight 0.11.0; test bed `t1426` item 2: the tap's target was the bar's
 * box, not the chip). The bar itself is drawn in the keyboard's own view (the field's `inputAccessoryView`), so a holder of
 * no size that takes no touch changes nothing about it.
 */
import type { ReactNode } from "react";
import { InputAccessoryView, Platform, View } from "react-native";
import { barName } from "./useBarId";
import { GUTTER, SPACE, type Palette } from "./theme";

/** where the bar sits in the page: nowhere a finger can reach */
const HOLDER = { position: "absolute", width: 0, height: 0, overflow: "hidden" } as const;

export function KeyboardBar({ id, palette, children }: { id: string; palette: Palette; children: ReactNode }): ReactNode {
  if (Platform.OS !== "ios") return null;
  return (
    <View pointerEvents="none" style={HOLDER}>
      <InputAccessoryView nativeID={id}>
        <View testID={barName(id)} style={{ flexDirection: "row", gap: SPACE.s2, paddingHorizontal: GUTTER, paddingVertical: SPACE.s2,
                                   backgroundColor: palette.card, borderTopWidth: 1, borderTopColor: palette.line }}>
          {children}
        </View>
      </InputAccessoryView>
    </View>
  );
}
