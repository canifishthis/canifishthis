/**
 * (T1189, owner 2026-11-28) THE MAP'S LINE: the map's picker as ONE line on every map tab: the key chip first, then the picker
 * (Rules: Game fish | Salmon; Conditions: Flow | Level | Temp | Change; Info: Runs | Depth).
 *
 * (T1534 pick A, owner 2026-12-11 "A: docked bar") THE LINE IS A BAR DOCKED JUST ABOVE THE BOTTOM TABS, the same place on every map tab:
 * it is the foot's LAST child, so a mode's card (the Facts runs card, the Conditions day tiles) stands over it and never moves it. The open
 * key card floats over the bar (or over the mode's card, `KeyOver`) and never moves anything either. The map's credits row stands over the
 * whole foot (`footRow(footH, ...)`, T1532).
 *
 * The cells WRAP rather than clip (T1203: nothing cut at a large text size). The line holds no words of its own: the cells' labels only.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { View } from "react-native";
import { GEOMETRY as MAP_GEOMETRY } from "@app/map/geometry";
import { MAP_EDGE, type Palette } from "../theme";

/** the line's edge: `MAP_EDGE` (16 px) in, the search field's, the rail's and the ©'s */
export const FOOT_EDGE = MAP_EDGE;
/** the gap over and under the bar's cells, and between the bar (or a mode's card) and the key card over it */
export const FOOT_ROW_GAP = 8;

/** (T1497, T1532) the map's credits row (`GEOMETRY.creditRow`, 28 px) stands over the whole foot: an open key floats over it, never on the logo */
export const FOOT_CREDIT_ROW = MAP_GEOMETRY.creditRow;

/**
 * The map's `insetBottom`. A phone or tablet: the foot's inset as given. A desktop has no foot bar (inset 0) but the same floating line,
 * which stands where the map's scale bar does (bottom-left, 14 px in): the map's bottom is at least the line's own height, so the scale
 * bar stands above it; no line drawn (height 0): as before.
 */
export function mapBottomInset(tabsRail: boolean, footInset: number, lineH: number): number {
  return tabsRail ? Math.max(footInset, lineH) : footInset;
}

export function FootLine({ children, card, onHeight, palette, testID = "foot-line" }: {
  /** the cells: the key chip, then the picker */
  children: ReactNode;
  /** a card over the bar (the open map key), floating: it never moves the bar */
  card?: ReactNode;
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
      {card && <Over>{card}</Over>}
      <View pointerEvents="box-none" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6, rowGap: 8 }}>
        {children}
      </View>
    </View>
  );
}

/** (T1534 A) a card floating over its parent's top edge, `FOOT_EDGE` in, over the map's credits row: the open key over the bar or a mode's card */
function Over({ children }: { children: ReactNode }) {
  return (
    <View testID="foot-over" pointerEvents="box-none" style={{ position: "absolute", left: FOOT_EDGE, right: FOOT_EDGE, bottom: "100%",
                                                              marginBottom: FOOT_CREDIT_ROW + FOOT_ROW_GAP, alignItems: "flex-start", zIndex: 3 }}>
      {children}
    </View>
  );
}

/**
 * (T1534 A) A MODE'S CARD WITH THE OPEN KEY OVER IT: the Facts runs card and the Conditions day tiles stand over the bar, so the open key
 * floats over them (never on them). An empty card (Depth, a gauge-less day) leaves the key just over the bar.
 */
export function KeyOver({ card, children }: { card?: ReactNode; children?: ReactNode }) {
  return (
    <View pointerEvents="box-none">
      {card && <Over>{card}</Over>}
      {children}
    </View>
  );
}
