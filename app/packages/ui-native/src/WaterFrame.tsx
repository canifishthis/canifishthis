/**
 * T44 — THE WATER FRAME: the one parent every view of a water (Regulations · Conditions · Map) draws inside, and the
 * only thing that sets the layout they share (owner 2026-10-21: "in desktop switching between regulation and condition
 * tab makes the margin on the left change and everything move … maybe each is a sub component of the main component
 * setting the spacing").
 *
 *   ┌──────────── the window (the frame's background) ────────────┐
 *   │      ┌──── the column: WATER_FRAME.maxWidth, centred ───┐     │
 *   │      │ ‹ Back                       (the header: FaceBar, │     │
 *   │      │ Regulations  Conditions  Map  drawn HERE only)    │     │
 *   │      │ Vedder River          (the name row, `WaterTitle`) │     │
 *   │      │ the view's content — no gutter, width or header    │     │
 *   │      │ of its own (`tools/water-frame.test.ts`)           │     │
 *   │      └────────────────────────────────────────────────────┘     │
 *   └──────────────────────────────────────────────────────────────┘
 *
 * WHAT IT OWNS: the background, the column (its measure and its centring on a wide screen), the header — the back row and
 * the view strip at the gutter, `headerHeight` tall whether or not a back is drawn — and the header's swipe (the
 * Shell's `WaterViewsContext.swipe`: a sideways swipe on the header moves between the views on every view). The swipe
 * moves nothing the views share: the header listens `still`, and every detector in the frame drives the frame's one
 * offset (`SwipeOffsetContext`), which only the view's body follows (its own detector's, or `SwipeFollow` here when
 * the body has none — the Map's canvas). Each view
 * remounts on a switch; the frame is the same element at the same place, so nothing both views draw moves (measured by
 * `tools/water-frame-layout.test.ts` at 390, 768 and 1440).
 *
 * WHAT A VIEW DRAWS: its content, filling the column. The water's name row is `WaterTitle` — under the header, in the
 * frame's `title` slot (Conditions, Map, and the Regulations view's waiting states), or as the first row of the regs
 * header (`RegsHeader`, whose date pill sits in it; no Parts button since T150). Either way the row is the same box at the same
 * place. An inset block is `WaterInset` (the frame's gutter), never a padding of the view's own.
 *
 * THE MAP MAY GO FULL-BLEED (`bleed`, the phone's Map): the canvas takes the window's width under the header; from the tablet
 * breakpoint up (T752) the Map is a split INSIDE the column instead, not full-bleed. The header, the name row
 * and the bar's words (`WaterInset column`) stay on the column. That is the one difference allowed between the views.
 *
 * Safe areas are the app's (`apps/mobile` App.tsx wraps everything in a SafeAreaView); the frame adds none of its own.
 */
import { createContext, useContext, useRef, useState } from "react";
import { LayoutWidthContext, tabsAsRail, twoSides, useLayoutClass, useWindowClass, WindowWidthContext, type TwoSides } from "@app/ui";
import { usePageHeight } from "./lowWindow";
import { Animated, View, type StyleProp, type ViewStyle } from "react-native";
import { Selectable, Text } from "./Text";
import { FaceBar, type Face } from "./Faces";
import { SwipeFollow, SwipeOffsetContext, ViewSwipe, WaterViewsContext } from "./ViewSwipe";
import { useCappedScale } from "./textScale";
import { CAPPED_SCALE, TYPE, labelMinWidth } from "./type";
import { SPACE, WATER_FRAME, type Palette } from "./theme";
import { WithOtherNames } from "./OtherNames";
import { OtherNamesContext } from "./otherNamesContext";
import { NameInBarContext, useNameInBar } from "./nameInBar";
import { WaterWhereContext } from "./waterWhere";
import { useFactsWindowOpen } from "./shell/factsWindow";
import { useWaterPlace, WaterPlaceShownContext } from "./water/waterPlace";
import { usePageName, useSay } from "./useSay";

/** (T2125) A step's water and its part come one after the other: said together, ms. */
const SAY_MS = 150;

/** The column: the frame's measure, centred. */
const COLUMN: ViewStyle = { width: "100%", maxWidth: WATER_FRAME.maxWidth, alignSelf: "center" };

