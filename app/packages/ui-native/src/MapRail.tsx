/**
 * THE MAP RAIL (owner 2026-10-21, after Fish Washington's side stack): the browse maps' own buttons, stacked on the
 * right — Layers ALONE since T48 (owner 2026-10-22: Spots went back to the bottom bar as a tab; one place for each
 * kind of thing). A stack of one keeps the rail's shape, so a later map tool joins it without a new place. One card
 * column, a hairline between buttons, the lift; square, like everything here. Its icon is the app's one set (`icons.tsx`).
 *
 * Under MapLibre's zoom stack on a wide web window (top-right, `@app/map` controls.css); at the top, level with the day
 * chip, on a phone, where the map has none (T1212). An icon alone is a guess, so every button says its name aloud; the words are `@app/core` `MAP_RAIL`.
 */
import { MAP_RAIL, MY_LOCATION, ZOOM_BUTTONS_WORDS } from "@app/core";
import { MAP_GEOMETRY, requestMapZoom } from "@app/map";
import { useContext, useEffect, useRef } from "react";
import { Platform, View, type HostInstance } from "react-native";
import type { ReactNode } from "react";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { LoadingState, useDelayedShow } from "./LoadingState";
import { Icon } from "./icons";
import { TYPE } from "./type";
import { MAP_EDGE, type Palette } from "./theme";
import { hitProps } from "./regs/hit";
import { TOP_BAR } from "./barParts";
import { useLowWindow } from "./lowWindow";
import { useCoachRefs } from "./CoachMarks";
import { useZoomButtonsSetting, useWindowClass, type LayoutClass } from "@app/ui";
import { OpenSettings, refusalSaid } from "./OpenSettings";
import { MapTopContext } from "./shell/FootLine";

/** One button of the stack: 44 px square (T258, owner 2026-10-29: grown from 40 so the web reaches the 44 target as drawn). */
const SIZE = 44;
/** (N1) the rail's icon: 20 px, the bar's size, so Layers and the tabs are one set at one weight. */
const RAIL_ICON = 20;
/**
 * (T1212, owner 2026-11-26: "definitely drop +/-"; option A "Tidy") THE + / − ARE FOR WIDE WINDOWS ONLY. The web map draws
 * MapLibre's zoom stack on a tablet or desktop window (`MapProps.zoomButtons`); on a phone-wide window it draws none, as the
 * phone app's map never did. A phone zooms by pinch and double tap (`MAP_GESTURES`).
 */
export function zoomButtonsShown(layout: LayoutClass): boolean {
  return layout !== "phone";
}
/**
 * How far under the map's top bar (`top`) the rail starts: 8 px, level with the day chip in the left corner (both 44 px:
 * one line, T1212), unless the web's zoom stack is above it, when it starts clear of it: the stack 8 px in (controls.css), two
 * `SIZE` buttons in a 1 px frame with a 1 px hairline, then the corner's 8 px gap (`RAIL_BELOW_ZOOM`).
 */
export const RAIL_BELOW = 8;
export const RAIL_BELOW_ZOOM = RAIL_BELOW + (2 + 2 * SIZE + 1) + MAP_GEOMETRY.cornerGap;
/** (T1687) Its width as a row of two, and the gap before it: what the search field leaves free in a low window. */
export const RAIL_ROW = 2 * SIZE + 3 + MAP_GEOMETRY.cornerGap;
/** Its right edge: `MAP_EDGE` (16 px), the search field's edge; under the zoom stack, that stack's (controls.css: the same 16 px). */
export const RAIL_RIGHT = MAP_EDGE;
export const RAIL_RIGHT_ZOOM = MAP_EDGE;

/**
 * (T1564) WHERE THE RAIL'S BOXES STAND, dp from the map's top, for the phone's column of `n` one-button cards (a card's own 1 px frame,
 * its 1 px hairlines): the cards, then `below` (a 44 px button under the last card, `cornerGap` apart). The credits "i" stands at the
 * foot, so these never meet it on a map taller than `top` + the stack.
 */
export function railBoxes(top: number, n: number): { cards: { top: number; bottom: number }; below: { top: number; bottom: number } } {
  const cardTop = top + RAIL_BELOW;
  const cardBottom = cardTop + 2 + n * SIZE + Math.max(n - 1, 0);
  const belowTop = cardBottom + MAP_GEOMETRY.cornerGap;
  return { cards: { top: cardTop, bottom: cardBottom }, below: { top: belowTop, bottom: belowTop + SIZE } };
}

