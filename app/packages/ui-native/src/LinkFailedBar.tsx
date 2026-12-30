/**
 * (T1925, owner 2026-12-25) A TAPPED LINK THAT DID NOT OPEN, said over the map: "The app could not open this link", with "Try again" where
 * asking again can help, and a close; (T2126) for a water that is gone, "The app does not have this water". The slow / offline bar's look (`NetBanner`). When it asks: `@app/ui` `useLinkRetry`.
 */
import { View } from "react-native";
import { LINK_OPEN_WORDS, NET_WORDS, WATER_GONE_WORDS } from "@app/core";
import { useLinkRetry, type LinkFail } from "@app/ui";
import { Button } from "./Button";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { Icon } from "./icons";
import { MIN_HIT, hitProps } from "./regs/hit";
import { SPACE, type Palette } from "./theme";
import { TYPE } from "./type";

export function LinkFailedBar({ palette, fail }: { palette: Palette; fail: LinkFail | null }) {
  const { press, busy } = useLinkRetry(fail);
  if (!fail) return null;
  return (
    <View testID="link-failed" accessibilityLiveRegion="polite"
          style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, paddingLeft: SPACE.s3, backgroundColor: palette.tint,
                   borderLeftWidth: 3, borderLeftColor: palette.attention, borderBottomWidth: 1, borderBottomColor: palette.line }}>
      <Text accessibilityRole="alert" style={{ ...TYPE.small, color: palette.ink, flex: 1 }}>{fail.gone ? WATER_GONE_WORDS.title : LINK_OPEN_WORDS.failed}</Text>
      {press && <Button palette={palette} kind="link" size="meta" label={NET_WORDS.part.retry} onPress={press} busy={busy} testID="link-failed-retry" />}
      <Pressable {...hitProps({ w: MIN_HIT, h: MIN_HIT })} testID="link-failed-close" onPress={fail.drop} accessibilityRole="button"
                 accessibilityLabel={NET_WORDS.banner.close}
                 style={{ width: MIN_HIT, minHeight: MIN_HIT, alignItems: "center", justifyContent: "center" }}>
        <Icon name="close" colour={palette.ink} size={20} />
      </Pressable>
    </View>
  );
}
