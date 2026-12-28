/**
 * (T1980, Dawson 2026-12-25 on q-words-118: "Yes, and say how old they are") THE WEBSITE SHOWS THE RULES IT KEPT: the slow / offline bar's look
 * (`NetBanner`), with how old they are; once newer ones are here, one press opens them (core `keptRulesLine`). It cannot be closed: a person who
 * reads old rules must know it.
 */
import { View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { hitProps, MIN_HIT } from "./regs/hit";
import { SPACE, type Palette } from "./theme";
import { TYPE } from "./type";

export function KeptRulesBar({ palette, notice, onLoad }: { palette: Palette; notice: { line: string; load: string | null } | null; onLoad: () => void }) {
  if (!notice) return null;
  const bar = (
    <View testID="kept-rules" accessibilityLiveRegion="polite"
          style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, minHeight: notice.load ? MIN_HIT : 32, paddingVertical: SPACE.s1, paddingHorizontal: SPACE.s3,
                   backgroundColor: palette.tint, borderLeftWidth: 3, borderLeftColor: palette.attention, borderBottomWidth: 1, borderBottomColor: palette.line }}>
      <Text style={{ ...TYPE.small, color: palette.ink, flex: 1 }}>{notice.line}</Text>
      {notice.load && <Text style={{ ...TYPE.metaBold, color: palette.accent }}>{notice.load}</Text>}
    </View>
  );
  return notice.load ? <Pressable {...hitProps({ w: MIN_HIT, h: MIN_HIT })} onPress={onLoad} accessibilityRole="button" accessibilityLabel={`${notice.line} ${notice.load}`}>{bar}</Pressable> : bar;
}
