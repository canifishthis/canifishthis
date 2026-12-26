/**
 * (T342, owner 2026-10-31: "a user could use basic phone controls to copy the text that is on screen … on the panes,
 * not the map") THE APP'S TEXT: React Native's, selectable with the platform's own long-press → Copy wherever a pane
 * says so. A pane's root opens `<Selectable>` (WaterFrame, Sheet, MenuPage, SpotScreen); a tap target closes it
 * (`Pressable.tsx`), so a long-press on a button, tab or chip keeps its own meaning; the map and its chrome never open
 * it. An explicit `selectable` on one Text still wins. Every ui-native component takes `Text` from here
 * (`tools/selectable-text.test.ts` refuses react-native's `Text` elsewhere).
 */
import { createContext, forwardRef, useContext, type ForwardRefExoticComponent, type ReactNode, type RefAttributes } from "react";
import { Text as RNText, type TextProps, type TextInstance } from "react-native";
import { guardChildren } from "./textPresentation";
import { translated, wholePieces } from "./textPieces";
import { CAPPED_SCALE } from "./type";

/** undefined outside any pane: no opinion, the platform's own default (and unchanged markup) */
const SelectableContext = createContext<boolean | undefined>(undefined);

/** Text under this is selectable (`on`, default true) or not (`on={false}`: a tap target inside a pane). */
export function Selectable({ on = true, children }: { on?: boolean; children?: ReactNode }) {
  return <SelectableContext.Provider value={on}>{children}</SelectableContext.Provider>;
}

export const Text: ForwardRefExoticComponent<TextProps & RefAttributes<TextInstance>> = forwardRef<TextInstance, TextProps>(function Text(p, ref) {
  const on = useContext(SelectableContext);
  // (T723 item 7) on an iPhone a "↗" or "↩" is asked to draw as text, not as an emoji tile; elsewhere nothing changes
  // (T1418, owner 2026-12-06 "Cap 2x") text grows at most 2x on both phones: an iPhone's top Accessibility size (past 3x)
  // draws like Android's largest (2.0); the default size is untouched. A lower cap on one Text (LABEL_SCALE) still wins.
  // (T2034) in a browser no text has a neighbour in its element, so a page being translated still shows new words
  // (T2061) and once it is translated, one drawn before that starts again in a new element: a late answer for the old one is lost
  return <RNText key={translated() ? "translated" : "own"} ref={ref} {...p} maxFontSizeMultiplier={p.maxFontSizeMultiplier ?? CAPPED_SCALE}
                 selectable={p.selectable ?? on}>{wholePieces(guardChildren(p.children))}</RNText>;
});
