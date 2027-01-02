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
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { creditsRowHeight } from "@app/map";
import { tabsAsRail, useLayoutClass } from "@app/ui";
import { MIN_HIT } from "../regs/hit";
import { useSidePanel } from "../sidePanel";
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

/**
 * (T1532; the Mapbox logo stood on the scale bar with the Conditions key open at text 1.3) THE CREDITS' CEILING: the highest the credits
 * row's bottom may stand (dp over the map's foot), so the whole row stays `MAP_EDGE` under the top controls (`scaleFoot`: the search bar,
 * the corner's day chip, the scale). `undefined` until the map's area is measured.
 */
export function creditsCeiling(areaH: number, topControlsFoot: number): number | undefined {
  return areaH > 0 ? Math.max(0, areaH - topControlsFoot - MAP_EDGE - creditsRowHeight()) : undefined;
}

/**
 * (T1532) THE OPEN KEY CARD'S TALLEST: the foot (the card over the rest: the mode's card, the bar) may reach the ceiling and no higher, so
 * the credits row stands right over the card and under the ceiling. `overH` is what `KeyOver` adds to the foot (the card and its gap),
 * so the rest of the foot is `footH - overH` whatever the card's height. (T1687) `null`: no card is open. A desktop's card beside nothing
 * adds nothing, or less than its gap (0 or under): it was read as "no card", and the Depth key grew over the map's buttons. Never under
 * one press target's height; `undefined`: no cap.
 */
export function keyCardMax(ceiling: number | undefined, footH: number, overH: number | null): number | undefined {
  if (ceiling === undefined || footH <= 0 || overH === null) return undefined;
  return Math.max(MIN_HIT, Math.floor(ceiling - (footH - overH) - FOOT_ROW_GAP));
}

/** (T1532) the foot's room for the open key, from the shell: the card's tallest (`keyCardMax`), and where `KeyOver` says its height */
export interface KeyRoom {
  readonly max?: number; readonly onOver?: (h: number | null) => void;
  /** (T2103) told the height of what stands over the bar without the open key (the days, the runs card): the map's own cover */
  readonly onBody?: (h: number) => void;
  /** (T2023) the most the foot may stand over its own bar, the credits row over it (`ceiling` less the bar); absent: not measured */
  readonly overBar?: number;
  /** (T2027) told the open card's whole height, frame and all, whatever room it has; null once it is shut */
  readonly onNeed?: (h: number | null) => void;
}
export const KeyRoomContext = createContext<KeyRoom>({});
/**
 * (T1532) the browse map's top controls say where they end, to the shell, for the ceiling: the corner its measured height (`MapScreen`;
 * the scale stands under it, `scaleFoot`), the rail its foot (dp from the map's top; `MapRail`, 0 once gone)
 */
export type MapTopPart = "corner" | "rail";
export const MapTopContext = createContext<((part: MapTopPart, px: number) => void) | undefined>(undefined);
/** (T1532) the foot of the map's top controls: the scale's (under the corner), the rail's, or (T1687) the notices' strip while one is up, whichever is lowest */
export function topControlsFoot(scale: number, railFoot: number, noticesFoot = 0): number { return Math.max(scale, railFoot, noticesFoot); }
/** the open key card's tallest in this foot (`undefined`: as tall as its rows) */
export function useKeyMax(): number | undefined { return useContext(KeyRoomContext).max; }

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
  // (T1607 item 5, owner 2026-12-16 "desktop doesnt need white bar across entire screen bottom") on a desktop the chips float on the
  // map, as the phone's floating Key does: no strip under them (each chip is a card of its own)
  const floating = tabsAsRail(useLayoutClass());
  return (
    <View testID={testID} pointerEvents="box-none" collapsable={false}
          onLayout={(e) => onHeight?.(Math.round(e.nativeEvent.layout.height))}
          style={floating ? { paddingHorizontal: FOOT_EDGE, paddingVertical: FOOT_ROW_GAP, alignItems: "flex-start" }
                          : { backgroundColor: palette.card, borderTopWidth: 1, borderTopColor: palette.line2 }}>
      {/* (T2007) docked, the Key and the tabs fill the bar from edge to edge, with nothing between them */}
      <View pointerEvents="box-none" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "stretch", ...(floating ? { columnGap: FOOT_ROW_GAP, rowGap: FOOT_ROW_GAP } : null) }}>
        {children}
      </View>
    </View>
  );
}

/**
 * (T1534 A) WHAT STANDS OVER THE BAR: the open key card, then the mode's card (the Facts runs card, the Conditions day tiles; none on the
 * Map tab or under Depth). Both are in the foot; the bar under them never moves. (T2170, owner 2027-01-01 "make key go over attribution
 * instead of pushing them up on map") A phone's open key lies over the map's credits row, which stays where it stands with the key shut
 * (`useMapRoom`); beside the key's card the "i" still shows.
 * (T1655, owner 2026-12-19 "could we not have key being skinnier on desktop then ?") ON A DESKTOP THE KEY IS NARROW (`DESK_KEY_WIDTH`) AND
 * STANDS BESIDE the centred card at the bottom right, on the credits row over the bar, where there is room (`DESK_KEY_LEAST`); else over it.
 */
