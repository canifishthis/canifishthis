/**
 * (T2197, jasij 2027-01-02 "the key is now in a different location on all tabs") ONE CARD AT THE FOOT OF EVERY MAP (Rules, Conditions, Facts): what there is to
 * choose, and as its last row the map's colours with "Key" in the bottom right corner, the same button in the same place on all three.
 *
 * WHAT IS OPENED IS A SMALL POPUP OVER ITS OWN BUTTON ("this is better then wide"): the key over the key's row, a list over the row that opened it (`above`).
 * It is laid out IN the foot, its lower part over the card, never hung out of it: Android gives a drag only to a view inside its parents' bounds.
 * NO HEIGHT FOLLOWS ANOTHER ROUND: the popup's most comes from the map's controls and the card's own rows (`overBar`, `rest`, `bar`), none of which the popup
 * changes, and what it adds to the foot is told as it is laid out (`onOver`). Told a render later, the two never agreed and the iPhone closed the app.
 * Beside the map (`useSidePanel`) what is opened takes the place of the rest, over the key's row, which stays in sight.
 */
import { MAP_KEY, SHEET_WORDS } from "@app/core";
import { creditsRowHeight } from "@app/map";
import { tabsAsRail, useLayoutClass } from "@app/ui";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { Chevron } from "../Chevron";
import { useCoachTarget } from "../CoachMarks";
import { useHeldStep } from "../heldMap";
import { Icon } from "../icons";
import { Pressable } from "../Pressable";
import { MIN_HIT, hitProps } from "../regs/hit";
import { SIDE_PANEL, useSidePanel } from "../sidePanel";
import { Text } from "../Text";
import { useCappedScale, useScaleUpTo } from "../textScale";
import { MAP_EDGE, SPACE, type Palette } from "../theme";
import { LABEL_PROPS, LABEL_SCALE, TYPE, typeAt } from "../type";
import { FadedScroll } from "./FadedScroll";
import { FOOT_ROW_GAP, KeyRoomContext } from "./mapRoom";

/** the card on a desktop, where it floats at the map's bottom left; the popup; the card's line; its edge on a phone */
const CARD_WIDTH = 400, POPUP_WIDTH = 276, EDGE = 1.5, SIDE = FOOT_ROW_GAP + 2;
/** the popup's most while the map is not measured yet */
const UNMEASURED = 320;
/** under this height the popup's own foot scrolls with its rows, which would have no room left */
const LOW = 220;
/** the corner button: the same box on every map */
const CORNER = { w: 76, narrow: 66, h: 56 } as const;

export interface MapCardPopup {
  /** its heading, with the cross */
  readonly title: string;
  readonly onShut: () => void;
  readonly body: ReactNode;
  /** as wide as the card and with no heading, for a list whose own row shuts it */
  readonly list?: boolean;
  /** the height of the card's rows, over the key's row, that stay in sight under it */
  readonly above?: number;
  /** stays in sight under what scrolls */
  readonly foot?: ReactNode;
}

