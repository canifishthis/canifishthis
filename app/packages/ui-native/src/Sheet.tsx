/**
 * A bottom sheet. Not a modal dialog: on a phone, the thing you were looking at should
 * stay visible behind the thing you are adjusting, because every control in here changes
 * what the map is showing and you want to see it change.
 *
 * (T1607, owner 2026-12-16 "B: right side panel") AT THE DESKTOP CLASS every sheet (Layers, the regs sheets, the rest) is a panel 400 px wide and the window's full
 * height at the right, with no dim: the map stays whole beside it, except the fish sheets (`centred`, T1613: owner "B: centred dialog"),
 * a 640 px dialog over the dimmed page. Phone: the bottom sheet; tablet: as T45 below.
 *
 * (T45) A sheet that opts in (`dialog`: the regs sheets, SheetHost) is a centred dialog sized to its content on a wide
 * screen (layout class tablet / desktop). Only those: they are reading, not adjusting the map. Every other sheet (Layers,
 * Spots, SpotDrop, the Day sheet) changes what the map shows, so it stays a bottom sheet at every width and the map stays
 * visible above it (T45 review: a 640 px dialog's scrim covered the middle of the map the Layers choices recolour).
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Animated, Easing, Modal, ScrollView, View, useWindowDimensions, type ScrollViewInstance } from "react-native";
import { Selectable, Text } from "./Text";
import { Pressable } from "./Pressable";
import { GestureDetector, GestureHandlerRootView, ScrollView as GHScrollView, usePanGesture, type PanGestureConfig } from "react-native-gesture-handler";
import { useBackLayer, useLayoutClass, useSheetDrag, useWindowClass, type LayoutClass } from "@app/ui";
import { SHEET_WORDS } from "@app/core";
import { LABEL_SCALE, TYPE } from "./type";
import { useCappedScale } from "./textScale";
import { GUTTER, SHEET_DIALOG, SHEET_PANEL, SPACE, type Palette } from "./theme";
import { radioKeyProps } from "./radioKeys";
import { NATIVE_DRIVER, SHEET_MOTION, useReducedMotion } from "./motion";
import { hitProps } from "./regs/hit";
import { BottomInset } from "./WindowInset";
import { Chip } from "./Chip";
import { Icon } from "./icons";
import { ModalBack } from "./ModalBack";
import { BREAK_ANYWHERE } from "./breakAnywhere";
import { CoachScrollContext, useCoachScroller } from "./coachScroll";

/**
 * (T40) "Done" is a short word (about 34 × 21 at the body size): grown to 44 × 44 to the touch.
 * A segmented choice's option is at least 44 tall (`minHeight`) and shares the row with one other: 44 × 44 by its style.
 */
const DONE_HIT = hitProps({ w: 34, h: TYPE.bodyStrong.lineHeight });
/** (T41 Q4, Claude 2026-10-22) "Done" in sentence case at the body size, in the accent: ONE close word for every sheet in
 *  the app (map and regs alike). It was "DONE", 11 px caps — the only all-caps control on a regs sheet, against the
 *  prototype's own rule (#7: caps only on section kickers; `.done { text-transform: none }`) and the smallest word in it. */
const DONE_WORD = TYPE.bodyStrong;
const OPTION_HIT = hitProps({ w: 44, h: 44 });
/**
 * (T82 O5, Claude 2026-10-23) THE SHEET'S TITLE: the screen face at 19 px on a 23 px line. It spread TYPE.screen (23 on
 * 27) and shrank only the size, so a title that wraps — most rule sheets: "Do not release fish in a harmful manner" — sat
 * on a 1.42 line: 4 px of air per title line (8 on a two-line title) the words do not need. 19 / 23 is the app's other 19 px
 * heading (WaterMapView's name, TYPE.figureBig): the face's own ratio (23 / 27 ≈ 0.85 ≈ 19 / 23).
 */

/** (T243) the scrim is a press (it closes the sheet): said as a button, and as large as the window it covers */
const SCRIM_HIT = hitProps({ w: 320, h: 200 });
export const SHEET_TITLE = { ...TYPE.screen, fontSize: 19, lineHeight: 23 } as const;
/**
 * (T37, T82 O5) THE PHONE SHEET IS SIZED TO ITS CONTENT; a scrolling body is capped at this share of the window. The
 * prototype caps the whole sheet at 88 % of its 844 px phone (743 px); the app's cap (0.68 of the window for the body, so
 * ≈ 666 px with the chrome on 844) stays under it on purpose: 0.82 covered the water's header on a 390 × 844 phone
 * (howtell-current-water: the header stays visible above the scrim), and the app's window also holds the water frame.
 */
