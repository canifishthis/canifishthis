/**
 * (T1189, owner 2026-11-28) THE MAP'S LINE: the map's picker as ONE line on every map tab: the key chip first, then the picker
 * (Rules: Game fish | Salmon; Conditions: Flow | Level | Temp | Change; Info: Runs | Depth).
 *
 * (T1534 pick A, owner 2026-12-11 "A: docked bar") THE LINE IS A BAR DOCKED JUST ABOVE THE BOTTOM TABS, the same place on every map tab:
 * it is the foot's LAST child, so a mode's card (the Facts runs card, the Conditions day tiles) and the open key stand over it (`KeyOver`)
 * and never move it. The map's credits row stands over the whole foot (`footRow(footH, ...)`, T1532).
 *
 * The cells WRAP rather than clip (T1203: nothing cut at a large text size). The line holds no words of its own: the cells' labels only.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { View } from "react-native";
import { MAP_EDGE, type Palette } from "../theme";

/** the line's edge: `MAP_EDGE` (16 px) in, the search field's, the rail's and the ©'s */
export const FOOT_EDGE = MAP_EDGE;
/** the gap over and under the bar's cells, and between the bar (or a mode's card) and the key card over it */
export const FOOT_ROW_GAP = 8;

/**
 * The map's `insetBottom`. A phone or tablet: the foot's inset as given. A desktop has no foot bar (inset 0) but the same floating line,
 * which stands where the map's scale bar does (bottom-left, 14 px in): the map's bottom is at least the line's own height, so the scale
 * bar stands above it; no line drawn (height 0): as before.
 */
export function mapBottomInset(tabsRail: boolean, footInset: number, lineH: number): number {
  return tabsRail ? Math.max(footInset, lineH) : footInset;
}

/**
 * (T1532, T1534 A; T904) HOW FAR UP THE MAP'S CREDITS ROW STANDS: a phone's or tablet's foot is a block across the map's foot (the bar, the
 * mode's card, the open key), so the row stands over all of it. A desktop's foot is the bar alone at the bottom-left, its cards floating
 * over the map (`mapFootInset`), so the row stands over the bar only and keeps the map's own corner.
 */
export function creditsBottom(tabsRail: boolean, footH: number, lineH: number): number {
  return tabsRail ? lineH : footH;
}

export function FootLine({ children, onHeight, palette, testID = "foot-line" }: {
  /** the cells: the key chip, then the picker */
  children: ReactNode;
  /** the line's own height, for a desktop's map (`mapBottomInset`); 0 when it is not drawn */
  onHeight?: (h: number) => void;
  palette: Palette;
  testID?: string;
}) {
  // gone, the line is 0 high
  const told = useRef(onHeight);
  told.current = onHeight;
  useEffect(() => () => told.current?.(0), []);
  return (
    <View testID={testID} pointerEvents="box-none" collapsable={false}
          onLayout={(e) => onHeight?.(Math.round(e.nativeEvent.layout.height))}
          style={{ paddingHorizontal: FOOT_EDGE, paddingVertical: FOOT_ROW_GAP, alignItems: "flex-start",
                   backgroundColor: palette.card, borderTopWidth: 1, borderTopColor: palette.line2 }}>
      <View pointerEvents="box-none" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6, rowGap: 8 }}>
        {children}
      </View>
    </View>
  );
}

/**
 * (T1534 A) WHAT STANDS OVER THE BAR: the open key card, then the mode's card (the Facts runs card, the Conditions day tiles; none on the
 * Map tab or under Depth). Both are in the foot, so the map's credits row (over the whole foot) rises over the open key and is never under
 * it, at any text size; the bar under them never moves.
 */
export function KeyOver({ card, children }: { card?: ReactNode; children?: ReactNode }) {
  return (
    <View pointerEvents="box-none">
      {card && (
        <View testID="foot-over" pointerEvents="box-none" style={{ paddingHorizontal: FOOT_EDGE, paddingBottom: FOOT_ROW_GAP, alignItems: "flex-start" }}>
          {card}
        </View>
      )}
      {children}
    </View>
  );
}
