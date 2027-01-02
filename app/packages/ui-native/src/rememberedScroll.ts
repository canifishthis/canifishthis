/**
 * WHERE THE READER WAS on a water's Conditions, as its Rules page keeps it (`regs/scrollMemory.ts`, T50): a gauge's own page takes this one
 * away, and going back made it anew, at its top. The place is kept under the water as opened; the page goes back there
 * (`goToPlace`) unless the reader has taken the scroll by then. Once per page made: a step to another part keeps the page where it stands.
 */
import { useEffect, useRef, type ComponentRef } from "react";
import type { LayoutChangeEvent, ScrollView } from "react-native";
import { goToPlace, recallRegsScroll, rememberRegsScroll } from "./regs/scrollMemory";

export function useRememberedScroll(key: string | null) {
  const el = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const contentH = useRef(0), viewH = useRef(0), scrollY = useRef(0);
  // the place is still to be gone to: until then the page's own first scroll events do not overwrite it
  const going = useRef(key !== null && (recallRegsScroll(key)?.y ?? 0) > 0);
  useEffect(() => {
    if (key === null || !going.current) return;
    return goToPlace(recallRegsScroll(key)!.y, {
      ready: () => el.current !== null,   // the first answers can take longer than the page is followed for
      read: () => ({ contentH: contentH.current, viewH: viewH.current, scrollY: scrollY.current }),
      go: (y) => el.current?.scrollTo({ y, animated: false }),
      going: () => going.current, done: () => { going.current = false; },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per mount, as the Rules page
  }, []);
  return {
    el,
    track: (y: number) => { scrollY.current = y; if (key !== null && !going.current) rememberRegsScroll(key, y); },
    onScrollBeginDrag: () => { going.current = false; },
    onLayout: (e: LayoutChangeEvent) => { viewH.current = e.nativeEvent.layout.height; },
    onContentSizeChange: (_w: number, h: number) => { contentH.current = h; },
  };
}
