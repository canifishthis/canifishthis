/**
 * (T1189, owner 2026-11-28, prototype "S1a slim foot + the floating line") THE FLOATING LINE: the map's picker and its credit as
 * ONE line at the foot of every map tab, nothing behind it (the map shows between the cells). On a phone: the picker first (Rules:
 * Trout & char | Salmon; Conditions: Flow | Level | Temp; Info: Runs ...), the key chip beside it (Rules), and the map's © as the
 * line's LAST cell. On a desktop the © keeps the map's own corner (PROPOSAL: the owner's rounds 3 and 4 differ; the plain version
 * is unchanged) and the line is the picker and the key alone.
 *
 * THE © IS THE MAP'S, NEVER DRAWN TWICE (`@app/map` `MapCredits`, one component for both maps, T424): the line RESERVES its cell
 * (`creditsRoom`, a 44 px press at `GEOMETRY.right` from the edge) and measures its own height, and the Shell hands the map the
 * inset that stands the © level with this line's cell (`footCreditsInset`), so the opening "© OpenStreetMap contributors" line
 * (OSMF, T424) and Esri's badge (while satellite is drawn) stay the map's, above the chip, as before. PROPOSAL: the plan named a
 * `credits` map prop that hands the chip into the line; the inset reaches the same place with no second tree and no web/native pair.
 *
 * The cells WRAP rather than clip (T1203: nothing cut at a large text size); a card (the open map key) stands above the row.
 * The line holds no words of its own: the cells' labels only.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { View } from "react-native";
import { MAP_GEOMETRY } from "@app/map";
import { MAP_EDGE } from "../theme";

/** the line's cells are 44 px controls (a thumb's target, the rail's) */
export const FOOT_CELL = 44;
/** the line's edge: `MAP_EDGE` (16 px) in, the search field's, the rail's and the ©'s */
export const FOOT_EDGE = MAP_EDGE;
/** the gap under the row, over the foot block or the tab bar */
export const FOOT_UNDER = 10;
/** the gap between the line's rows, and between the row and a card over it */
export const FOOT_ROW_GAP = 8;

/** what the line keeps free at its right for the map's © on a phone: its 44 px press and the edge it stands in from */
export const creditsRoom = (): number => MAP_GEOMETRY.right + MAP_GEOMETRY.target;

/**
 * The `insetCredits` that stands the map's © level with the line's last cell: the block under the line (`footH` less the line's own
 * height) plus half the cell's room over the chip's own height. Zero room: no line is drawn, the foot's whole height as before.
 */
export function footCreditsInset(footH: number, lineH: number): number {
  return Math.max(0, footH - lineH) + (FOOT_CELL - MAP_GEOMETRY.chip) / 2;
}

/**
 * The map's `insetBottom`. A phone or tablet: the foot's inset as given. A desktop has no foot bar (inset 0) but the same floating line,
 * which stands where the map's scale bar does (bottom-left, 14 px in): the map's bottom is at least the line's own height, so the scale
 * bar stands above it; no line drawn (height 0): as before.
 */
export function mapBottomInset(tabsRail: boolean, footInset: number, lineH: number): number {
  return tabsRail ? Math.max(footInset, lineH) : footInset;
}

export function FootLine({ children, card, phone, onHeight, testID = "foot-line" }: {
  /** the cells: the picker, then the key chip */
  children: ReactNode;
  /** a card over the row (the open map key) */
  card?: ReactNode;
  /** a phone: the © is the last cell (room kept for it); a desktop keeps the © in the map's corner */
  phone: boolean;
  /** the line's own height, for the © (`footCreditsInset`); 0 when it is not drawn */
  onHeight?: (h: number) => void;
  testID?: string;
}) {
  // gone, the line is 0 high: the © goes back to the block under it
  const told = useRef(onHeight);
  told.current = onHeight;
  useEffect(() => () => told.current?.(0), []);
  return (
    <View testID={testID} pointerEvents="box-none" collapsable={false}
          onLayout={(e) => onHeight?.(Math.round(e.nativeEvent.layout.height))}
          style={{ paddingLeft: FOOT_EDGE, paddingRight: phone ? creditsRoom() : FOOT_EDGE, paddingBottom: FOOT_UNDER, rowGap: FOOT_ROW_GAP,
                   alignItems: "flex-start" }}>
      {card}
      <View pointerEvents="box-none" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6, rowGap: 8 }}>
        {children}
      </View>
    </View>
  );
}
