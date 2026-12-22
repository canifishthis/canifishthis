/**
 * (T1603, owner 2026-12-22) THE FIRST DOWNLOAD'S PAGE: on a phone with no release, before the first byte. It asks for the download
 * with its size, on Wi-Fi too, and says what the app sends, with the crash-report switch, before any of it is sent. "Wait for
 * Wi-Fi" is drawn on mobile data only. Any press answers. Words are core's (`FIRST_DOWNLOAD_WORDS`); decides nothing.
 */
import { ScrollView, View } from "react-native";
import { CRASH_WORDS, FIRST_DOWNLOAD_WORDS, MENU_WORDS, MOBILE_DATA_WORDS, PRIVACY_URL, WORDS } from "@app/core";
import { useCrashSetting } from "@app/ui";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { Button } from "./Button";
import { Card } from "./Card";
import { SwitchControl } from "./Switch";
import { LoadingState } from "./LoadingState";
import { hitProps } from "./regs/hit";
import { openLink } from "./openLink";
import { TYPE } from "./type";
import { SPACE, type Palette } from "./theme";

/** The coho above the words: smaller than the loading screen's, so the page fits a small phone. */
const FISH_W = 120;

export function FirstDownload({ palette, bytes, metered, onAnswer }: {
  palette: Palette; bytes: number; metered: boolean; onAnswer: (a: "now" | "wifi") => void;
}) {
  const W = FIRST_DOWNLOAD_WORDS;
  const crash = useCrashSetting();
  return (
    <ScrollView testID="first-download" contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: SPACE.s4, gap: SPACE.s4 }}>
      <View importantForAccessibility="no-hide-descendants" aria-hidden style={{ alignItems: "center" }}>
        <LoadingState palette={palette} size={FISH_W} label="" immediate coho />
      </View>
      <View style={{ gap: SPACE.s1 }}>
        <Text accessibilityRole="header" style={{ ...TYPE.screen, color: palette.ink }}>{W.title}</Text>
        <Text testID="first-download-size" style={{ ...TYPE.body, color: palette.sub }}>{W.body(bytes, metered)}</Text>
      </View>
      <View style={{ gap: SPACE.s2 }}>
        <Text accessibilityRole="header" style={{ ...TYPE.sectionHead, color: palette.ink }}>{W.sends}</Text>
        <Card palette={palette} testID="first-download-sends">
          <View style={{ gap: SPACE.s1 }}>
            <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{W.count.title}</Text>
            <Text style={{ ...TYPE.body, color: palette.sub }}>{W.count.body}</Text>
          </View>
          {crash && (
            <View style={{ gap: SPACE.s1, marginTop: SPACE.s3, paddingTop: SPACE.s2, borderTopWidth: 1, borderTopColor: palette.line }}>
              <SwitchControl palette={palette} testID="first-download-crash" label={CRASH_WORDS.label} hint={W.crash} on={crash.on}
                             onPress={() => crash.set(!crash.on)} words={CRASH_WORDS} />
              <Text style={{ ...TYPE.body, color: palette.sub }}>{W.crash}</Text>
            </View>
          )}
        </Card>
        <Pressable {...hitProps({ w: 120, h: 44 })} testID="first-download-privacy" onPress={() => { void openLink(PRIVACY_URL); }}
                   accessibilityRole="link" accessibilityLabel={MENU_WORDS.about.privacy} style={{ minHeight: 44, justifyContent: "center" }}>
          <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{`${MENU_WORDS.about.privacy} ${WORDS.LINK_OUT}`}</Text>
        </Pressable>
      </View>
      <View style={{ gap: SPACE.s2 }}>
        <Button palette={palette} label={MOBILE_DATA_WORDS.now} grow={false} testID="first-download-now" onPress={() => onAnswer("now")} />
        {metered && <Button palette={palette} label={MOBILE_DATA_WORDS.wait} kind="ghost" grow={false} testID="first-download-wait"
                            onPress={() => onAnswer("wifi")} />}
      </View>
    </ScrollView>
  );
}