export function WaterFrame({ palette, face, onBack, backLabel, name, title, bleed = false, children }: {
  palette: Palette;
  /** The view in front, for a frame drawn without the Shell's `WaterViewsContext` (a view mounted alone). */
  face: Face;
  /** Back, for a frame drawn alone; in the app the context's back wins (FaceBar). */
  onBack?: () => void;
  backLabel?: string;
  /** The water's name (null while it loads), for the back row below the desktop class (T2144); absent: `title` says it at every width. */
  name?: string | null;
  /** The water's name row (`WaterTitle`) for a view that does not draw it as part of its own header. */
  title?: React.ReactNode;
  /** The content takes the window's width, not the column's (the Map view's canvas). */
  bleed?: boolean;
  children: React.ReactNode;
}) {
  const views = useContext(WaterViewsContext);
  const swipe = views?.swipe ?? null;
  // the frame's one swipe offset: the header's detector and the body's both write it; only the body follows it
  const offset = useRef(new Animated.Value(0)).current;
  // (T1506) the Facts map slot is a window onto the browse map under this page: the frame lays no ground of its own over it
  // (the header and the facts' scroll keep theirs) and lets touches in the slot through to that map
  // (T1629) only the Facts view's frame: another view's frame, drawn in the render that leaves Facts, still saw the slot standing (it goes
  // in that commit's cleanup) and was see-through for a frame or two, the browse map showing through it (from the Mac lane's reference)
  const win = useFactsWindowOpen() && face === "info";
  const through = win ? ({ pointerEvents: "box-none" } as const) : {};
  // (T1554, owner 2026-12-13 "A, tint always") the Rules page's whole stuck header is one `tint` ground: this block (back row, view strip, name row) and the
  // regs header under it (RegsScreen) take the same one
  // (T1607 item 6, owner 2026-12-16 "color header on all tabs" on the phone app and the mobile web, "not desktop webapp") the tint is on EVERY tab
  // of a water below the desktop class (the same look in the app and the mobile web); a desktop's header is plain
  // (T1630) a desktop window's, also when this frame is a pane narrower than the desktop class
  const desktop = tabsAsRail(useWindowClass());
  const ground = desktop ? (win ? palette.card : undefined) : palette.tint;
  // (T2144, owner 2026-12-29, ui-late-top "B: Name beside Back") a phone and a tablet have the name in the back row, on every tab; a desktop its own row
  const inBar = !desktop && name !== undefined && !!(views ? views.onBack || views.close : onBack);
  const header = (
    <View testID="water-frame-header" style={ground ? { backgroundColor: ground } : undefined}>
      <View style={{ paddingHorizontal: WATER_FRAME.gutter, paddingTop: WATER_FRAME.headerTop,
                     paddingBottom: WATER_FRAME.headerBottom, minHeight: views?.views.length === 0 ? 0 : WATER_FRAME.headerHeight }}>
        <FaceBar palette={palette} face={face} onFace={() => {}} onBack={onBack} backLabel={backLabel}
                 title={inBar ? <BarName name={name} palette={palette} /> : undefined} />
      </View>
      {title}
    </View>
  );
  const head = swipe ? <ViewSwipe swipe={swipe} fill={false} still testId="view-swipe-header">{header}</ViewSwipe> : header;
  // a body with no detector of its own (Map) still follows a drag on the header
  // (T342) a water's views are panes: their reading text copies with the phone's own long-press (the Map view opts out)
  const body = <Selectable>{swipe && !views?.bodySwipe ? <SwipeFollow>{children}</SwipeFollow> : children}</Selectable>;
  return (
    <SwipeOffsetContext.Provider value={offset}><NameInBarContext.Provider value={inBar}>
      <View testID="water-frame" {...through} style={{ flex: 1, backgroundColor: win ? undefined : palette.card }}>
        {bleed ? (
          <>
            <View style={COLUMN}>{head}</View>
            <View testID="water-frame-body" {...through} style={{ flex: 1 }}>{body}</View>
          </>
        ) : (
          <View {...through} style={[COLUMN, { flex: 1 }]}>
            {head}
            <View testID="water-frame-body" {...through} style={{ flex: 1 }}>{body}</View>
          </View>
        )}
      </View>
    </NameInBarContext.Provider></SwipeOffsetContext.Provider>
  );
}

/**
 * (T2144) THE NAME IN THE BACK ROW: one line, a second where a long name needs it (and one more at the phone's larger text), its other names' press
 * beside it. A name these lines still cut is shown whole by a press on it, and cut again by the next; a screen reader always has it whole.
 */
function BarName({ name, palette }: { name: string | null; palette: Palette }) {
  const scale = useCappedScale(), lines = Math.ceil(scale) + 1;
  const [room, setRoom] = useState(0);
  const [whole, setWhole] = useState<string | null>(null);   // the name shown whole: another water's starts cut
  const heading = usePageName(name);
  useSay(name, { after: SAY_MS });
  const long = name !== null && room > 0 && labelMinWidth(name, TYPE.headerName, scale, 0, BAR_LETTER) > room * lines;
  return (
    <View testID="water-title" onLayout={(e) => setRoom(e.nativeEvent.layout.width)} style={{ flex: 1, minWidth: 0, minHeight: Math.max(BAR_ROW, TYPE.headerName.lineHeight * scale), justifyContent: "center" }}>
      {name !== null && (
        <WithOtherNames water={name} palette={palette} room={BAR_ROW} nameLine={TYPE.headerName.lineHeight * scale} linesUnder cuts>
          <Text ref={heading} selectable accessibilityRole="header" numberOfLines={whole === name ? undefined : lines} maxFontSizeMultiplier={CAPPED_SCALE}
                onPress={long ? () => setWhole(whole === name ? null : name) : undefined}
                style={[TYPE.headerName, { color: palette.ink }]}>{name}</Text>
        </WithOtherNames>
      )}
    </View>
  );
}
/** the back row's height, px (`FaceBar`), and a letter's width as a share of its size: a little wide, so that a name the line cuts always has its press */
const BAR_ROW = 32, BAR_LETTER = 0.6;