export const SHEET_BODY_CAP = 0.68;
/** (T1687) a bottom sheet's title taller than this share of the window scrolls with the body: four lines on a 568 px phone */
export const TITLE_SHARE = 0.2;

export function Sheet({ open, onClose, title, palette, children, scroll = false, sub, scrollRef, layout, dialog = false, footer, icon, overlay, head, centred = false, done = true }: {
  open: boolean; onClose: () => void; title: string;
  palette: Palette; children: React.ReactNode;
  /** (T2120) false: no "Done" in the title row, where the body has the one button that finishes it (the first notice). (T2171) "close": an × instead, where "Done" would read as the body's own Send */
  done?: boolean | "close";
  /** (T37) the body scrolls inside the sheet, at most SHEET_BODY_CAP (0.68) of the window tall (the regs sheets); default false: as before */
  scroll?: boolean;
  /** (T173) a small mark before the title (the fish obstacle's icon); absent: the title alone */
  icon?: React.ReactNode;
  /** (T37) a small line under the title row (a rule's level, a row's water and day) */
  sub?: string | null;
  /** (T37) the inner ScrollView, so a sheet opened in this one's place can start at its top */
  scrollRef?: React.Ref<ScrollViewInstance>;
  /** (T45) the layout class; absent → the app's (`useLayoutClass`). A phone: the bottom sheet; wider: a centred dialog. */
  layout?: LayoutClass;
  /** (T45) on a wide layout, a centred dialog instead of the bottom sheet; default false: a bottom sheet at every width */
  dialog?: boolean;
  /** a bar fixed at the sheet's foot, outside the scroll (the synopsis loading bar) */
  footer?: React.ReactNode;
  /** (T293) drawn over the sheet, inside its window: the walkthrough's card while a step is about this sheet */
  overlay?: React.ReactNode;
  /** (T1031) drawn under the title row (and its sub), outside the scroll: a sheet's tab strip (the species sheet's) */
  head?: React.ReactNode;
  /** (T1613, owner 2026-12-16 "B: centred dialog") at the desktop class too, a centred dialog (640 max) with the page dimmed, not the right panel: the fish sheets (Identification | Sources) */
  centred?: boolean;
}) {
  const { height: windowHeight } = useWindowDimensions();
  const shellLayout = useLayoutClass();
  // (T1630) a sheet opened from a pane narrower than its desktop window is still the window's right panel
  const windowClass = useWindowClass();
  /*
   * DRAG TO DISMISS (G1), from the grabber and the title row, or — with a scrolling body — from the content when it
   * is scrolled to its top. The sheet follows the finger downward; past a third of its height or on a downward flick it
   * closes (`useSheetDrag`), and otherwise springs back. An addition: Done and the scrim still close it.
   */
  const drag = useSheetDrag(onClose);
  const y = useRef(new Animated.Value(0)).current;
  const height = useRef(0);
  useEffect(() => { if (open) y.setValue(0); }, [open, y]);
  // (T250) RNGH 3's hook API: one memoised config per recogniser (a new object reconfigures the native handler)
  const pull = usePanGesture(useMemo((): PanGestureConfig => ({
    runOnJS: true, disableReanimated: true, testID: "sheet-drag",
    activeOffsetY: 6, failOffsetX: [-24, 24],
    onUpdate: (e) => y.setValue(drag.offset(e.translationY)),
    // `canceled` when the system cancelled the drag after it went active: not a release, so it springs back
    onDeactivate: (e) => {
      if (e.canceled || !drag.release(e.translationY, e.velocityY, height.current))
        Animated.spring(y, { toValue: 0, useNativeDriver: NATIVE_DRIVER, bounciness: 0 }).start();
    },
  }), [drag, y]));
  /*
   * BACK CLOSES AN OPEN SHEET FIRST, on every platform (G1): while open the sheet is a back layer of the one back
   * (`useBackLayer`) — on the web one history entry, so the browser's back and a phone browser's swipe-back close it
   * rather than going under it. Android's back reaches the Modal's own `onRequestClose`, which is that same back.
   */
  const requestClose = useBackLayer(open, onClose);
  // (T1607, owner 2026-12-16 "B: right side panel (Rec.)") at the desktop class EVERY sheet is a panel at the window's right; a tablet's `dialog`
  // sheets stay the centred dialog (T45); a phone's sheets stay the bottom sheet
  const desktop = (layout ?? shellLayout) === "desktop" || windowClass === "desktop";
  const wide = desktop || (dialog && (layout ?? shellLayout) !== "phone");
  // (T1613) the right panel, except a `centred` sheet at the desktop class
  const panel = desktop && !centred;
  /*
   * THE SHEET SLIDES; THE SCRIM STAYS AND FADES (refinement pass, owner 2026-10-22: "when menus close the screen opacity
   * slides down with the menu instead of staying in the back then disappearing after menu slides down"). The Modal's own
   * `slide` moved everything in it, so the dim travelled down the window as a band behind the sheet. Now the Modal does
   * no animation of its own and stays up while the sheet leaves: `slide` (px below its resting place) moves the sheet
   * only, `dim` (0–1) is the scrim's opacity only, and the scrim never has a transform. Timings: `SHEET_MOTION`.
   * Reduced motion: nothing slides; the sheet and the scrim fade together, quickly.
   */
  const reduced = useReducedMotion();
  const offscreen = () => height.current || windowHeight || 1000;
  const slide = useRef(new Animated.Value(windowHeight || 1000)).current;
  const dim = useRef(new Animated.Value(0)).current;
  const hidden = useRef(true);
  const run = useRef<Animated.CompositeAnimation | null>(null);
  // up while open AND while leaving: set during render when it opens (so the open frame already has the Modal up), and
  // cleared only when the leaving motion has finished
  const [up, setUp] = useState(open);
  if (open && !up) setUp(true);
  // what it showed, kept while it leaves: a caller that clears its content on close (SheetHost) slides out what was there
  const kept = useRef({ title, sub, children, icon, head });
  if (open) kept.current = { title, sub, children, icon, head };
  const shown = open ? { title, sub, children, icon, head } : kept.current;
  // (T405) the web's Modal is a role=dialog: named by its title (aria-labelledby; a label on it would swallow its content)
  const titleId = useId();
  // (T1203) AT THE DEFAULT TEXT SIZE THE HEADER IS 0.9.0's, pixel for pixel. At a larger one a word wider than the title's share (a
  // long name at 2x on a 320 px window) breaks where it must, never over Done, and Done keeps its place and its room.
  const grown = useCappedScale() > 1;
  const titleText = <Text nativeID={titleId} accessibilityRole="header"
                          style={{ ...SHEET_TITLE, color: palette.ink, flexShrink: 1, ...(grown ? { minWidth: 0, ...BREAK_ANYWHERE } : null) } as never}>{shown.title}</Text>;
  const titleWhole = shown.icon
    ? <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 }}>{shown.icon}{titleText}</View>
    : grown ? <View style={{ flexShrink: 1 }}>{titleText}</View> : titleText;
  // (T1687) A TITLE TALLER THAN `TITLE_SHARE` OF THE WINDOW goes into the scrolling body, first, and the fixed row keeps Done: a
  // protected species' rule title pushed itself and Done off the top of a small phone
  const [tallFor, setTallFor] = useState<string | null>(null);
  const titleKey = `${shown.title}:${windowHeight}`;
  const tall = scroll && !wide && tallFor === titleKey;
  const titleEl = tall ? <View /> : scroll && !wide
    ? <View style={{ flexShrink: 1 }} onLayout={(e) => { if (windowHeight > 0 && e.nativeEvent.layout.height > windowHeight * TITLE_SHARE) setTallFor(titleKey); }}>{titleWhole}</View>
    : titleWhole;
  const doneStyle = grown ? { flexShrink: 0, marginLeft: 12 } as const : undefined;
  const closeMark = <Pressable testID="sheet-close" onPress={onClose} accessibilityRole="button" accessibilityLabel={SHEET_WORDS.close} {...hitProps({ w: 24, h: 24 })} style={doneStyle}><Icon name="close" colour={palette.ink} size={24} /></Pressable>;
  useEffect(() => {
    /*
     * The wide dialog's Modal shows `open` itself and runs no motion of ours, so a close there must put `up` down at once:
     * SheetHost keeps its last sheet mounted closed, and a window that later narrows to a phone would otherwise render the
     * phone Modal still up with nothing in view — an invisible full-window overlay that eats every touch and whose Escape
     * pops a route (review, refinement pass). Any phone motion still in flight is stopped; the next open starts below.
     */
    if (wide) {
      if (!open) { run.current?.stop(); hidden.current = true; setUp(false); }
      return;
    }
    run.current?.stop();
    const timing = (v: Animated.Value, toValue: number, duration: number, easing: (t: number) => number, delay = 0) =>
      Animated.timing(v, { toValue, duration, easing, delay, useNativeDriver: NATIVE_DRIVER });
    let anim: Animated.CompositeAnimation;
    if (open) {
      if (hidden.current) { slide.setValue(reduced ? 0 : offscreen()); dim.setValue(0); hidden.current = false; }
      y.setValue(0);
      anim = reduced
        ? Animated.parallel([timing(slide, 0, 0, Easing.linear), timing(dim, 1, SHEET_MOTION.reducedMs, Easing.linear)])
        : Animated.parallel([timing(slide, 0, SHEET_MOTION.inMs, Easing.out(Easing.cubic)),
                             timing(dim, 1, SHEET_MOTION.fadeInMs, Easing.out(Easing.quad))]);
    } else {
      if (hidden.current) return;
      anim = reduced
        ? timing(dim, 0, SHEET_MOTION.reducedMs, Easing.linear)
        : Animated.parallel([timing(slide, offscreen(), SHEET_MOTION.outMs, Easing.in(Easing.cubic)),
                             timing(dim, 0, SHEET_MOTION.fadeOutMs, Easing.inOut(Easing.quad), SHEET_MOTION.fadeOutDelayMs)]);
    }
    run.current = anim;
    anim.start(({ finished }) => {
      if (!finished || open) return;
      hidden.current = true;
      setUp(false);
    });
    // on open / close (and a reduce-motion change) only: the Animated values and `y` are stable refs
  }, [open, reduced, wide]);
  useEffect(() => () => run.current?.stop(), []);
  /*
   * (T45) ON A WIDE SCREEN, A CENTRED DIALOG sized to its content (owner: "on desktop the sheet spans the whole 1280 px
   * window … capped?"): at most SHEET_DIALOG.maxWidth across and maxHeight of the window tall (the body scrolls past
   * that), over the same scrim, with the same title row, Done and sub line. No drag (a window has no bottom edge to pull
   * it to); Done, the scrim and the one back — the browser's back, Escape (the Modal's onRequestClose) — close it.
   */
  if (wide) {
    return (
      <Modal visible={open} transparent animationType="fade" onRequestClose={requestClose} aria-labelledby={titleId}>
        {/* (T723 F7) iOS: the left-edge swipe is the back here, as Android's back is (the Modal is its own window) */}
        <ModalBack onBack={requestClose}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <View style={{ flex: 1, ...(panel ? { alignItems: "flex-end" } : { alignItems: "center", justifyContent: "center", padding: SHEET_DIALOG.inset }) }}>
            <Pressable accessibilityRole="button" accessibilityLabel={SHEET_WORDS.close} onPress={onClose} {...SCRIM_HIT}
                       style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, backgroundColor: panel ? "transparent" : palette.scrim }} />
            <View testID="sheet-dialog" accessibilityViewIsModal={!overlay}
                  style={{ width: "100%", maxWidth: panel ? SHEET_PANEL.width : SHEET_DIALOG.maxWidth, // no window height yet (0: not measured) caps nothing
                           maxHeight: panel ? undefined : windowHeight > 0 ? windowHeight * SHEET_DIALOG.maxHeight : undefined,
                           ...(panel ? { height: "100%" } : null),
                           backgroundColor: palette.card, borderWidth: 1.5, borderColor: palette.ink }}>
              <View testID="sheet-handle" style={{ paddingTop: 14 }}>
                <View style={{ flexDirection: "row", alignItems: "center",
                               justifyContent: "space-between", paddingHorizontal: 18,
                               paddingBottom: 10, borderBottomWidth: 1.5,
                               borderBottomColor: palette.ink }}>
                  {titleEl}
                  {done === "close" ? closeMark : done && <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={SHEET_WORDS.done} {...DONE_HIT} style={doneStyle}>
                    <Text style={{ ...DONE_WORD, color: palette.accent }}>{SHEET_WORDS.done}</Text>
                  </Pressable>}
                </View>
                {shown.sub ? <Text testID="sheet-sub" style={{ ...TYPE.small, color: palette.sub, paddingHorizontal: 18, paddingTop: 6 }}>{shown.sub}</Text> : null}
                {shown.head}
              </View>
              {scroll
                ? <DialogScroll scrollRef={scrollRef}>{shown.children}</DialogScroll>
                : <View style={{ paddingBottom: 28 }}><Selectable>{shown.children}</Selectable></View>}
              {footer}
            </View>
          </View>
          {overlay}
        </GestureHandlerRootView>
        </ModalBack>
      </Modal>
    );
  }
  return (
    <Modal visible={up} transparent animationType="none" onRequestClose={requestClose} aria-labelledby={titleId}>
      {/* (T723 F7) iOS: the left-edge swipe is the back here, as Android's back is (the Modal is its own window) */}
      <ModalBack onBack={requestClose}>
      {/* A Modal is its own native root: on Android its gestures need a root view of their own (RNGH). While it leaves,
          it takes no touches: the map under it is live again from the press of Done. */}
      <GestureHandlerRootView style={{ flex: 1, justifyContent: "flex-end" }} pointerEvents={open ? "auto" : "none"}>
        {/* tapping the map behind closes it — the standard way out of a sheet. The whole window, BEHIND the sheet, fixed:
            only its opacity moves, so the dim neither travels with the sheet nor uncovers a bright band as it leaves. */}
        <Animated.View testID="sheet-scrim" style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0,
                                                     backgroundColor: palette.scrim, opacity: dim }}>
          <Pressable accessibilityRole="button" accessibilityLabel={SHEET_WORDS.close} onPress={onClose} {...SCRIM_HIT} style={{ flex: 1 }} />
        </Animated.View>
        {/*
          THE SHEET WAS THE LAST ROUNDED THING. It carried a 22px radius on both top corners
          and a grabber pill, over a `palette.line` hairline — the softest surface in the app,
          and the one the Layers and date panels are made of, so both still looked like the
          old design while the screens behind them had been squared.
  
          Square, a 1.5px rule in ink, and the grabber is a flat bar rather than a lozenge.
        */}
        {/* (T336) `accessibilityViewIsModal` hides the panel's SIBLINGS from VoiceOver / XCUITest on iOS — the walkthrough card
            drawn over it (`overlay`) is one, so it was drawn but unreachable (no Skip / Back / Next). The Modal is its own
            window already (the app behind is out of reach either way); with an overlay up, the panel is not modal. */}
        <Animated.View testID="sheet-panel" onLayout={(e) => { height.current = e.nativeEvent.layout.height; }} accessibilityViewIsModal={!overlay}
                       style={{ backgroundColor: palette.card,
                                borderTopWidth: 1.5, borderColor: palette.ink,
                                ...(scroll && windowHeight > 0 ? { maxHeight: windowHeight } : null),   // (T1687) the scrolling body gives way, never the title row
                                opacity: reduced ? dim : 1, transform: [{ translateY: Animated.add(y, slide) }] }}>
          <GestureDetector gesture={pull} touchAction="none">
            <View testID="sheet-handle" style={{ paddingTop: 10 }}>
              <View style={{ alignSelf: "center", width: 38, height: 3,
                             backgroundColor: palette.line2, marginBottom: 12 }} />
              <View style={{ flexDirection: "row", alignItems: "center",
                             justifyContent: "space-between", paddingHorizontal: 18,
                             paddingBottom: 10, borderBottomWidth: 1.5,
                             borderBottomColor: palette.ink }}>
                {titleEl}
                {done === "close" ? closeMark : done && <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={SHEET_WORDS.done}
                           {...DONE_HIT} style={doneStyle}>
                  <Text style={{ ...DONE_WORD, color: palette.accent }}>{SHEET_WORDS.done}</Text>
                </Pressable>}
              </View>
              {shown.sub ? <Text testID="sheet-sub" style={{ ...TYPE.small, color: palette.sub, paddingHorizontal: 18, paddingTop: 6 }}>{shown.sub}</Text> : null}
              {shown.head}
            </View>
          </GestureDetector>
          {scroll
            // SHEET_BODY_CAP (0.68), not the ticket's 0.82: with the title row and a sub line on top, 0.82 covered the water's
            // header on a 390 × 844 phone (howtell-current-water: the header stays visible above the scrim)
            ? <PullScroll open={open} drag={drag} y={y} height={height} scrollRef={scrollRef} maxHeight={windowHeight * SHEET_BODY_CAP}>
                {tall && <View testID="sheet-tall-title" style={{ paddingTop: 12 }}>{titleWhole}</View>}
                {shown.children}
              </PullScroll>
            : <Selectable>{shown.children}</Selectable>}
          {footer}
          {/* (T50) 28 px below the content, or the window's bottom inset where that is taller: a Modal is its own window,
              drawn edge-to-edge on Android, so its foot went under the 3-button bar */}
          <BottomInset min={28} />
        </Animated.View>
        {overlay}
      </GestureHandlerRootView>
      </ModalBack>
    </Modal>
  );
}

