/**
 * WHERE THE READER WAS on a water's Conditions, as its Rules page keeps it (`regs/scrollMemory.ts`, T50): a gauge's own page takes this one
 * away, and going back made it anew, at its top. The place is kept under the water as opened; the page goes back there
 * (`goToPlace`) unless the reader has taken the scroll by then.
 */
import { useEffect, useRef, type ComponentRef } from "react";
import type { LayoutChangeEvent, ScrollView } from "react-native";
import { goToPlace, recallRegsScroll, rememberRegsScroll } from "./regs/scrollMemory";

export function useRememberedScroll(key: string | null) {
  const el = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const contentH = useRef(0), viewH = useRef(0), scrollY = useRef(0);
  // the key whose place is still to be gone to: until then the page's own first scroll events do not overwrite it
  const going = useRef<string | null>(null), at = useRef<string | null>(null);
  if (at.current !== key) {
    at.current = key;
    going.current = key !== null && (recallRegsScroll(key)?.y ?? 0) > 0 ? key : null;
  }
  useEffect(() => {
    if (key === null || going.current !== key) return;
    return goToPlace(recallRegsScroll(key)!.y, {
      read: () => ({ contentH: contentH.current, viewH: viewH.current, scrollY: scrollY.current }),
      go: (y) => el.current?.scrollTo({ y, animated: false }),
      going: () => going.current === key, done: () => { going.current = null; },
    });
  }, [key]);
  return {
    el,
    track: (y: number) => { scrollY.current = y; if (key !== null && going.current === null) rememberRegsScroll(key, y); },
    onScrollBeginDrag: () => { going.current = null; },
    onLayout: (e: LayoutChangeEvent) => { viewH.current = e.nativeEvent.layout.height; },
    onContentSizeChange: (_w: number, h: number) => { contentH.current = h; },
  };
}
