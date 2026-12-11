/**
 * (T1189, owner 2026-11-28, prototype "S1a slim foot + the floating line") THE FLOATING LINE: the map's picker as ONE line at the
 * foot of every map tab, nothing behind it (the map shows between the cells): the key chip first (Rules), then the picker
 * (Rules: Game fish | Salmon; Conditions: Flow | Level | Temp | Change; Info: Runs | Depth).
 *
 * (T1431 pick A, owner 2026-12-05) THE MAP'S CREDITS ARE NOT IN THE LINE: the logo, the credit button and the scale stand in
 * one row just over it (`footRow`, `@app/map` chrome.ts), so the line keeps no room at its end for a © and its width is the
 * window's less the two edges. The Shell hands the map this line's own height, with the foot under it, as `insetBottom`.
 *
 * The cells WRAP rather than clip (T1203: nothing cut at a large text size); a card (the open map key) stands above the row.
 * The line holds no words of its own: the cells' labels only.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { View } from "react-native";
import { P2 } from "@app/core";
import { MAP_EDGE } from "../theme";

/** the line's edge: `MAP_EDGE` (16 px) in, the search field's, the rail's and the ©'s */
export const FOOT_EDGE = MAP_EDGE;
/** the gap under the row, over the foot block or the tab bar */
export const FOOT_UNDER = 10;
/** the gap between the line's rows, and between the row and a card over it */
export const FOOT_ROW_GAP = 8;

/**
 * The map's `insetBottom`. A phone or tablet: the foot's inset as given. A desktop has no foot bar (inset 0) but the same floating line,
 * which stands where the map's scale bar does (bottom-left, 14 px in): the map's bottom is at least the line's own height, so the scale
 * bar stands above it; no line drawn (height 0): as before.
 */
export function mapBottomInset(tabsRail: boolean, footInset: number, lineH: number): number {
  return tabsRail ? Math.max(footInset, lineH) : footInset;
}

export function FootLine({ children, card, onHeight, testID = "foot-line" }: {
  /** the cells: the key chip, then the picker */
  children: ReactNode;
  /** a card over the row (the open map key) */
  card?: ReactNode;
  /** the line's own height, for a desktop's map (`mapBottomInset`); 0 when it is not drawn */
  onHeight?: (h: number) => void;
  testID?: string;
}) {
  // gone, the line is 0 high
  const told = useRef(onHeight);
  told.current = onHeight;
  useEffect(() => () => told.current?.(0), []);
  return (
    <View testID={testID} pointerEvents="box-none" collapsable={false}
          onLayout={(e) => onHeight?.(Math.round(e.nativeEvent.layout.height))}
          style={{ paddingLeft: FOOT_EDGE, paddingRight: FOOT_EDGE, paddingBottom: FOOT_UNDER + (P2.credits ? P2.creditRow : 0), rowGap: FOOT_ROW_GAP,
                   alignItems: "flex-start" }}>
      {card}
      <View pointerEvents="box-none" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6, rowGap: 8 }}>
        {children}
      </View>
    </View>
  );
}
