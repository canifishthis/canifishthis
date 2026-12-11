/**
 * (T342, owner 2026-10-31: "a user could use basic phone controls to copy the text that is on screen … on the panes,
 * not the map") THE APP'S TEXT: React Native's, selectable with the platform's own long-press → Copy wherever a pane
 * says so. A pane's root opens `<Selectable>` (WaterFrame, Sheet, MenuPage, SpotScreen); a tap target closes it
 * (`Pressable.tsx`), so a long-press on a button, tab or chip keeps its own meaning; the map and its chrome never open
 * it. An explicit `selectable` on one Text still wins. Every ui-native component takes `Text` from here
 * (`tools/selectable-text.test.ts` refuses react-native's `Text` elsewhere).
 */
import { createContext, forwardRef, useContext, type ForwardRefExoticComponent, type ReactNode, type RefAttributes } from "react";
import { StyleSheet, Text as RNText, type TextProps, type TextInstance } from "react-native";
import { P2 } from "@app/core";
import { colour } from "@app/map/colours";
import { guardChildren } from "./textPresentation";
import { CAPPED_SCALE } from "./type";

/** undefined outside any pane: no opinion, the platform's own default (and unchanged markup) */
const SelectableContext = createContext<boolean | undefined>(undefined);

/** Text under this is selectable (`on`, default true) or not (`on={false}`: a tap target inside a pane). */
export function Selectable({ on = true, children }: { on?: boolean; children?: ReactNode }) {
  return <SelectableContext.Provider value={on}>{children}</SelectableContext.Provider>;
}

/** (round 2 proposal, DEV ONLY, `?p2link=a|b|c`) the accent as TEXT colour, swapped for a non-purple one from the palette's tokens; fills and icons keep it */
const ACCENT_TEXT = new Map(["light", "dark", "cvd"].map((t) => [colour(t, "color.ui.accent").toLowerCase(), t]));
function noPurple(style: TextProps["style"]): TextProps["style"] {
  if (!P2.link) return style;
  const f = StyleSheet.flatten(style) as { color?: string } | undefined;
  const theme = typeof f?.color === "string" ? ACCENT_TEXT.get(f.color.toLowerCase()) : undefined;
  if (!theme || !f) return style;
  const to = P2.link === "b" ? colour(theme, "color.ui.live") : colour(theme, "color.ui.ink");
  return [f, { color: to, ...(P2.link === "c" ? { fontWeight: "700" as const } : { textDecorationLine: "underline" as const }) }];
}

export const Text: ForwardRefExoticComponent<TextProps & RefAttributes<TextInstance>> = forwardRef<TextInstance, TextProps>(function Text(p, ref) {
  const on = useContext(SelectableContext);
  // (T723 item 7) on an iPhone a "↗" or "↩" is asked to draw as text, not as an emoji tile; elsewhere nothing changes
  // (T1418, owner 2026-12-06 "Cap 2x") text grows at most 2x on both phones: an iPhone's top Accessibility size (past 3x)
  // draws like Android's largest (2.0); the default size is untouched. A lower cap on one Text (LABEL_SCALE) still wins.
  return <RNText ref={ref} {...p} style={noPurple(p.style)} maxFontSizeMultiplier={p.maxFontSizeMultiplier ?? CAPPED_SCALE}
                 selectable={p.selectable ?? on}>{guardChildren(p.children)}</RNText>;
});
