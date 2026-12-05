/**
 * (T1419) A PAGE'S SCROLL VIEW THAT LETS A MAP KEEP ITS ONE-FINGER DRAG. Owner 2026-12-04 (Mapbox build): "i cant pan the
 * map around because it scrolls the page". A small map inside a page's vertical scroll view lost its drag to the scroll
 * view: the phone's scroll view takes a vertical drag from its children. So a page that holds a small map (a water's Info
 * tab, its Conditions) is a `PageScroll`, and a small map (`MiniMap`) wears `usePageScrollHold()`: a finger on the map
 * turns the page's scroll off, the last finger up turns it back on. One finger anywhere else still scrolls the page.
 *
 * `.native.tsx` is the phone's (the scroll view's `scrollEnabled`, both engines, iOS and Android); `.web.tsx` is a plain
 * `ScrollView` and the hook is nothing: a browser decides by `touch-action`, which the map's own box already sets
 * (`MiniMap` OWN_TOUCHES).
 */
import type { ComponentRef, ReactNode, Ref } from "react";
import type { GestureResponderEvent, ScrollView, ScrollViewProps } from "react-native";

type ScrollRef = Ref<ComponentRef<typeof ScrollView>>;

export declare function PageScroll(props: ScrollViewProps & { ref?: ScrollRef }): ReactNode;

/** Props for the root View of a small map: a finger on it holds the page's scroll. Outside a `PageScroll`: nothing. */
export declare function usePageScrollHold(): { onTouchStart?: (e: GestureResponderEvent) => void };
