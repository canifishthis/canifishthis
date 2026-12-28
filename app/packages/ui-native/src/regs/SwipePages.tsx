/**
 * (T344, owner 2026-10-31: "if you clicked one that has multiple we should be able to swipe between them, like
 * whitefish (2 types)") A GROUP'S FISH, ONE PAGE EACH: a sideways pager (one page wide, snapping), the page's name and
 * "1 of 2" over it, a dot per page. A screen reader adjusts it (next / previous) instead of swiping. Core's `swipe`
 * block decides the pages; this draws them.
 *
 * (T1736) The name follows the page in view as it scrolls: react-native-web sends no end-of-scroll event, so the name stayed the first
 * fish's over the second one's picture. A mouse presses a dot and the keyboard's left and right arrows turn the page, since neither swipes.
 *
 * (T1977) Only the name's row is the one adjustable thing. An iPhone reads nothing inside an accessible view, so with the whole pager marked
 * a screen reader said the fish's name and never how to know it.
 */
import { useState, type ReactNode } from "react";
import { ScrollView, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from "react-native";
import { WORDS } from "@app/core";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { hitProps } from "./hit";
import { TYPE } from "../type";
import { round, type Palette } from "../theme";

export function SwipePages({ titles, palette, children }: {
  titles: readonly string[]; palette: Palette; children: (i: number) => ReactNode }) {
  const [w, setW] = useState(0);
  const [at, setAt] = useState(0);
  const [ref, setRef] = useState<ScrollViewInstance | null>(null);
  /** the name follows the scroll, so it changes when the page does; with nothing to scroll yet it is set here */
  const go = (i: number) => {
    const j = Math.max(0, Math.min(titles.length - 1, i));
    if (ref && w > 0) ref.scrollTo({ x: j * w, animated: true });
    else setAt(j);
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (w > 0) setAt(Math.max(0, Math.min(titles.length - 1, Math.round(e.nativeEvent.contentOffset.x / w))));
  };
  const keys = { onKeyDown: (e: { key: string; preventDefault?: () => void }) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (step !== 0) { e.preventDefault?.(); go(at + step); }
  } } as object;
  return (
    <View testID="swipe-pages" {...keys} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      <View testID="swipe-name" focusable accessible accessibilityRole="adjustable" accessibilityLabel={titles[at]} accessibilityHint={WORDS.PAGE_HINT}
            accessibilityValue={{ text: WORDS.PAGE_OF(at + 1, titles.length) }}
            accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
            onAccessibilityAction={(e) => go(at + (e.nativeEvent.actionName === "increment" ? 1 : -1))}
            style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: 8 }}>
        <Text testID="swipe-title" style={[TYPE.lead, { color: palette.ink, flex: 1 }]}>{titles[at]}</Text>
        <Text testID="swipe-of" style={[TYPE.meta, { color: palette.sub }]}>{WORDS.PAGE_OF(at + 1, titles.length)}</Text>
      </View>
      <ScrollView ref={setRef} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScroll}
                  onScrollEndDrag={onScroll} onScroll={onScroll} scrollEventThrottle={16}>
        {titles.map((t, i) => <View key={t} testID={`swipe-page-${i}`} style={{ width: w || undefined }}>{children(i)}</View>)}
      </ScrollView>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 6 }}>
        {titles.map((t, i) => (
          <Pressable key={t} testID={`swipe-dot-${i}`} {...hitProps({ w: 7, h: 7 }, { top: 19, bottom: 18, left: i === 0 ? 37 : 3, right: i === titles.length - 1 ? 37 : 3 })}
                     onPress={() => go(i)} accessibilityRole="button" accessibilityLabel={t} aria-pressed={i === at} tabIndex={-1}
                     style={{ width: 7, height: 7, borderRadius: round(7), backgroundColor: i === at ? palette.ink : palette.line2 }} />
        ))}
      </View>
    </View>
  );
}
