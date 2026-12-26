/**
 * (T2026) THE PLACE OF A PAGE THAT IS LAID OUT ANOTHER WAY. A turned phone or tablet puts Facts in one column or in two, which are two trees: the
 * scroller is made anew and stood at its start. The page keeps where the reader was, and the new scroller goes there: at once (a browser has laid
 * the content out by then), and again while its content still grows to its size (a phone lays it out later; a part that is read anew comes in above).
 * A turned browser first draws the old layout in the new width and moves its scroller to follow the text: that is not the reader's place, so a scroll
 * told in another width counts only where the scroller stays.
 */
import { useCallback, useMemo, useRef, type ComponentRef } from "react";
import { now } from "@app/core";
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollView } from "react-native";

type Scroller = ComponentRef<typeof ScrollView>;

/** How long after it is made a scroller still follows its content to the kept place. */
const SETTLE_MS = 1000;

export function useKeptPlace() {
  const at = useRef(0), width = useRef<number | null>(null), turned = useRef({ y: 0, till: 0 }), want = useRef({ y: 0, until: 0 }), el = useRef<Scroller | null>(null);
  const go = () => el.current?.scrollTo({ y: want.current.y, animated: false });
  const ref = useCallback((e: Scroller | null) => {
    el.current = e;
    if (!e) return;
    if (now() < turned.current.till) at.current = turned.current.y;
    turned.current.till = 0;
    width.current = null;
    want.current = { y: at.current, until: now() + SETTLE_MS };
    if (at.current > 0) go();
  }, []);
  return useMemo(() => ({
    ref, scrollEventThrottle: 16,
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, layoutMeasurement } = e.nativeEvent;
      if (width.current !== null && width.current !== layoutMeasurement.width) turned.current = { y: at.current, till: now() + SETTLE_MS };
      width.current = layoutMeasurement.width;
      at.current = contentOffset.y;
    },
    onContentSizeChange: () => { if (want.current.y > 0 && now() < want.current.until) go(); },
  }), [ref]);
}