/**
 * The water's name row, the same box on every view: `titleHeight` tall, the name at the gutter in the regs header's
 * face (two lines at most — more at the OS's larger text, T40), and beside it whatever the view puts there (the regs header's date pill).
 * `name` null: the row is held empty (the name is still loading) so nothing under it moves when it arrives.
 */
export function WaterTitle(p: { name: string | null; palette: Palette; children?: React.ReactNode }) {
  return useNameInBar() ? <UnderName {...p} /> : <NameRow {...p} />;
}

/** (T2144) What a name row says under the name, where the name itself is in the back row: which water of a shared name, and the Map tab's place; nothing without either. */
function UnderName({ name, palette }: { name: string | null; palette: Palette }) {
  const scale = useCappedScale();
  const where = useContext(WaterWhereContext);
  const published = useWaterPlace();
  const place = useContext(WaterPlaceShownContext) ? published : null;
  useSay(published, { again: published && name && `${name}|${published}`, after: SAY_MS });
  if (place === null && (!name || !where)) return null;
  const line = [TYPE.metaSemi, { color: palette.sub }];
  return (
    // (T1483) the room of a two-line place, so a part whose place wraps moves nothing below it, nor a name that is still loading
    <View testID="water-under-name" style={{ paddingHorizontal: WATER_FRAME.gutter, paddingBottom: SPACE.s2, justifyContent: "center",
                                             ...(place !== null ? { minHeight: 2 * TYPE.metaSemi.lineHeight * scale + SPACE.s2 } : {}) }}>
      {name && place !== null && <Text testID="water-place" maxFontSizeMultiplier={CAPPED_SCALE} style={line}>{place}</Text>}
      {name && where && <Text testID="water-same-name" maxFontSizeMultiplier={CAPPED_SCALE} style={line}>{where}</Text>}
    </View>
  );
}

function NameRow({ name, palette, children }: {
  name: string | null; palette: Palette;
  /** Beside the name, right-aligned. */
  children?: React.ReactNode;
}) {
  // (T40) at the OS's larger text the name keeps its words: two lines at 1×, as many more as the scale (four at 2×), the
  // row at least its one-scale height and growing with them rather than cutting the name off
  const scale = useCappedScale();
  const lines = Math.ceil(2 * scale);
  // (T1425 pick B) where the name is shared, the line saying which water this is, right under the name
  const where = useContext(WaterWhereContext);
  // (T1483) the Map tab's part place ("From A to B"), under the name
  const published = useWaterPlace();
  const place = useContext(WaterPlaceShownContext) ? published : null;
  // (T2125) a page that opens is read from here; another part, or the next water, shown in place is said
  const heading = usePageName(name);
  useSay(name, { after: SAY_MS });
  useSay(published, { again: published && name && `${name}|${published}`, after: SAY_MS });
  // (T1483) with a place line the bar holds the room of a one-line name and a two-line place at this text size, so a part
  // whose place wraps moves nothing below it (the T875 steps), and no word is cut
  const room = place === null ? WATER_FRAME.titleHeight
    : Math.max(WATER_FRAME.titleHeight, (TYPE.headerName.lineHeight + 2 * TYPE.metaSemi.lineHeight) * scale);
  const under = place !== null || !!where;
  // (T1923) the water has other names to say beside it
  const others = useContext(OtherNamesContext).length > 0;
  return (
    <View testID="water-title"
          style={{ minHeight: room, paddingLeft: WATER_FRAME.gutter, paddingRight: 8, gap: 8, flexDirection: "row", alignItems: "center" }}>
      {(under || others) && name ? (
        <View style={{ flex: 1 }}>
          <WithOtherNames water={name} palette={palette} room={room} nameLine={TYPE.headerName.lineHeight * scale} linesUnder={under}>
            <Text ref={heading} selectable accessibilityRole="header" numberOfLines={lines} maxFontSizeMultiplier={CAPPED_SCALE}
                  style={[TYPE.headerName, { color: palette.ink }]}>{name}</Text>
          </WithOtherNames>
          {place !== null && (
            <Text testID="water-place" maxFontSizeMultiplier={CAPPED_SCALE}
                  style={[TYPE.metaSemi, { color: palette.sub }]}>{place}</Text>
          )}
          {where && (
            <Text testID="water-same-name" maxFontSizeMultiplier={CAPPED_SCALE}
                  style={[TYPE.metaSemi, { color: palette.sub }]}>{where}</Text>
          )}
        </View>
      ) : (
        <Text ref={heading} selectable accessibilityRole={name ? "header" : undefined} numberOfLines={lines} maxFontSizeMultiplier={CAPPED_SCALE}
              style={[TYPE.headerName, { flex: 1, color: palette.ink }]}>{name ?? ""}</Text>
      )}
      {children}
    </View>
  );
}