/**
 * The scrolling body with its own drag (T250: a component of its own, so a sheet without a scrolling body registers no
 * body recogniser at all — RNGH 3's hook gestures exist from the hook call, not from a detector being drawn).
 */
function PullScroll({ open, drag, y, height, scrollRef, maxHeight, children }: {
  open: boolean; drag: ReturnType<typeof useSheetDrag>; y: Animated.Value; height: React.RefObject<number>;
  scrollRef?: React.Ref<ScrollViewInstance>; maxHeight: number; children: React.ReactNode;
}) {
  /*
   * THE CONTENT-AT-TOP DRAG (G1 "or when the content is at its top"). The body's own scroll is a native gesture that
   * runs alongside this pan (RNGH's ScrollView, `simultaneousWith` this pan — T250, RNGH 3), so neither cancels the other. The pan only activates
   * downward (`activeOffsetY(6)`), and it moves the sheet only when the content was at its top when the finger went
   * down: a drag that starts scrolled down scrolls the content and never the sheet, so content keeps scrolling. Upward
   * from the top, the pan never activates and the content scrolls as usual.
   */
  const scrollTop = useRef(0);
  useEffect(() => { if (open) scrollTop.current = 0; }, [open]);
  // (T466) the walkthrough brings a control in this body into view before it rings it (Layers → Falls and dams)
  const coach = useCoachScroller();
  const ref = useCallback((n: ScrollViewInstance | null) => { setRef(scrollRef, n); coach.ref(n); }, [scrollRef, coach]);
  const bodyPull = usePanGesture(useMemo((): PanGestureConfig => {
    let armed = false;
    return {
      runOnJS: true, disableReanimated: true, testID: "sheet-body-drag",
      activeOffsetY: 6, failOffsetX: [-24, 24],
      onBegin: () => { armed = scrollTop.current <= 0; },
      onUpdate: (e) => { if (armed) y.setValue(drag.offset(e.translationY)); },
      onDeactivate: (e) => {
        if (!armed) return;
        armed = false;
        if (e.canceled || !drag.release(e.translationY, e.velocityY, height.current))
          Animated.spring(y, { toValue: 0, useNativeDriver: NATIVE_DRIVER, bounciness: 0 }).start();
      },
    };
  }, [drag, y]));
  return (
    // `bounces={false}`: at the top a downward pull moves the sheet, not an iOS overscroll of the content
    <GestureDetector gesture={bodyPull}>
      {/*
        (T440) A REAL VIEW BETWEEN THE TWO DETECTORS. RNGH 3's ScrollView is itself a gesture detector (its own native
        detector view, `display: contents`); drawn as the pan detector's direct child, Android left the whole body out of
        the accessibility tree — drawn, but no ScrollView, no text, no "I understand" for TalkBack, uiautomator or Maestro
        (emulator 2026-11-06: detector › GH ScrollView missing; detector › View › GH ScrollView, GH ScrollView alone and
        detector › RN ScrollView all present). `collapsable={false}`: a style-less View is flattened away otherwise.
      */}
      <View testID="sheet-scroll-frame" collapsable={false} style={{ flexShrink: 1, minHeight: 0 }}>
        <GHScrollView ref={ref} simultaneousWith={bodyPull} testID="sheet-scroll" style={{ maxHeight }}
                      keyboardShouldPersistTaps="handled" bounces={false} scrollEventThrottle={16}
                      onScroll={(e) => { scrollTop.current = e.nativeEvent.contentOffset.y; coach.track(scrollTop.current); }}
                      contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: SPACE.s4 }}>
          <CoachScrollContext.Provider value={coach.scroller}><Selectable>{children}</Selectable></CoachScrollContext.Provider>
        </GHScrollView>
      </View>
    </GestureDetector>
  );
}

