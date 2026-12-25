/**
 * (T257) THE ERROR LINE: what went wrong, in `closed` (the app's error red), announced (`alert` in a browser, a live region on Android,
 * `announceAppeared` on an iPhone: T1983), and — where asking again
 * can help — "Try again" beside it as the link kind of the one `Button`. Extracted unchanged from the copies the screens
 * had typed out (a page's: body words; a block's: small words), so a screen's error reads like every other screen's.
 * `tools/one-button.test.ts` refuses an error line or a retry link typed out again.
 */
import { useEffect } from "react";
import { type TextStyle } from "react-native";
import { announceAppeared } from "./announce";
import { Text } from "./Text";
import { Button } from "./Button";
import { TYPE } from "./type";
import type { Palette } from "./theme";

export function ErrorState({ palette, message, size = "small", align = "start", onRetry, retryLabel, retryTestID, style, testID }: {
  palette: Palette;
  message: string;
  /** "body" on a page of its own; "small" inside a block (the default) */
  size?: "body" | "small";
  /** "center" on a centred page (the boot screen): the line and its button both centre; "start" inside a block */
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
  return (
    <>
      {line}
      <Button palette={palette} kind="link" size={size === "body" ? "body" : "meta"} label={retryLabel} onPress={onRetry}
              testID={retryTestID} style={{ alignSelf: align === "center" ? "center" : "flex-start" }} />
    </>
  );
}