/** (T2000, owner 2026-12-25: "when finding location the bullseye on map should have loading icon") px: the fish's circle in the button, and the bullseye inside it */
const FINDING = { fish: 42, icon: 14 } as const;

export function MapRail({ palette, onLayers, top = 0, me, below, onBox }: {
  /** (T2120) told where the buttons stand over the map: a mark's label keeps clear of them */
  onBox?: (b: { left: number; top: number; right: number; bottom: number }) => void;
  /** (T1564) a node that stands last in the column, under the cards: the column's own gap, whatever stands above it */
  below?: ReactNode;
  palette: Palette;
  /** (T48) the bottom edge of the bar over the map (the search field), in px: the rail starts `RAIL_BELOW` under it */
  top?: number;
  /** Absent: no Layers button. Both browse maps pass it (owner 2026-10-22): each opens the sheet with its own entries. */
  onLayers?: () => void;
  /**
   * (T303) My location, above Layers (under the zoom): the dot is `on` once asked, the map `following` it; the line says why
   * it could not be shown. Absent: no button (no location on this platform).
   */
  me?: { on: boolean; following: boolean; busy: boolean; notice: string | null; offered?: boolean; press: () => void; dismiss: () => void } | null;
}) {
  // (T2000) while the phone looks for the place the fish swims round the bullseye, and not for a quick answer (`SPINNER_TIMING`)
  const finding = useDelayedShow(!!me?.busy);
  const buttons = [
    me && { k: "locate",
            label: me.following ? MY_LOCATION.labelFollowing : me.on ? MY_LOCATION.labelOn : MY_LOCATION.label,
            onPress: me.press,
            icon: finding.shown
              ? <View style={{ width: FINDING.fish, height: FINDING.fish, alignItems: "center", justifyContent: "center" }}>
                  <View style={{ position: "absolute" }}><LoadingState palette={palette} size={FINDING.fish} label={MY_LOCATION.finding} shown /></View>
                  <Icon name="locate" colour={palette.ink} size={FINDING.icon} />
                </View>
              : <Icon name="locate" colour={me.on ? palette.accent : palette.ink} size={RAIL_ICON} />,
            selected: me.following, busy: me.busy },
    onLayers && { k: "layers", label: MAP_RAIL.layersLabel, onPress: onLayers,
                  icon: <Icon name="layers" colour={palette.ink} size={RAIL_ICON} /> },
  ].filter((b): b is Exclude<typeof b, undefined | null> => !!b);
  const coach = useCoachRefs();   // (T293) the walkthrough points at the layers button (`layers`)
  const wide = zoomButtonsShown(useWindowClass());   // (T1630) the window's: a desktop's water map pane is narrower than its class
  // (T1687) in a low window (a phone browser held sideways) the buttons stand side by side, and on a map with the search field
  // beside it (the field leaves them the room, `RAIL_ROW`): the panel at the foot reaches up to the field there
  const low = useLowWindow(), beside = low && top > 0;
  // is the web's zoom stack drawn above the rail? Only the web draws one, and only where `zoomButtonsShown`
  const underZoom = Platform.select({ web: true, default: false }) && wide;
  // (T1214) the "Zoom buttons" switch: + / − at the TOP of the rail on a phone-wide window (wide ones have MapLibre's own stack)
  const column = useRef<HostInstance>(null);
  // (T1532) the rail says its foot to the shell: the map's credits row stays under it (`creditsCeiling`); gone, 0
  const tellTop = useContext(MapTopContext);
  const told = useRef(tellTop);
  told.current = tellTop;
  useEffect(() => () => told.current?.("rail", 0), []);
  /** where the press is in the window: the map under it is the one that zooms (`@app/map` `requestMapZoom`) */
  const zoomBy = (dir: 1 | -1) => column.current?.measureInWindow((x, y, w, h) => { void requestMapZoom(dir, { x: x + w / 2, y: y + h / 2 }); });
  // (T1292) only where the web's own stack is drawn: a phone app on a tablet-wide window has none, so the switch holds there
  const zoomOn = !!useZoomButtonsSetting()?.on && !underZoom;
  if (buttons.length === 0 && !zoomOn) return null;
  return (
    <View ref={column} testID="map-rail-column" pointerEvents="box-none"
          onLayout={(e) => {
            const { x, y, width, height } = e.nativeEvent.layout;
            tellTop?.("rail", Math.ceil(y + height));
            onBox?.({ left: Math.floor(x), top: Math.floor(y), right: Math.ceil(x + width), bottom: Math.ceil(y + height) });
          }}
          style={{ position: "absolute", right: underZoom ? RAIL_RIGHT_ZOOM : RAIL_RIGHT, top: beside ? TOP_BAR.top : top + (underZoom ? RAIL_BELOW_ZOOM : RAIL_BELOW),
                   alignItems: "flex-end", gap: MAP_GEOMETRY.cornerGap }}>
    {zoomOn && (
      <View testID="map-rail-zoom" accessibilityRole="toolbar" accessibilityLabel={ZOOM_BUTTONS_WORDS.label}
            style={{ backgroundColor: palette.card, borderWidth: 1, borderColor: palette.line2, borderRadius: palette.r.box,
                     overflow: "hidden", ...palette.lift }}>
        {([[ZOOM_BUTTONS_WORDS.zoomIn, "+", 1], [ZOOM_BUTTONS_WORDS.zoomOut, "\u2212", -1]] as const).map(([label, glyph, dir]) => (
          <Pressable {...hitProps({ w: SIZE, h: SIZE })} key={dir} testID={`zoom:${dir}`} onPress={() => zoomBy(dir)}
                     accessibilityRole="button" accessibilityLabel={label}
                     style={({ pressed }) => ({ width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center",
                                                backgroundColor: pressed ? palette.tint : palette.card,
                                                borderTopWidth: dir === -1 ? 1 : 0, borderTopColor: palette.line })}>
            <Text importantForAccessibility="no-hide-descendants" aria-hidden style={{ ...TYPE.figure, fontSize: 22, lineHeight: 24, color: palette.ink }}>{glyph}</Text>
          </Pressable>
        ))}
      </View>
    )}
    {buttons.length > 0 && <View accessibilityRole="toolbar" accessibilityLabel={MAP_RAIL.label}
          style={{ backgroundColor: palette.card,
                   borderWidth: 1, borderColor: palette.line2, borderRadius: palette.r.box, overflow: "hidden",
                   flexDirection: low ? "row" : "column", ...palette.lift }}>
      {buttons.map((b, i) => (
        <Pressable {...hitProps({ w: SIZE, h: SIZE })} key={b.k} ref={coach(b.k)} onPress={b.onPress} accessibilityRole="button" accessibilityLabel={b.label}
                   aria-pressed={"selected" in b ? b.selected : undefined} {...("busy" in b ? { "aria-busy": b.busy } : {})}
                   style={({ pressed }) => ({
                     width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center",
                     backgroundColor: pressed || ("selected" in b && b.selected) ? palette.tint : palette.card,
                     [low ? "borderLeftWidth" : "borderTopWidth"]: i === 0 ? 0 : 1, borderColor: palette.line,
                   })}>
          {b.icon}
        </Pressable>
      ))}
    </View>}
    {below}
    {me?.offered && !me.on && !me.busy && !me.notice && (
      // (T982) the open's location ask was dismissed or refused: one line, a card, a tap asks again (refused for good, it says how)
      <Pressable testID="my-location-offer" onPress={me.press} accessibilityRole="button" accessibilityLabel={MY_LOCATION.offer}
                 {...hitProps({ w: 44, h: 44 })}
                 style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 10,
                          backgroundColor: palette.card, borderWidth: 1, borderColor: palette.line2,
                          borderRadius: palette.r.box, ...palette.lift }}>
        <Icon name="locate" colour={palette.accent} size={16} />
        <Text style={{ ...TYPE.small, fontWeight: "600", color: palette.ink }}>{MY_LOCATION.offer}</Text>
      </Pressable>
    )}
    {me?.notice && (
      // why it is not shown, and how to turn it on; a tap on the words puts it away, the button retries. (T2109) "Open Settings" is in the
      // same box, beside the words and not in them: a control inside an alert is one a screen reader cannot reach
      <View testID="my-location-box" style={{ maxWidth: 220, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.line2,
                                              borderRadius: palette.r.box, ...palette.lift }}>
        <Pressable testID="my-location-notice" onPress={me.dismiss} accessibilityRole="alert" style={{ padding: 8 }}>
          <Text style={{ ...TYPE.small, color: palette.ink }}>{refusalSaid(me.notice)}</Text>
        </Pressable>
        <View style={{ paddingHorizontal: 8 }}><OpenSettings palette={palette} line={me.notice} inset={0} /></View>
      </View>
    )}
    </View>
  );
}
