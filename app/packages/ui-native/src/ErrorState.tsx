/**
 * (T257) THE ERROR LINE: what went wrong, announced (`alert` in a browser, a live region on Android, `announceAppeared` on an
 * iPhone: T1983), and, where asking again can help, "Try again" beside it as the one `Button`; so a screen's error reads like every
 * other screen's.
 * `tools/one-button.test.ts` refuses an error line or a retry link typed out again.
 *
 * (T2012, owner 2026-12-25: "Make the it didn't load look better too") What can be ASKED AGAIN is one grey box on every screen: the
 * warning mark, the words in bold ink, "Try again" as the small button at the right (under the words where the row has no room). Not in
 * red: under a river's name red words read as "Closed". A line that nothing can be asked for (a refused save) stays red, with no box.
 */
import { useEffect } from "react";
import { View, type TextStyle } from "react-native";
import { INSEASON_WORDS } from "@app/core";
import { announceAppeared } from "./announce";
import { Text } from "./Text";
import { Button } from "./Button";
import { TYPE } from "./type";
import { SPACE, type Palette } from "./theme";

export function ErrorState({ palette, message, size = "small", align = "start", onRetry, retryLabel, retryTestID, style, testID }: {
  palette: Palette;
  message: string;
  /** "body" on a page of its own; "small" inside a block (the default) */
  size?: "body" | "small";
  /** "center" on a centred page (the boot screen): the line and its button both centre, no box; "start" inside a block */
  align?: "start" | "center";
  /** ask again; absent: no button */
  onRetry?: () => void;
  retryLabel?: string;
  retryTestID?: string;
  /** the line's own room (padding) */
  style?: TextStyle;
  testID?: string;
}) {
  useEffect(() => { announceAppeared(message); }, [message]);
  const line = (
    <Text testID={testID} accessibilityRole="alert" accessibilityLiveRegion="assertive"
          style={{ ...(size === "body" ? TYPE.body : TYPE.small), color: palette.closed,
                   ...(align === "center" ? { textAlign: "center" as const } : null), ...style }}>
      {message}
    </Text>
  );
  if (!onRetry || !retryLabel) return line;
  if (align === "center")
    return (
      <>
        {line}
        <Button palette={palette} kind="link" size={size === "body" ? "body" : "meta"} label={retryLabel} onPress={onRetry}
                testID={retryTestID} style={{ alignSelf: "center" }} />
      </>
    );
  return (
    <View testID="error-box" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s3, rowGap: SPACE.s2, paddingVertical: SPACE.s2,
                                      paddingHorizontal: SPACE.s3, borderLeftWidth: 4, borderLeftColor: palette.sub, backgroundColor: palette.tint, ...style }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, flexGrow: 1, flexShrink: 1, flexBasis: WORDS_ROOM }}>
        <Text aria-hidden style={{ ...TYPE.regsBodyBold, color: palette.ink }}>{INSEASON_WORDS.warn}</Text>
        <Text testID={testID} accessibilityRole="alert" accessibilityLiveRegion="assertive" style={{ ...TYPE.regsBodyBold, color: palette.ink, flexShrink: 1 }}>{message}</Text>
      </View>
      <Button palette={palette} kind="small" icon="sync" label={retryLabel} onPress={onRetry} testID={retryTestID} />
    </View>
  );
}

/** the room, px, the words keep beside the button; with less the button goes under them */
const WORDS_ROOM = 170;
