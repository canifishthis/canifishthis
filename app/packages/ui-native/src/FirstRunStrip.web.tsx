/** (T1152) the web twin: see `FirstRunStrip.d.ts` */
import { View } from "react-native";
import { LEGAL_WORDS } from "@app/core";
import { Button } from "./Button";
import { Text } from "./Text";
import { TYPE } from "./type";
import { SPACE, type Palette } from "./theme";

export const STRIP_ON_WATER: boolean = true;

/** Below the page, never over it: its last line stays readable. Two lines and a button; large text puts the button under them. */
export function FirstRunStrip({ palette, onAccept, onMore }: { palette: Palette; onAccept: () => void; onMore: () => void }) {
  const w = LEGAL_WORDS.firstRun;
  return (
    <View testID="first-run-strip" role="region" aria-label={w.title}
          style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", columnGap: SPACE.s4, rowGap: SPACE.s1,
                   paddingHorizontal: SPACE.s4, paddingTop: SPACE.s2, paddingBottom: SPACE.s3, backgroundColor: palette.card,
                   borderTopWidth: 2, borderTopColor: palette.ink }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 130, maxWidth: 420 }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{w.points[0]!.title}</Text>
        <Button palette={palette} kind="link" label={w.more} onPress={onMore} testID="first-run-more" style={{ alignSelf: "flex-start" }} />
      </View>
      <View><Button palette={palette} label={w.accept} onPress={onAccept} testID="first-run-accept" /></View>
    </View>
  );
}
