import type { RefObject } from "react";
import { AccessibilityInfo, Platform } from "react-native";

export function say(text: string): void {
  if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibilityWithOptions?.(text, { queue: true });
  else AccessibilityInfo.announceForAccessibility?.(text);
}

export function readFrom(view: unknown): void {
  if (view) AccessibilityInfo.sendAccessibilityEvent?.(view as Parameters<typeof AccessibilityInfo.sendAccessibilityEvent>[0], "focus");
}

export function hasActed(): boolean { return true; }

export function rememberFocus(): () => boolean { return () => false; }

export function useAlone(_ref: RefObject<unknown>, _on: boolean, _step?: unknown): void {}
