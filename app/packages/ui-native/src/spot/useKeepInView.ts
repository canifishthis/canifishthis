/**
 * (T2098) A PAGE THAT OPENS AT ITS LAST BLOCK, not at its top: a spot's page right after a visit was added shows its visits. The blocks
 * over it still grow (the coming days arrive with the forecast), so its place is worked out from the end of the page each time a size
 * changes, and the page is put there again, until the reader scrolls it. No platform tells a view that only its place changed.
 */
import { useRef, type ComponentRef } from "react";
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollView } from "react-native";

/** Where the page stands to show its last block's top: the page less the block and what is under it, and never past the end. */
export const lastBlockTop = (page: number, block: number, under: number, window: number): number =>
  Math.max(0, Math.min(page - block - under, page - window));

/** a place this near the one asked for is the page's own doing (rounding), not the reader's */
const NEAR = 8;

export interface KeepInView {
  readonly scroll: {
    ref: (s: ComponentRef<typeof ScrollView> | null) => void;
    onLayout: (e: LayoutChangeEvent) => void;
    onContentSizeChange: (w: number, h: number) => void;
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
    scrollEventThrottle: number;
  };
  readonly onBlockLayout: (e: LayoutChangeEvent) => void;
}

/** `on`: read when the page opens, and off ends it. `under`: the page's own padding under the block. */
export function useKeepInView(on: boolean, under: number): KeepInView | null {
  const keep = useRef(on), size = useRef({ page: 0, block: 0, window: 0 }), at = useRef<number | null>(null);
  if (!on) keep.current = false;
  const scroller = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const put = (part: Partial<typeof size.current>) => {
    size.current = { ...size.current, ...part };
    const { page, block, window } = size.current;
    if (!keep.current || !page || !block || !window) return;
    at.current = lastBlockTop(page, block, under, window);
    scroller.current?.scrollTo({ y: at.current, animated: false });
  };
  const made = useRef<KeepInView>({
    scroll: {
      ref: (s) => { scroller.current = s; },
      onLayout: (e) => put({ window: e.nativeEvent.layout.height }),
      onContentSizeChange: (_w, h) => put({ page: h }),
      onScroll: (e) => { if (at.current !== null && Math.abs(e.nativeEvent.contentOffset.y - at.current) > NEAR) keep.current = false; },
      scrollEventThrottle: 16,
    },
    onBlockLayout: (e) => put({ block: e.nativeEvent.layout.height }),
  });
  return on ? made.current : null;
}