/** (T466) The wide dialog's scrolling body: the walkthrough may scroll it to a control it rings, as on a phone. */
function DialogScroll({ scrollRef, children }: { scrollRef?: React.Ref<ScrollViewInstance>; children: React.ReactNode }) {
  const coach = useCoachScroller();
  const ref = useCallback((n: ScrollViewInstance | null) => { setRef(scrollRef, n); coach.ref(n); }, [scrollRef, coach]);
  return (
    <ScrollView ref={ref} testID="sheet-scroll" style={{ flexGrow: 0, flexShrink: 1, flexBasis: "auto" }}
                keyboardShouldPersistTaps="handled" scrollEventThrottle={16}
                onScroll={(e) => coach.track(e.nativeEvent.contentOffset.y)}
                contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: SPACE.s4 }}>
      <CoachScrollContext.Provider value={coach.scroller}><Selectable>{children}</Selectable></CoachScrollContext.Provider>
    </ScrollView>
  );
}

/** A caller's ref (a callback or an object) handed the node too. */
function setRef<T>(r: React.Ref<T> | undefined, n: T | null): void {
  if (typeof r === "function") r(n);
  else if (r) (r as { current: T | null }).current = n;
}

/**
 * A row of mutually exclusive choices. `variant="segmented"` (T35, the Licence tab's "Who is fishing?": prototype
 * `.segm.lsel`) draws the same radiogroup as one framed strip — 1.5 px ink frame and dividers, each option an equal
 * share, the checked one ink with card text — one radiogroup implementation, two looks.
 */
