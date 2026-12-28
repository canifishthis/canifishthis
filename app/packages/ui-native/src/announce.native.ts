import { AccessibilityInfo, Platform } from "react-native";

/** The phone's screen reader says `text` now (the web twin is a no-op: a live region says it there). */
export function announce(text: string): void { AccessibilityInfo.announceForAccessibility?.(text); }

/** (T1983) A line that has just appeared: said here on an iPhone, after what VoiceOver is saying; Android says it from its live region. */
export function announceAppeared(text: string): void {
  if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: true });
}