export function MapCard({ palette, testID, children, bar, popup }: { palette: Palette; testID: string; children?: ReactNode; /** the key's row */ bar?: ReactNode; popup?: MapCardPopup | null }) {
  const desktop = tabsAsRail(useLayoutClass()), side = useSidePanel(), room = useContext(KeyRoomContext), scale = Math.max(1, useCappedScale());
  const told = useRef(room), [restH, setRest] = useState(0), [barH, setBar] = useState(0), open = !!popup;
  told.current = room;
  useEffect(() => { if (!open) told.current.onOver?.(null); }, [open]);
  useEffect(() => () => told.current.onOver?.(null), []);
  const under = desktop ? creditsRowHeight() + FOOT_ROW_GAP : SIDE, above = popup?.above ?? 0, covers = Math.max(0, restH + EDGE - above);
  const over = popup?.list ? room.overBar : room.overKey;
  const most = over === undefined ? UNMEASURED : Math.max(2 * MIN_HIT, Math.floor(over + creditsRowHeight() - under - EDGE - barH - above));
  const frame = { backgroundColor: palette.card, borderWidth: EDGE, borderColor: palette.ink, borderRadius: palette.r.box, ...palette.lift } as const;

  const head = popup && (side || !popup.list) && (
    <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: SPACE.s3, borderBottomWidth: 1, borderBottomColor: palette.line }}>
      <Text accessibilityRole="header" style={{ ...TYPE.name, color: palette.ink, flex: 1 }}>{popup.title}</Text>
      <Pressable testID="map-popup-close" accessibilityRole="button" accessibilityLabel={SHEET_WORDS.close} onPress={popup.onShut} style={{ width: MIN_HIT, height: MIN_HIT, alignItems: "center", justifyContent: "center" }}>
        <Icon name="close" colour={palette.ink} size={20} />
      </Pressable>
    </View>
  );
  const barRow = bar && <View onLayout={(e) => setBar(Math.round(e.nativeEvent.layout.height))} style={{ borderTopWidth: 1, borderTopColor: palette.line }}>{bar}</View>;
  if (side)
    return (
      <View testID={testID} style={{ flex: 1 }}>
        <ScrollView key={open ? "popup" : "card"} testID="side-panel" style={{ flex: 1 }}>{popup ? <>{head}{popup.body}{popup.foot}</> : children}</ScrollView>
        {barRow}
      </View>
    );
  return (
    <View pointerEvents="box-none" style={{ paddingHorizontal: desktop ? MAP_EDGE : SIDE, paddingBottom: under, alignItems: desktop ? "flex-start" : undefined }}>
      <View pointerEvents="box-none" style={{ width: desktop ? CARD_WIDTH : undefined, maxWidth: "100%" }}>
        {popup && (
          <View testID="map-popup-room" pointerEvents="box-none" onLayout={(e) => told.current.onOver?.(Math.round(e.nativeEvent.layout.height) - Math.round(covers))}
                style={{ zIndex: 1, minHeight: Math.round(covers), marginBottom: -Math.round(covers), justifyContent: "flex-end", alignItems: popup.list ? "stretch" : "flex-end" }}>
            <View testID="map-popup" style={{ ...frame, maxHeight: most, width: popup.list ? undefined : Math.round(POPUP_WIDTH * scale), maxWidth: "100%" }}>
              {head}
              <FadedScroll palette={palette}>{popup.body}{most < LOW && popup.foot}</FadedScroll>
              {most >= LOW && popup.foot}
            </View>
          </View>
        )}
        <View testID={testID} style={frame} onLayout={(e) => told.current.onBody?.(Math.round(e.nativeEvent.layout.height) + under)}>
          <View onLayout={(e) => setRest(Math.round(e.nativeEvent.layout.height))}>{children}</View>
          {barRow}
        </View>
      </View>
    </View>
  );
}

const cornerWidth = (scale: number) => Math.round((scale > 1.2 ? CORNER.narrow : CORNER.w) * Math.max(1, scale));

/** (T2197) what the corner's button takes at the map's foot on a phone: what lies over the card for a while (the location message) ends above it */
export const useKeyCornerRoom = (): number => Math.round(CORNER.h * useScaleUpTo(LABEL_SCALE) + SIDE + 2 * EDGE);

/** "Key", in the corner of every map's card */
function KeyCorner({ palette, open, toggle, said }: { palette: Palette; open: boolean; toggle: () => void; said?: string }) {
  const scale = useScaleUpTo(LABEL_SCALE), ring = useCoachTarget("key"), held = useHeldStep() !== null;   // (T2102) the tour's colours card points at it
  if (held) return null;   // (T1386) the paused map has no key
  return (
    <Pressable ref={ring} testID="map-key-chip" accessibilityRole="button" accessibilityLabel={said ?? MAP_KEY.chip.chipLabel} accessibilityHint={open ? MAP_KEY.chip.hintClose : MAP_KEY.chip.hintOpen}
               aria-expanded={open} onPress={toggle} {...hitProps({ w: CORNER.narrow, h: CORNER.h })}
               style={{ alignSelf: "flex-end", width: cornerWidth(scale), height: Math.round(CORNER.h * Math.max(1, scale)), flexDirection: "row", alignItems: "center", justifyContent: "center", gap: SPACE.s1,
                        borderLeftWidth: 1, borderLeftColor: palette.line, backgroundColor: open ? palette.card : palette.wash }}>
      <Text {...LABEL_PROPS} style={{ ...TYPE.bodyStrong, color: palette.ink }}>{MAP_KEY.chip.chipLabel}</Text>
      <Chevron kind="up-key" open={open} colour={palette.accent} size={16} />
    </Pressable>
  );
}