export function Choice<T extends string>({ palette, options, value, onChange, label, variant = "pills", flush = false }: {
  palette: Palette; options: readonly { k: T; t: string }[]; /** null: none chosen yet */ value: T | null;
  onChange: (k: T) => void; label: string; variant?: "pills" | "segmented";
  /** (T237) pills on a page that sets its own gutter: no inset of their own */
  flush?: boolean;
}) {
  // (T1203) past LABEL_SCALE the equal segments cannot hold their words side by side: they stack, one to a line (at or under it, as before)
  const stacked = useCappedScale() > LABEL_SCALE;
  if (variant === "segmented")
    return (
      <View accessibilityRole="radiogroup" accessibilityLabel={label} {...radioKeyProps()}
            style={{ flexDirection: stacked ? "column" : "row", borderWidth: 1.5, borderColor: palette.ink, borderRadius: palette.r.box, marginBottom: 8 }}>
        {options.map((o, i) => {
          const on = o.k === value;
          return (
            <Pressable key={o.k} testID={`btn:${o.k}`} onPress={() => onChange(o.k)} accessibilityRole="radio" aria-checked={on} accessibilityLabel={o.t} {...OPTION_HIT}
                       style={{ flex: 1, minHeight: 44, paddingVertical: 4, paddingHorizontal: 6, alignItems: "center", justifyContent: "center",
                                backgroundColor: on ? palette.ink : "transparent",
                                ...(stacked ? { borderTopWidth: i ? 1.5 : 0, borderTopColor: palette.ink }
                                            : { borderLeftWidth: i ? 1.5 : 0, borderLeftColor: palette.ink }) }}>
              <Text style={{ ...TYPE.regsTab, textAlign: "center", color: on ? palette.card : palette.sub }}>{o.t}</Text>
            </Pressable>
          );
        })}
      </View>
    );
  // (T1418, owner 2026-12-06 "Let them grow") the pills follow the text to the 2x cap; the row wraps them onto new rows
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} {...radioKeyProps()}
          style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: flush ? 0 : 18 }}>
      {options.map((o) => {
        const on = o.k === value;
        return (
          <Chip key={o.k} palette={palette} look="choice" label={o.t} on={on} onPress={() => onChange(o.k)} grow />
        );
      })}
    </View>
  );
}
