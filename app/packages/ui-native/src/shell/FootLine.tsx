/**
 * (T1189, owner 2026-11-28, prototype "S1a slim foot + the floating line") THE FLOATING LINE: the map's picker as ONE line at the
 * foot of every map tab, nothing behind it (the map shows between the cells): the key chip first (Rules), then the picker
 * (Rules: Game fish | Salmon; Conditions: Flow | Level | Temp | Change; Info: Runs | Depth).
 *
 * (T1431 pick A, owner 2026-12-05; T1497 moved it under) THE MAP'S CREDITS ARE NOT IN THE LINE: the logo and the credit words stand in
 * one row just under it (`FOOT_CREDIT_ROW`) (`footRow`, `@app/map` chrome.ts), so the line keeps no room at its end for a © and its width is the
 * window's less the two edges. The Shell hands the map this line's own height, with the foot under it, as `insetBottom`.
 *
 * The cells WRAP rather than clip (T1203: nothing cut at a large text size); a card (the open map key) stands above the row.
 * The line holds no words of its own: the cells' labels only.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { View } from "react-native";
import { GEOMETRY as MAP_GEOMETRY } from "@app/map/geometry";
import { MAP_EDGE, type Palette } from "../theme";

/** the line's edge: `MAP_EDGE` (16 px) in, the search field's, the rail's and the ©'s */
export const FOOT_EDGE = MAP_EDGE;
/** the gap under the row, over the foot block or the tab bar */
export const FOOT_UNDER = 10;
/** the gap between the line's rows, and between the row and a card over it */
export const FOOT_ROW_GAP = 8;

/**
 * (T1497) THE ROOM UNDER THE LINE for the map's credits row (`GEOMETRY.creditRow`, 28 px): the logo, Esri's badge and the credit words
 * (or their folded "i") stand under the key and the switch, at the map's foot block, on every map tab (owner 2026-12-10).
 */
export const FOOT_CREDIT_ROW = MAP_GEOMETRY.creditRow;

/**
 * The map's `insetBottom`. A phone or tablet: the foot's inset as given. A desktop has no foot bar (inset 0) but the same floating line,
 * which stands where the map's scale bar does (bottom-left, 14 px in): the map's bottom is at least the line's own height, so the scale
 * bar stands above it; no line drawn (height 0): as before. (T1497) The credits row is not lifted by it: it stands under the line, at the
 * map's own foot (`footRow(0, ...)`), in the room `FOOT_CREDIT_ROW` the line keeps.
 */
export function mapBottomInset(tabsRail: boolean, footInset: number, lineH: number): number {
  return tabsRail ? Math.max(footInset, lineH) : footInset;
}

/**
 * (T1532, owner 2026-12-11 "the mapbox and attribution icons fall below the info cards at bottom of maps") HOW FAR UP THE MAP'S CREDITS ROW
 * STANDS: the part of the foot block UNDER the floating line (the Facts runs card, the Conditions day tiles, a plain colouring's key). The line
 * is the foot's first child and keeps `FOOT_CREDIT_ROW` at its own bottom for the row, so the row lands in that room on every tab, whatever card
 * hangs under it. No line drawn (0): the whole foot is under it.
 */
export function creditsLift(footH: number, lineH: number): number {
  return Math.max(0, footH - lineH);
}

/**
 * (PROPOSAL T1534, branch proposal/0121-r2) THE LINE'S PLACE AND LOOK: "a" a bar docked to the bottom edge (the mode's card stands over it),
 * "b" the same bar on top of the foot (today's order, the room under it painted), "c" today's floating cells pinned to the bottom edge (the
 * mode's card over them). null: today's. In every option the open key card floats over the foot (it never moves the line).
 */
export type LineLook = "a" | "b" | "c" | null;
export function FootLine({ children, card, onHeight, testID = "foot-line", look = null, palette }: {
  look?: LineLook;
  palette?: Palette;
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
          style={look === null
            ? { paddingLeft: FOOT_EDGE, paddingRight: FOOT_EDGE, paddingBottom: FOOT_UNDER + FOOT_CREDIT_ROW, rowGap: FOOT_ROW_GAP, alignItems: "flex-start" }
            : look === "c"
              ? { paddingLeft: FOOT_EDGE, paddingRight: FOOT_EDGE, paddingTop: FOOT_ROW_GAP, paddingBottom: FOOT_UNDER, alignItems: "flex-start" }
              : { paddingLeft: FOOT_EDGE, paddingRight: FOOT_EDGE, paddingTop: FOOT_ROW_GAP, paddingBottom: FOOT_ROW_GAP, alignItems: "flex-start",
                  backgroundColor: palette?.card, borderTopWidth: 1, borderTopColor: palette?.line2 }}>
      {look === null ? card : card && (
        <View pointerEvents="box-none" style={{ position: "absolute", left: FOOT_EDGE, right: FOOT_EDGE, bottom: "100%", marginBottom: FOOT_ROW_GAP,
                                                alignItems: "flex-start", zIndex: 3 }}>{card}</View>
      )}
      <View pointerEvents="box-none" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6, rowGap: 8 }}>
        {children}
      </View>
    </View>
  );
}