/**
 * (T1042) `data-nosnippet` (react-native-web renders `dataSet`; native ignores it): the words every water's page repeats
 * (the licence block, the Handling-fish reference, the legal footer) are never Google's search snippet, which then comes
 * from the page's own description. developers.google.com/search/docs/appearance/snippet#data-nosnippet-attr
 */
export const NO_SNIPPET: Record<string, unknown> = { dataSet: { nosnippet: "" } };

/**
 * A block of a view's content set in from the sides by the frame's gutter. `column`: also held to the frame's column
 * (inside full-bleed content: the Map view's bar, whose words line up with the header above the canvas).
 */
export function WaterInset({ column = false, style, testID, noSnippet = false, children }: {
  column?: boolean; style?: StyleProp<ViewStyle>; testID?: string; noSnippet?: boolean; children: React.ReactNode;
}) {
  return (
    <View testID={testID} {...(noSnippet ? NO_SNIPPET : {})} style={[column ? COLUMN : null, { paddingHorizontal: WATER_FRAME.gutter }, style]}>
      {children}
    </View>
  );
}

/**
 * (T752) THE MAP TAB'S WIDE SPLIT: from the app's own `tablet` breakpoint (`useLayoutClass`, 900) up, on every platform,
 * the water's Map is the part's text column on the LEFT (a fixed width) and the map on the RIGHT filling the rest, both
 * inside the frame's column (not full-bleed). Below it the Map is the phone's layout, unchanged.
 */
export const SPLIT_TEXT_WIDTH = 420;
/** The map pane never gets shorter than this (px). */
export const SPLIT_MAP_MIN_HEIGHT = 360;
export function useWaterMapSplit(): boolean {
  return useLayoutClass() !== "phone";
}
/** (T2024) How a page with a map stands here (`twoSides`): the Map tab and Facts ask the same rule. */
export function useTwoSides(): TwoSides {
  return twoSides(useContext(LayoutWidthContext) ?? 0, usePageHeight(), useInPane());
}
/** (T2024) Is this a pane of a computer's page (T1630)? Its own width is then less than the window's. */
export function useInPane(): boolean {
  const width = useContext(LayoutWidthContext), window = useContext(WindowWidthContext);
  return window !== null && width !== null && width < window;
}
/** The report link, drawn by the text column in a split (`WaterMap` owns the link's words). */
export const SplitReportContext = createContext<React.ReactNode>(null);
export const useSplitReport = () => useContext(SplitReportContext);

/** (T1817, owner 2026-12-25: "Sideways could create 2 column? ") The same two sides on a phone held sideways: half each, edge to edge, no frame round the map. */
export function SidewaysSplit({ palette, text, map, testID }: { palette: Palette; text: React.ReactNode; map: React.ReactNode; testID?: string }) {
  return (
    <View testID={testID} style={[COLUMN, { flex: 1, flexDirection: "row", backgroundColor: palette.card }]}>
      <View style={{ flex: 1, minWidth: 0, minHeight: 0 }}>{text}</View>
      <View style={{ flex: 1, minWidth: 0, borderLeftWidth: 1, borderLeftColor: palette.line2 }}>{map}</View>
    </View>
  );
}

/** The split's two sides on the frame's column and gutter: `text` first in the tree (tab order: tabs, text, map). */
export function WaterSplit({ palette, text, map, testID }: {
  palette: Palette; text: React.ReactNode; map: React.ReactNode; testID?: string;
}) {
  return (
    <View testID={testID} style={[COLUMN, { flex: 1, flexDirection: "row", gap: SPACE.s4, paddingHorizontal: WATER_FRAME.gutter,
                                           paddingBottom: SPACE.s4, backgroundColor: palette.card }]}>
      <View style={{ width: SPLIT_TEXT_WIDTH, minHeight: 0 }} testID="water-map-text">{text}</View>
      <View style={{ flex: 1, minWidth: 0, minHeight: SPLIT_MAP_MIN_HEIGHT, borderWidth: 1.5, borderColor: palette.ink }}
            testID="water-map-pane">{map}</View>
    </View>
  );
}
