/**
 * (T254) THE LINE IS POOR, SAID ONCE: a slim bar over the app while the device is offline ("Offline — showing what's
 * saved on this device") or while low-bandwidth mode is on because the app found the line slow ("Slow connection —
 * showing what I have"). The reader's own "On" in More → Settings is not announced (they chose it). Pressing it opens
 * More, where the Data setting is. The words are core's (`netBanner`); the app's tokens only.
 */
import { Platform, View } from "react-native";
import { Chevron } from "./Chevron";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { NET_WORDS, netBanner } from "@app/core";
import { useLiveLoading, useNet, useNetBannerClosed } from "@app/ui";
import { Icon } from "./icons";
import { hitProps } from "./regs/hit";

/** (T298, owner 2026-10-30) a phone has no low-bandwidth setting: the slow line is said only while live data loads */
const PHONE = Platform.OS !== "web";
import { SPACE, type Palette } from "./theme";
import { TYPE } from "./type";

export function NetBanner({ palette, onPress, card = false }: {
  palette: Palette; onPress?: () => void;
  /** (T1655) a desktop map's notice: a card of its own (the rail's frame and lift, 44 px tall), not a strip across the map */
  card?: boolean;
}) {
  const { mode } = useNet();
  const loading = useLiveLoading();
  const text = netBanner(mode, PHONE ? { live: loading } : {});
  const kind = mode.offline ? "offline" as const : "slow" as const;
  // the line's own state, asked of the same rule as if something were loading
  const [closed, close] = useNetBannerClosed(text === null ? null : kind, netBanner(mode, PHONE ? { live: true } : {}) === null ? null : kind);
  if (!text || closed) return null;
  // a phone's More has no Data setting to open: the bar is words only
  const press = PHONE ? undefined : onPress;
  return (
    <View style={{ flexDirection: "row", alignItems: "stretch", backgroundColor: palette.tint, borderLeftWidth: 3,
                   borderLeftColor: palette.attention, borderBottomWidth: 1, borderBottomColor: palette.line,
                   ...(card ? { backgroundColor: palette.card, borderWidth: 1, borderLeftWidth: 3, borderColor: palette.line2,
                                borderLeftColor: palette.attention, borderRadius: palette.r.box, ...palette.lift } : null) }}>
    <Pressable testID="net-status" onPress={press} accessibilityRole="button" accessibilityLabel={text}
               accessibilityHint={NET_WORDS.banner.a11ySettings} accessibilityLiveRegion="polite"
               style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, minHeight: 30, paddingVertical: 5,
                     paddingHorizontal: SPACE.s3 }}>
        <Text numberOfLines={2} style={{ ...TYPE.small, color: palette.ink, flex: 1 }}>{text}</Text>
        {press && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s1 }}>
            <Text style={{ ...TYPE.metaBold, color: palette.accent }}>{NET_WORDS.banner.settingsLink}</Text>
            <Chevron kind="next" colour={palette.accent} size={16} />
          </View>
        )}
      </View>
    </Pressable>
    {/* (T1470) offline the bar can be closed, and stays closed until the device is online again; (T1655, owner 2026-12-19 "the slow connection banner needs a way to dismiss too") a slow line's too, until the line is good again */}
    <Pressable {...hitProps({ w: 44, h: 44 })} testID="net-status-close" onPress={close} accessibilityRole="button"
               accessibilityLabel={NET_WORDS.banner.close}
               style={{ width: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
      <Icon name="close" colour={palette.ink} size={20} />
    </Pressable>
    </View>
  );
}