export interface KeyPart { readonly colour: string; readonly word?: string; readonly flex?: number; readonly dashed?: boolean; /** (T2211) a thin edge, for a colour too near the card's */ readonly edge?: string }
/** under this width, at its text size, a part is as wide as its words need, so that no word is broken */
const TIGHT = 330;
/** a letter's share of its size as these faces draw it, a little over the measured 0.46 */
const DRAWN_EM = 0.48;
/** the words along the bar; where they do not all fit whole, the first and the last, which still name its two ends */
export function endsThatFit(ends: readonly string[], room: number, size: number): readonly string[] {
  const needs = ends.reduce((sum, w) => sum + w.length * DRAWN_EM * size, (ends.length - 1) * SPACE.s1);
  return needs <= room || ends.length < 3 ? ends : [ends[0]!, ends[ends.length - 1]!];
}
/** (at a larger text size its words stop at a label's, or "Closed" breaks inside: the open key has them in full. Scaled here: Android caps the letters
 * but not their line, and two lines stood far apart) the map's colours as one bar, their words under it (each under its part, or `ends` along it), and the corner */
export function KeyBar({ palette, parts, ends, last, open, toggle, said }: {
  palette: Palette; parts: readonly KeyPart[]; /** words spread along the bar in place of a word a part */ ends?: readonly string[]; /** a colour beside the bar, not on its scale */ last?: KeyPart;
  open: boolean; toggle: () => void; /** what the corner says aloud, where there is more to say than "Key" */ said?: string;
}) {
  const word = { ...TYPE.meta, color: palette.ink } as const, width = useWindowDimensions().width, scale = useScaleUpTo(LABEL_SCALE), tight = width / scale < TIGHT;
  const room = (useSidePanel() ? SIDE_PANEL : Math.min(CARD_WIDTH, width - 2 * SIDE)) - 2 * EDGE - 2 * SPACE.s3 - cornerWidth(scale), along = ends && endsThatFit(ends, room, TYPE.meta.fontSize * scale);
  const share = (p: KeyPart) => (tight && p.word ? Math.max(2 + Math.max(...p.word.split(" ").map((w) => w.length)), Math.ceil(p.word.length / 2)) : p.flex ?? 1);
  return (
    <View testID="map-key-row" style={{ flexDirection: "row", minHeight: CORNER.h }}>
      <View style={{ flex: 1, padding: SPACE.s3, paddingBottom: SPACE.s2, justifyContent: "center", rowGap: SPACE.s1 }}>
        <View testID="map-key-bars" aria-hidden style={{ flexDirection: "row", height: 10 }}>
          {parts.map((p, i) => (
            <View key={i} style={{ flex: share(p), flexDirection: "row", marginLeft: i && parts.length < 8 ? 2 : 0, backgroundColor: p.dashed ? undefined : p.colour }}>
              {p.dashed && [0, 1, 2, 3, 4].map((d) => <View key={d} style={{ flex: 1, marginRight: 4, backgroundColor: p.colour }} />)}
            </View>
          ))}
        </View>
        {along ? <View style={{ flexDirection: "row", justifyContent: "space-between" }}>{along.map((w) => <Text key={w} {...LABEL_PROPS} style={word}>{w}</Text>)}</View>
              : <View style={{ flexDirection: "row" }}>{parts.map((p, i) => <View key={i} style={{ flex: share(p), marginLeft: i ? 2 : 0 }}><Text allowFontScaling={false} style={{ ...typeAt("meta", TYPE.meta.fontSize * scale), color: palette.ink }}>{p.word}</Text></View>)}</View>}
      </View>
      {last && (
        <View style={{ paddingVertical: SPACE.s3, paddingBottom: SPACE.s2, paddingRight: SPACE.s3, justifyContent: "center", rowGap: SPACE.s1 }}>
          <View aria-hidden style={{ height: 10, backgroundColor: last.colour, borderWidth: last.edge ? 1 : 0, borderColor: last.edge }} /><Text {...LABEL_PROPS} style={word}>{last.word}</Text>
        </View>
      )}
      <KeyCorner palette={palette} open={open} toggle={toggle} said={said} />
    </View>
  );
}