export function KeyOver({ card, children, fault, besideWidth, onLow }: {
  card?: ReactNode; children?: ReactNode;
  /** (T2004) the fault among the children: beside the map an open key takes their place, never this one's */
  fault?: ReactNode;
  /** (T1655) the widest the centred card under the key can be (the day tiles, the runs card); absent: no card under it */
  besideWidth?: number;
  /** (T2023) whether an open key has no room over the centred card here (`DESK_KEY_OVER`): then it starts shut, and one press opens it on the card */
  onLow?: (low: boolean) => void;
}) {
  const room = useContext(KeyRoomContext);
  const said = useRef(room.onOver);
  said.current = room.onOver;
  // (T1607 item 4, owner 2026-12-16 "key covers powered by esri on desktop (it could live on other side next to attribution?") ON A
  // DESKTOP the credits row (Esri's badge at the left, the words at the right) stands over the bar, where the foot's cards float, so
  // the cards stand ABOVE the row (never over a credit; Esri's terms), and the open key opens at the right, by the attribution
  const desktop = tabsAsRail(useLayoutClass());
  const [w, setW] = useState(0);
  const [h, setH] = useState(0);
  const besideRoom = besideWidth === undefined ? DESK_KEY_WIDTH : deskKeyBeside(w, besideWidth);
  const beside = desktop && w > 0 && besideRoom >= DESK_KEY_LEAST;
  // (T2023) a low laptop window: over the wide runs card there was one line of the key. The card's own height is measured, never the key's,
  // so what is decided does not change with the key
  const [bodyH, setBodyH] = useState(0);
  const low = desktop && w > 0 && !beside && keyHasNoRoomOver(room.overBar, bodyH);
  // (T2125, the owner's pick look-key A, "Maybe only when it needs to?") a phone's open key that would show less than that takes the place of the
  // days (or the runs), as it does beside the map; they come back when it closes. Their height is kept from before, so nothing goes back and forth
  const folds = !desktop && !!card && keyHasNoRoomOver(room.overBar, bodyH - creditsRowHeight());
  const lowSaid = useRef(onLow);
  lowSaid.current = onLow;
  useEffect(() => { lowSaid.current?.(low); }, [low]);
  const corner = beside || low;   // the key stands in the corner, on the credits row: beside the card, or (low) on it
  // (T1532) the card closed or gone, the foot has nothing over the rest; beside, the card stands on the credits row: the rest is the bar
  useEffect(() => { if (!card) said.current?.(null); else if (corner) said.current?.(h - creditsRowHeight() - FOOT_ROW_GAP); }, [card, corner, h]);
  useEffect(() => () => said.current?.(null), []);
  // (T2004) beside the map: an open key takes the place of the days, and what is longer than the panel scrolls over the line of buttons
  if (useSidePanel())
    return (
      <ScrollView key={card ? "key" : "body"} testID="side-panel" style={{ flex: 1 }}>
        {card ? <>{fault}<View style={{ padding: FOOT_EDGE }}>{card}</View></> : children}
      </ScrollView>
    );
  return (
    <View pointerEvents="box-none" style={desktop && (card || children) ? { paddingBottom: creditsRowHeight() } : undefined}
          onLayout={(e) => { setW(Math.round(e.nativeEvent.layout.width)); setH(Math.round(e.nativeEvent.layout.height)); }}>
      {card && corner && (
        <View testID="foot-over" pointerEvents="box-none"
              style={{ position: "absolute", right: FOOT_EDGE, bottom: creditsRowHeight() + FOOT_ROW_GAP, zIndex: 1,
                       ...(low ? { width: DESK_KEY_WIDTH } : besideWidth !== undefined ? { width: Math.min(DESK_KEY_WIDTH, Math.floor(besideRoom)) } : null),
                       alignItems: besideWidth !== undefined ? "stretch" : "flex-end" }}>
          {card}
        </View>
      )}
      {card && !corner && (
        <View testID="foot-over" pointerEvents="box-none" style={{ paddingHorizontal: FOOT_EDGE, paddingBottom: FOOT_ROW_GAP, alignItems: desktop ? "flex-end" : "flex-start" }}
              onLayout={(e) => room.onOver?.(Math.round(e.nativeEvent.layout.height))}>
          {card}
        </View>
      )}
      {folds ? fault : children ? <View pointerEvents="box-none" onLayout={(e) => { const b = Math.round(e.nativeEvent.layout.height); setBodyH(b); room.onBody?.(b); }}>{children}</View> : null}
    </View>
  );
}
/** (T2023) the least an open key may show over the centred card: the four lines of the Runs map's own colours */
export const DESK_KEY_OVER = 160;
/** (T2023) would a key over a card `cardH` high show less than that? `overBar`: `KeyRoom`'s. Not measured yet: no. */
export const keyHasNoRoomOver = (overBar: number | undefined, cardH: number): boolean =>
  overBar !== undefined && cardH > 0 && overBar - cardH - creditsRowHeight() - FOOT_ROW_GAP < DESK_KEY_OVER;
/** (T1655) a desktop's open key: at most this wide (its rows wrap) */
export const DESK_KEY_WIDTH = 320;
/** (T1655) the narrowest it may stand beside the centred card; narrower room, it stands over the card */
export const DESK_KEY_LEAST = 260;
/** (T1655) the room for the key beside a centred card `cardW` wide in a foot `footW` wide: the card's right half, a gap and the edge less */
export const deskKeyBeside = (footW: number, cardW: number): number => footW / 2 - Math.min(cardW, footW) / 2 - FOOT_ROW_GAP - FOOT_EDGE;
