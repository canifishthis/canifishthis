/**
 * (T1189: the chip is a cell of the floating line, `FootLine`; the card stands over the line; the open state is `useMapKey`'s.)
 * (T1211, owner 2026-11-26: "Floating \"Map key\" over the map, near the bottom") THE MAP TAB'S KEY, FLOATING. No bar under
 * the map: a chip near the map's bottom-left corner, the map showing round it, holding the three colours a reader decides by
 * as samples and the words "Map key". A press opens the whole key in a card above the chip (every entry, the same words,
 * swatches and isolate-on-tap as the bar had); a second press closes it. Prototyped and measured in T1200 (round 3: the bar
 * hid 66 px of map at 412 wide; the chip hides none of the map's height, 758 px of 915 shown against 692).
 *
 * WHERE IT SITS. It is the Shell's map foot (`map-foot`), so the scale bar and the attribution, which sit above the foot's
 * height (T275), are never under it, and the card never reaches the rail: its width stops `RAIL_CLEAR` short of the right
 * edge. The chip is at least 44 x 44 (a thumb's target) and is named aloud with what a press does (`MAP_KEY.chip`). Its
 * word is one line and grows with the system text up to `LABEL_SCALE` (type.ts, T1201): the chip has no fixed width, so it
 * grows round its word, never cuts it.
 *
 * A CLASS SHOWN ALONE IS NEVER HIDDEN (T377's isolate, the review of T1211). A tap on an entry greys every other class on
 * the map; with the key closed nothing else on screen would say why. So the chip itself says it, open or closed: the one
 * class's sample and "Showing: <class>" (a prefix: "<class> only" read as a rule), with "Show all" beside it, one tap
 * to every class again. Closing the key KEEPS the class alone: the isolate exists to look at the map, which the open
 * card partly covers, so clearing it on close would make it useless on a phone; the chip's words keep it honest.
 * (T2120, ui-g-map 1) WHILE THE KEY IS OPEN IT DOES NOT MOVE: "Showing: …" and "Show all" beside the chip made the bar a second row, the
 * card over it jumped 44 px up, and a second tap in the same place chose another class. So "Show all" stands inside the open key,
 * its place always kept (faded with nothing to undo), and the bar's row comes only once the key is closed.
 *
 * CLOSING. A second press on the chip, the one back (Android's back, the browser's: `useBackLayer`, app/BACK.md), or a tap
 * on the map (`noteMapTap`, called by the map's own tap: a tap anywhere on the map, never only inside the foot, which on
 * Android cannot be hit outside its own bounds).
 */
import { useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { KEY_WORD_MIN_WIDTH, MAP_KEY } from "@app/core";
import { tabsAsRail, useBackLayer, useLayoutClass } from "@app/ui";
import { useHeldStep } from "../heldMap";
import { useCoachTarget } from "../CoachMarks";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { LegendRows } from "../Chrome";
import { LABEL_PROPS, LEGEND_TEXT, TYPE } from "../type";
import { MAP_EDGE, SPACE, type Palette } from "../theme";
import { MIN_HIT } from "../regs/hit";
import { TAB_MARK } from "../PickRows";
import { useAreaWidth, useSidePanel } from "../sidePanel";
import { DESK_KEY_WIDTH, KeyRoomContext, useKeyMax } from "./FootLine";

/** room kept clear at the right for the map's rail (locate, layers, Trout | Salmon), px */
export const RAIL_CLEAR = 76;
/** the chip's least height and width: a thumb's target */
export const KEY_TARGET = 44;
/**
 * (T1408, owner 2026-12-04 "key with hamburger icon with different colors ... brutalist is simple consistent on a grid") THE CHIP'S ICON: three
 * bars (a hamburger), one per lead colour, 20 x 4 px on a 3 px gap: 18 px tall, so the chip is the picker's 44 px cell and 44 wide.
 */
export const KEY_BAR = { w: 20, h: 4, gap: 3 } as const;
/**
 * (T1408, owner 2026-12-04 "A: same 3 colours on every map") THE ONE SET OF BARS, on every map and tab: palette `ink`, `accent` and `live`. Chosen
 * because none is a rules, flow or temperature colour (no orange or red, which mean rules; no flow-ramp blue/brown), the three differ in hue and
 * in weight (a near-black or near-white, a violet, a teal or cyan) so they stay apart in light, dark and for colour-blind readers, and each holds
 * its contrast on the card in both themes.
 */
export const keyBarColours = (palette: Palette): readonly [string, string, string] => [palette.ink, palette.accent, palette.live];
/**
 * (T1655, owner 2026-12-19 "for desktop map. could we not have key being skinnier on desktop then ?") A DESKTOP'S OPEN KEY IS A NARROW
 * COLUMN at the bottom right: at most 320 px wide (its rows wrap), so it stands clear of the day tiles and the map's middle.
 */
/** (T1212, option A "Tidy") the chip's edge: `MAP_EDGE` (16 px, owner T1401 Q1), the search field's, the rail's and the ©'s */
const KEY_EDGE = MAP_EDGE;

/** (T1211) a tap on the map: the open key closes (the map's tap still does what it does) */
const mapTapped = new Set<() => void>();
export function noteMapTap(): void { for (const f of [...mapTapped]) f(); }

/**
 * The key's open state: a second press closes it, as do the one back and a tap on the map (`noteMapTap`).
 * (T1189 review, PROPOSAL "desktop keeps today's open key") ON A DESKTOP the key is OPEN by default, as main's always-visible key is
 * (`desktop`: the chip may still close and reopen it); there it is no overlay, so the one back and a tap on the map leave it be. On a
 * phone or a tablet it starts closed and is the transient card it was. The default is read when the foot mounts.
 */
export function useMapKey(desktop = false, low = false): { open: boolean; toggle: () => void } {
  const held = useHeldStep() !== null;   // (T1386) a held map has no key
  // (T2023) until a press says otherwise, a desktop's key is open where it has room (`KeyOver`'s `onLow`)
  const [chosen, setChosen] = useState<boolean | null>(null);
  const open = chosen ?? (desktop && !low);
  const close = useCallback(() => setChosen(false), []);
  useBackLayer(open && !desktop, close);
  useEffect(() => {
    if (!open || desktop) return;
    mapTapped.add(close);
    return () => { mapTapped.delete(close); };
  }, [open, desktop, close]);
  return { open: open && !held, toggle: () => setChosen(!open) };
}

/** What a class shown alone says on the chip (T377): its key words and colour; null while every class is drawn. */
export type KeyIsolated = { label: string; colour: string } | null;

/**
 * The opened key: every entry, in a card over the line (never past the rail's room at the right). (T1431) The map's row (the
 * credits, the scale, Esri's badge) stands over the whole foot, this card included, so the card never covers a credit.
 */
export function MapKeyCard({ palette, rows = [], groups, lines, showAll }: {
  palette: Palette;
  /** the opened key's rows (`LegendRows`): the colours a reader decides by first, then the rest, as the bar had them */
  rows?: readonly (readonly ReactNode[])[];
  /** (T1401) `LegendRow` groups for the quantity or colouring shown (Conditions, Info: `ConditionsKeyGroups`, `RunsKeyGroups`, `DepthKeyGroups`) */
  groups?: ReactNode;
  /** under the rows: the map's other marks (the region boundary, the fish obstacles while on), not regulations classes */
  lines?: ReactNode;
  /** (T2120) a key whose classes are tappable: every class again, `on` while one is shown alone. Its row is always there, so the rows never move */
  showAll?: { on: boolean; press: () => void };
}) {
  const { width } = useWindowDimensions();
  const desktop = tabsAsRail(useLayoutClass()), side = useSidePanel();
  // (T1532) the foot's room for the card (`keyCardMax`): past it the card keeps its frame and scrolls inside, so the words stay whole
  // and the credits row over it stays under the top controls
  const max = useKeyMax();
  // (T2027) a small map gives the open key the room it needs
  const { onNeed } = useContext(KeyRoomContext);
  useEffect(() => (onNeed ? () => onNeed(null) : undefined), [onNeed]);
  const body = (
    <>
      {rows.length > 0 && <LegendRows rows={rows.filter((r) => r.length > 0)} />}
      {groups}
      {lines != null && <View testID="map-key-lines" style={{ rowGap: 6 }}>{lines}</View>}
    </>
  );
  const foot = showAll && (
    <Pressable testID="map-key-show-all" accessibilityRole="button" accessibilityLabel={MAP_KEY.chip.showAll} accessibilityHint={MAP_KEY.chip.showAllHint}
               disabled={!showAll.on} aria-disabled={!showAll.on} onPress={showAll.press}
               style={{ minHeight: MIN_HIT, flexShrink: 0, justifyContent: "center", paddingHorizontal: SPACE.s3, borderTopWidth: 1, borderTopColor: palette.line, opacity: showAll.on ? 1 : 0.45 }}>
      <Text {...LABEL_PROPS} style={{ ...TYPE.small, fontSize: LEGEND_TEXT - 1, lineHeight: 20, color: showAll.on ? palette.accent : palette.sub }}>{MAP_KEY.chip.showAll}</Text>
    </Pressable>
  );
  const frame = { backgroundColor: palette.card, borderWidth: 1, borderColor: palette.line, borderRadius: palette.r.box,
                  maxWidth: side ? undefined : desktop ? DESK_KEY_WIDTH : Math.max(200, width - RAIL_CLEAR - KEY_EDGE), ...palette.lift } as const;
  if (max === undefined) {
    return <View testID="map-key-card" accessibilityLabel={MAP_KEY.chip.label} style={frame}><View style={{ padding: SPACE.s3, rowGap: SPACE.s2 }}>{body}</View>{foot}</View>;
  }
  return (
    <View testID="map-key-card" accessibilityLabel={MAP_KEY.chip.label} style={{ ...frame, maxHeight: max }}>
      <FadedScroll palette={palette} onContentSizeChange={onNeed ? (_w, h) => onNeed(Math.ceil(h) + 2 * frame.borderWidth + (foot ? KEY_TARGET : 0)) : undefined} contentContainerStyle={{ padding: SPACE.s3, rowGap: SPACE.s2 }}>
        {body}
      </FadedScroll>
      {foot}
    </View>
  );
}

/** (T2122) the fade's steps down to the card's edge: the card's own colour over the last line, thicker and thicker */
const FADE = [0.25, 0.5, 0.75, 0.9] as const;

/** (T2122) whether a line or more stands below what the card shows, `at` px down its rows */
export const moreBelow = (rows: number, seen: number, at: number): boolean => seen > 0 && rows - seen - at > SPACE.s3;

/** (T2122, the owner's yes to ui-g-tidy 2026-12-28) The card's rows, scrolling: while more stands below, the last line fades, which says so. */
function FadedScroll({ palette, onContentSizeChange, contentContainerStyle, children }: {
  palette: Palette; children: ReactNode; onContentSizeChange?: (w: number, h: number) => void; contentContainerStyle: object;
}) {
  const [all, setAll] = useState(0), [seen, setSeen] = useState(0), [at, setAt] = useState(0);
  return (
    <View style={{ flexShrink: 1 }}>
      <ScrollView testID="map-key-scroll" scrollEventThrottle={32} onScroll={(e) => setAt(e.nativeEvent.contentOffset.y)}
                  onLayout={(e) => setSeen(e.nativeEvent.layout.height)} onContentSizeChange={(w, h) => { setAll(h); onContentSizeChange?.(w, h); }}
                  style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={contentContainerStyle}>
        {children}
      </ScrollView>
      {moreBelow(all, seen, at) && (
        <View testID="map-key-more" aria-hidden pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
          {FADE.map((opacity) => <View key={opacity} style={{ height: SPACE.s2, backgroundColor: palette.card, opacity }} />)}
        </View>
      )}
    </View>
  );
}

/** The chip's three bars; the tour's card draws them too where the chip has no word (T2102). */
export function KeyBars({ colours, testID }: { colours: readonly string[]; testID?: string }) {
  return (
    <View testID={testID} aria-hidden style={{ rowGap: KEY_BAR.gap }}>
      {colours.map((c, i) => <View key={i} style={{ width: KEY_BAR.w, height: KEY_BAR.h, backgroundColor: c }} />)}
    </View>
  );
}

/** The key's chip (and, while it is closed and a class is shown alone, "Show all" beside it): the cells the floating line holds. */
export function MapKeyChip({ palette, open, onToggle, isolated: alone = null, onShowAll, lead }: {
  /** (T1498, owner 2026-12-10 "B") the map's own lead colours (three), the bars' colours: the key says the colours of the map shown now (`keyLead.ts`); absent: `keyBarColours` */
  lead?: readonly string[];
  palette: Palette;
  open: boolean; onToggle: () => void;
  /** (T377) the class shown alone on the map, its key words and colour; null while every class is drawn */
  isolated?: KeyIsolated;
  /** every class again (the isolate cleared) */
  onShowAll?: () => void;
}) {
  const held = useHeldStep() !== null;
  const ring = useCoachTarget("key");   // (T2102) the tour's colours card points at it
  const isolated = open ? null : alone;   // (T2120) the open key says it itself
  const colours = lead?.length === 3 ? lead : keyBarColours(palette);
  // (T1498) the word "Key" beside the bars, in ink (never the accent), from a 360 px window up; under it the bars stand alone (the word would wrap the picker)
  const area = useAreaWidth(), wide = useSidePanel() || area >= KEY_WORD_MIN_WIDTH;   // (T2105) the panel beside the map has room for the word
  // (T2007) in the bar it is a cell beside the tabs, lit along its top while open; on a desktop it stays a button on the map
  const docked = !tabsAsRail(useLayoutClass());
  // open reads as ON: a thick accent frame (the picker's on colour; a fill would hide bars of the key's own colours)
  const ink = isolated ? palette.ink : palette.accent;
  // (T1386) the owner's Mapbox switch holds the map: the paused card is drawn, and it hides the Key
  if (held) return null;
  return (
    <>
      <Pressable ref={ring} testID="map-key-chip" accessibilityRole="button"
                 accessibilityLabel={isolated ? MAP_KEY.chip.showingAloud(isolated.label) : MAP_KEY.chip.chipLabel}
                 accessibilityHint={open ? MAP_KEY.chip.hintClose : MAP_KEY.chip.hintOpen} aria-expanded={open}
                 onPress={onToggle}
                 style={{ minHeight: KEY_TARGET, minWidth: KEY_TARGET, flexDirection: "row", alignItems: "center", justifyContent: "center", columnGap: 6, backgroundColor: palette.card,
                          ...(docked ? { paddingLeft: MAP_EDGE, paddingRight: SPACE.s3, borderTopWidth: TAB_MARK, borderTopColor: open ? palette.accent : palette.card, borderRightWidth: 1, borderRightColor: palette.line2 }
                                     : { paddingHorizontal: open ? 8 : 10, borderWidth: open ? 3 : 1, borderColor: open ? palette.accent : palette.line2, ...palette.lift }) }}>
        <KeyBars colours={colours} testID="map-key-bars" />
        {wide && !isolated && (
          <Text testID="map-key-name" {...LABEL_PROPS} style={{ ...TYPE.small, fontSize: LEGEND_TEXT - 1, lineHeight: 20, color: palette.ink, fontWeight: "600" }}>
            {MAP_KEY.chip.chipLabel}
          </Text>
        )}
        {isolated && (
          <Text testID="map-key-word" {...LABEL_PROPS} style={{ ...TYPE.small, fontSize: LEGEND_TEXT - 1, lineHeight: 20, color: ink }}>
            {MAP_KEY.chip.showing(isolated.label)}
          </Text>
        )}
      </Pressable>
      {isolated && onShowAll && (
        <Pressable testID="map-key-show-all" accessibilityRole="button" accessibilityLabel={MAP_KEY.chip.showAll}
                   accessibilityHint={MAP_KEY.chip.showAllHint} onPress={onShowAll}
                   style={{ minHeight: KEY_TARGET, minWidth: KEY_TARGET, justifyContent: "center", paddingHorizontal: 14, backgroundColor: palette.card,
                            ...(docked ? { borderRightWidth: 1, borderRightColor: palette.line2 } : { borderWidth: 1, borderColor: palette.accent, ...palette.lift }) }}>
          <Text {...LABEL_PROPS} style={{ ...TYPE.small, fontSize: LEGEND_TEXT - 1, lineHeight: 20, color: palette.accent }}>
            {MAP_KEY.chip.showAll}
          </Text>
        </Pressable>
      )}
    </>
  );
}
