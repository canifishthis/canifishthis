/**
 * (T48) SEARCH'S RESULTS SHEET, over the SAME map: names, aliases, and the towns you can ask "what is near here" about.
 *
 * Today's search screen became this sheet (approved transition, the search-topbar mockups, option 1): the top
 * bar's field takes focus in place, the map behind stays MOUNTED and dims, and this sheet rises over it. There is no
 * preview map any more: the MAIN map frames what the reader looks at (`useSearchSession`'s focus, drawn by the Shell),
 * so a second MapLibre is never made.
 *
 *   FULL while choosing (nothing picked): its top 8 px under the bar, the map dimmed under it (`palette.scrim`).
 *   HALF while looking (`searchSheet`): a water row tapped frames it on the map; a PLACE tapped is shown at once — the
 *        map flies there, its pin drops, the waters near it light and "Water near <place>" lists them (owner
 *        2026-10-21: no eye for places). The dim lifts and the keyboard drops, so map and list are both in view.
 *
 * LOOK, THEN GO. A tap on a water row only frames it; the SELECTED water row is the way out — a second tap on it, or its
 * button "Open" (T2100) — which opens the water screen through `openWater` (the one opener). Back from that water returns here as it was.
 *
 * ON A WIDE SCREEN it is a panel beside the map and closes where the eye is (owner 2026-10-22 late): its own ✕ at its
 * top-right, Escape wherever the focus is, a click on the map beside it (the Shell). A phone's sheet closes by the
 * field's ‹, the system back, and (T730, owner 2026-11-14: "you can't swipe down to close it") A SWIPE DOWN, as every
 * bottom sheet in the app does (`Sheet`, `useSheetDrag`): from the grabber at any time, or from the list when it is at
 * its top. The sheet follows the finger; past a third of its height or on a downward flick search closes, otherwise it
 * springs back. A drag that starts with the list scrolled down scrolls the list; upward from the top scrolls as usual.
 *
 * (T858) ON THE WEB THE KEYBOARD MOVES THROUGH IT from the field: ↓ / ↑ move a highlight (`active`, drawn as the
 * keyboard's ring) through the list's stops and back to the field, Enter presses the highlighted one, and the list
 * scrolls to keep it in view (`listKeys.web.ts`, wired by `useShellSearch`). A phone has none of it.
 *
 * Reduced motion: a cross-fade, no slide (`useReducedMotion`). Transforms and opacity only, on the native driver.
 *
 * Every decision — ranking, which water the map shows, the box, the sheet's height — is made in `@app/core` and
 * `@app/ui` (`rankWaters`, `resultGroups`, `searchStep`, `useSearchSession`); this file only draws it.
 *
 * Three things the design insists on and this preserves:
 *  - the alias line. Someone searching "Vedder" must see that it matched Chilliwack River, or the result looks like the
 *    wrong river.
 *  - the WHERE line. Two rows reading "Elk River" are one choice shown twice; "near Fernie" and "near Gold River" are
 *    two choices. Composed in core (`wherePhrase`).
 *  - a town is a question about the ground, not a water: its row says so, in its colour (`palette.place`).
 */
import { useEscapeCloses } from "./escapeCloses";
import { useAreaWidth } from "./sidePanel";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Animated, useWindowDimensions, View, type GestureResponderEvent, type ViewInstance } from "react-native";
import { FlatList, GestureDetector, usePanGesture, type PanGestureConfig } from "react-native-gesture-handler";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { SEARCH_BAR, type LatLon, type MapCover, type SalmonFacts, type StatusIndex, bcNow, count } from "@app/core";
import type { WaterSource } from "@app/data";
import { twoSides, useBackLayer, useSheetDrag, type SearchAction, type SearchPick, type SearchSession } from "@app/ui";
import { LoadingState } from "./LoadingState";
import { Icon } from "./icons";
import { NATIVE_DRIVER, useReducedMotion } from "./motion";
import { TOP_BAR, searchPanelWidth } from "./TopBar";
import { DESK_FROM } from "./shell/deskSplit";
import { DESK_SPLIT_ON } from "./shell/deskSplitOn";
import { TYPE } from "./type";
import type { Palette } from "./theme";
import { openRow, sheetRows, type OpensWater, type Row } from "./search/rows";
import { SheetRow } from "./search/SheetRow";
import { hitProps, MIN_HIT } from "./regs/hit";
import { CoachScrollContext, useCoachScroller } from "./coachScroll";
import { pickedRow, stopRow } from "./search/keys";
import { resultsProps, revealStop, stopTop } from "./search/listKeys";
import { useKeyboardRoom } from "./keyboardRoom";
import { useSay } from "./useSay";

/** How far down the sheet sits at HALF: this share of its full height goes below the screen's edge. */
export const HALF_DROP = 0.45;
/** The sheet starts this far under the search field. */
const SHEET_GAP = 8;
/**
 * (T1735) What search covers of the map at HALF: the field (its bottom edge at `top`) and the sheet's part on the screen. (T2031) On a window
 * from 900 px wide the list is a panel with room beside it, so the pick goes there; the panel of a narrower one leaves too little: as on a phone.
 * (T2062) But not when the window is wider than tall (a phone held sideways): the strip over the list is then the smaller room, beside it the larger.
 */
export const searchCover = (top: number, screen: number, height: number): MapCover => {
  const panel = searchPanelWidth(screen);
  return panel === null || twoSides(screen, height) === null ? { top: top + SHEET_GAP, sheet: 1 - HALF_DROP } : { top: 0, sheet: 0, left: TOP_BAR.side + panel };
};
/**
 * (T2105, owner 2026-12-28 "Yes, fix it") Does a pick leave the list at its full height? In a browser, where the list stands beside the map and the pick
 * is shown there. An upright phone or tablet (an iPad: 1032 at most) keeps its half list, and so does the phone app.
 */
export const searchStaysTall = (screen: number, height: number): boolean =>
  DESK_SPLIT_ON && searchPanelWidth(screen) !== null && (screen >= DESK_FROM || screen > height);
/** The panel's ✕, the room right of it and the panel's edge. */
const CLOSE_COLUMN = MIN_HIT + 8;
/** (T2125) How long the typing rests before the count is said, ms. */
const FOUND_MS = 800;
/** The transition's length, ms (F2–F3 of the approved frames: the dim and the rise together). */
export const SHEET_MS = 240;
/** (T2100) A tap on the same place this soon after a pick is the second tap of a quick "tap twice", wherever the row has moved to, ms. */
export const SECOND_TAP_MS = 400;
/** (T2200) When the scroll to the picked row is made again, ms after the pick. */
const SETTLE_MS = [60, 200, 400, 800];

export function SearchSheet({ open, covered = false, top, palette, session, pick, onAct, onOpenWater, onOpenPlace, onOpenGauge, onAddSpot, onClose, statusIndex, source, salmon = null, salmonView = false, day = null, total, recents = [], onRecent, onClearRecents, active = null, place }: {
  /** Search is open (route `search`). Closed: the sheet slides (or fades) away and its rows go. */
  open: boolean;
  /** (T2211) A page opened from the list stands over it: Escape is that page's. */
  covered?: boolean;
  /** (T2211) Where the list stood when a gauge was opened from it, for the words typed then: Back from the gauge comes to the same rows. */
  place?: RefObject<{ readonly q: string; readonly y: number } | null>;
  /**
   * Close search (route `search` off; the map stays where search left it, T730). A WIDE screen's panel calls it from its
   * ✕ at the top-right and from Escape anywhere on the page (owner 2026-10-22 late); a phone's sheet from a swipe down
   * (T730; its ‹ is the field's).
   */
  onClose: () => void;
  /** The bar's bottom edge: the sheet's top sits 8 px under it. */
  top: number;
  palette: Palette;
  session: SearchSession;
  pick: SearchPick;
  /** One step of `searchStep` (a row tapped, a town's ← All results). */
  onAct: (a: SearchAction) => void;
  /** (T1482) "Add a spot here" on a typed point: the add flow, at that point (a phone's only; absent: no button) */
  onAddSpot?: (at: LatLon) => void;
  /** The day's status of each water (the index the map colours by); null: no row carries a status. */
  statusIndex: StatusIndex | null;
  /** (T1733) what a row's dot reads besides the index: its water's sections, and the salmon facts the map holds */
  source: WaterSource; salmon?: SalmonFacts | null;
  /** (T1734) the map is in the Salmon view: the dots are its answers */
  salmonView?: boolean;
  /** The day the map is on (the picked day), null = today: the rows' status dots answer for THE SAME day (T620 G1). */
  day?: Date | null;
  /** How many named waters there are (the source's count), for the sheet's head; absent until read. */
  total?: number;
  /** (T247) recent searches (device-only) shown before two letters are typed, and what a tap or Clear does */
  recents?: readonly string[];
  onRecent?: (q: string) => void;
  onClearRecents?: () => void;
  /** (T858) the stop the web's keyboard highlights (`keyStops`), null: none (always, on a phone) */
  active?: string | null;
} & OpensWater) {
  const still = useReducedMotion();
  // a wide screen: the sheet is a panel under the bar, the map clear beside it
  const area = useAreaWidth(), panel = searchPanelWidth(area), tallWindow = useWindowDimensions().height;
  const plain = DESK_SPLIT_ON && panel !== null;   // (T2105) the website's list beside the map: no handle to pull, no count of all waters over the list's own
  const half = session.size === "half", low = half && !searchStaysTall(area, tallWindow);
  // 0 = in place; 1 = gone (slid below, or faded out). `drop` = how far down the half sheet sits, in px.
  const gone = useRef(new Animated.Value(open ? 0 : 1)).current;
  const lowered = useRef(new Animated.Value(0)).current, dimmed = useRef(new Animated.Value(1)).current;
  const [height, setHeight] = useState(0);
  const [shown, setShown] = useState(open);
  /*
   * (T1377, a tester: the keyboard covers some rows) THE KEYBOARD OVER THE LIST'S FOOT. Android draws
   * edge-to-edge (API 35): the window is not shrunk for the keyboard, so the sheet's lower rows sat under it and could not be
   * scrolled clear. The list gets as much foot padding as the keyboard overlaps the sheet (`useKeyboardRoom`: nothing where the platform
   * already shrank the page), so the last row scrolls up above the keyboard. Where the sheet ends is asked of the dim behind it, which ends
   * where the sheet does and never moves: measured while it still slid up, the sheet was up to its own height lower, and the list got
   * that much too much foot and scrolled until it looked empty.
   */
  const layer = useRef<ViewInstance | null>(null);
  const keyboardRoom = useKeyboardRoom(layer, session.size !== "half", `${height}:${session.size}:${open}`);
  /*
   * (T730) THE SWIPE DOWN (a phone's sheet only; the wide panel has no bottom edge to pull it to). `pull` is how far the
   * finger has the sheet below where it stands; reset whenever search opens.
   */
  const drag = useSheetDrag(onClose);
  const pull = useRef(new Animated.Value(0)).current;
  const tall = useRef(0);
  tall.current = height;
  const listTop = useRef(0);
  useEffect(() => { if (open) { pull.setValue(0); listTop.current = 0; } }, [open, pull]);
  // (T842) the walkthrough's highlight on a row (the Vedder River) rides the list's scroll on the UI thread, and the walk
  // may scroll the row into view (owner on 0.7.12: the box trailed a scroll; the row was under the keyboard and the card)
  const coach = useCoachScroller();
  // (T858) the list itself, for the keyboard's scroll to a highlighted row not drawn yet; the walkthrough's ref beside it
  const list = useRef<FlatList<Row> | null>(null);
  const coachRef = coach.ref;
  const listRef = useCallback((n: FlatList<Row> | null) => { list.current = n; coachRef(n); }, [coachRef]);
  const phone = panel === null;
  const handlePull = usePanGesture(useMemo((): PanGestureConfig => ({
    runOnJS: true, disableReanimated: true, testID: "search-sheet-drag", enabled: phone,
    activeOffsetY: 6, failOffsetX: [-24, 24],
    onUpdate: (e) => pull.setValue(drag.offset(e.translationY)),
    // `canceled`: the system took the drag after it went active — not a release, so it springs back
    onDeactivate: (e) => { if (e.canceled || !drag.release(e.translationY, e.velocityY, tall.current)) springBack(pull); },
  }), [drag, pull, phone]));
  const listPull = usePanGesture(useMemo((): PanGestureConfig => {
    let armed = false;
    return {
      runOnJS: true, disableReanimated: true, testID: "search-list-drag", enabled: phone,
      activeOffsetY: 6, failOffsetX: [-24, 24],
      // only a drag that starts with the list at its top moves the sheet
      onBegin: () => { armed = listTop.current <= 0; },
      onUpdate: (e) => { if (armed) pull.setValue(drag.offset(e.translationY)); },
      onDeactivate: (e) => {
        if (!armed) return;
        armed = false;
        if (e.canceled || !drag.release(e.translationY, e.velocityY, tall.current)) springBack(pull);
      },
    };
  }, [drag, pull, phone]));
  if (open && !shown) setShown(true);
  useEffect(() => {
    const run = Animated.timing(gone, { toValue: open ? 0 : 1, duration: SHEET_MS, useNativeDriver: NATIVE_DRIVER });
    run.start(({ finished }) => { if (finished && !open) setShown(false); });
    return () => run.stop();
  }, [open, gone]);
  useEffect(() => {
    const to = low ? 1 : 0, dim = half ? 0 : 1;
    if (still) { lowered.setValue(to); dimmed.setValue(dim); return; }
    const run = Animated.parallel([Animated.timing(lowered, { toValue: to, duration: SHEET_MS, useNativeDriver: NATIVE_DRIVER }),
                                   Animated.timing(dimmed, { toValue: dim, duration: SHEET_MS, useNativeDriver: NATIVE_DRIVER })]);
    run.start();
    return () => run.stop();
  }, [half, low, still, lowered, dimmed]);
  // (T730, owner 2026-11-16) back from a picked place closes search, as after a water (it used to step to the results
  // with the text kept, and a second back closed): one back returns to the map. The on-screen "← All results" row still
  // steps to the results (`act({ t: "back" })`, SheetRow)
  useBackLayer(open && pick.town !== null, onClose);
  /*
   * ESCAPE CLOSES SEARCH ON A WIDE SCREEN, wherever the focus is (owner 2026-10-22 late): after a pick the field has
   * given up the focus, so the field's own Escape would no longer hear it. Typed or not, a town's list or not, it is
   * the whole search that goes (escapeCloses.web.ts; a dialog over the page keeps its own Escape).
   */
  useEscapeCloses(open && panel !== null && !covered, onClose);

  const rows = useMemo(() => (open ? sheetRows(pick, session, recents) : []), [open, pick, session, recents]);
  // (T2125) aloud: what was found once the typing rests, and what a tap showed on the map behind
  const found = open && session.typed && !pick.town && !pick.selected && !session.busy && !session.failed ? session.results : null;
  const to = pick.selected, chosen = !to || to.kind === "point" ? null : to.kind === "water" ? to.name : to.kind === "place" ? to.place.name : to.cut.words;
  useSay(!found ? null : session.none ? SEARCH_BAR.none : found.waters.length ? SEARCH_BAR.found(rows.filter((r) => r.t === "water" && !r.under).length) : found.places[0]?.name ?? null,
         { again: `${found?.query}`, after: FOUND_MS, first: true });
  useSay(open && chosen !== null ? SEARCH_BAR.shown(chosen) : open && pick.town ? SEARCH_BAR.near(pick.town.name) : null, { first: true });
  // (T858) the highlighted stop kept in view: scrolled to where it is drawn, or (not drawn yet) to its row
  const rowsNow = useRef(rows);
  rowsNow.current = rows;
  useEffect(() => {
    if (active === null || revealStop(active)) return;
    const index = stopRow(rowsNow.current, pick, active);
    if (index >= 0) list.current?.scrollToIndex({ index, viewPosition: 0.5, animated: false });
  }, [active, pick]);
  // (T1418, owner 2026-12-06 "Fix both"; T2100 at every text size) the half sheet is short: the picked row is scrolled to the
  // list's top, under the count, so it and its Open button are in view for the second tap.
  // Keyed on the picked ROW (its key), not its index: another water picked at the same index scrolls too; the same pick
  // re-rendered (a drag, a status update) does not move the list again under the reader.
  const picked = open ? pickedRow(rows, pick) : -1;
  // The list keeps where each row WAS drawn, and a row that only moved is not measured again (web): the picked row then stopped behind the
  // count line. A list whose rows moved is a new list, from its top; one with rows added at its end is not (nor for a head that counts them).
  const drawn = useRef<{ keys: readonly string[]; n: number }>({ keys: [], n: 0 });
  const keys = useMemo(() => rows.map((r) => r.key), [rows]), wasUnder = useRef<ReadonlySet<string>>(new Set());
  if (drawn.current.keys !== keys) {
    // (T2200) a group that opens or closes is the same list, which stays where it is
    const lakesUnder = new Set(rows.flatMap((r) => (r.t === "water" && r.under ? [r.key] : [])));
    const plainKeys = (ks: readonly string[]) => ks.filter((k) => !k.startsWith("lakes:") && !lakesUnder.has(k) && !wasUnder.current.has(k));
    const now = plainKeys(keys), moved = plainKeys(drawn.current.keys).some((k, i) => k !== now[i] && !k.startsWith("wh:"));
    if (moved) listTop.current = 0;
    drawn.current = { keys, n: drawn.current.n + (moved ? 1 : 0) };
    wasUnder.current = lakesUnder;
  }
  const pickedKey = picked >= 0 ? rows[picked]!.key : null;
  const typed = session.results.query ?? "", openGauge = onOpenGauge && ((station: Parameters<typeof onOpenGauge>[0]) => { if (place) place.current = { q: typed, y: listTop.current }; onOpenGauge(station); });
  const [stoodAt] = useState(() => place?.current ?? null), back = stoodAt && stoodAt.y > 0 && stoodAt.q === typed && !session.busy ? stoodAt.y : null, returned = useRef(false);
  useEffect(() => {
    if (back === null || returned.current || !rows.length) return;
    returned.current = true;
    if (place) place.current = null;
    const go = () => list.current?.scrollToOffset({ offset: back, animated: false });
    stay();
    go();
    // and once the rows are drawn; once it stands there the list is the reader's
    goes.current = SETTLE_MS.map((ms) => setTimeout(() => { if (Math.abs(listTop.current - back) < 2) stay(); else go(); }, ms));
  }, [back, rows.length, place]);
  const pickedAt = useRef(picked);
  pickedAt.current = picked;
  // (T2200) a new list starts from its top, so it goes to the picked row too, and so does one whose picked lake took its place in a group only now; one of a
  // group's lakes picked in the half list was pressed in view: it stays
  const stood = useRef<{ low: boolean; n: number; key: string | null }>({ low: false, n: 0, key: null }), at = picked >= 0 ? rows[picked]! : null, under = at?.t === "water" && !!at.under, listNo = drawn.current.n, goes = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stay = useCallback(() => { goes.current.forEach(clearTimeout); goes.current = []; }, []);
  useEffect(() => {
    const was = stood.current;
    stood.current = { low, n: listNo, key: pickedKey };
    if (pickedKey === null || !low || (under && was.low && was.n === listNo && was.key !== pickedKey)) return;
    const go = () => {
      const offset = stopTop(pickedKey);
      if (offset !== null) list.current?.scrollToOffset({ offset, animated: false });
      else if (pickedAt.current >= 0) list.current?.scrollToIndex({ index: pickedAt.current, viewPosition: 0, animated: false });
    };
    go();
    // and again once the rows are measured: a new list knows no row yet, and a phone hears late that one moved. A finger on the list ends it
    goes.current = SETTLE_MS.map((ms) => setTimeout(go, ms));
    return stay;
  }, [pickedKey, low, listNo, under, stay]);
  /*
   * (T2100, owner 2026-12-28 "B: Tap twice") TWO QUICK TAPS. The pick lowers the sheet and moves its row to the top, so the second tap of a
   * quick pair landed on another water's row, or on the map, and opened that one. For a moment after a pick a finger's width round the tap
   * (`tapAt`, in this layer) opens the picked water; every other place, and the panel's ✕ always, does what it says.
   */
  const origin = useRef({ x: 0, y: 0 });   // measured ahead: the second tap may come before an answer
  const [tapAt, setTapAt] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (!tapAt) return;
    const t = setTimeout(() => setTapAt(null), SECOND_TAP_MS);
    return () => clearTimeout(t);
  }, [tapAt]);
  const listData = useMemo(() => ({ pick, active }), [pick, active]);
  if (!shown) return null;
  const drop = Math.round(height * HALF_DROP);
  const short = low && panel !== null ? drop : 0;
  const today = day ?? bcNow();
  const act = (a: SearchAction, press?: GestureResponderEvent) => {
    if (press) {
      const { pageX, pageY } = press.nativeEvent;
      setTapAt({ x: pageX - origin.current.x, y: pageY - origin.current.y });
    }
    onAct(a);
  };
  const pickedNow = low && picked >= 0 ? rows[picked]! : null;
  // never over the bar above the sheet, nor in the column of the panel's ✕
  const over = tapAt && { left: tapAt.x - MIN_HIT, top: Math.max(tapAt.y - MIN_HIT, top + SHEET_GAP),
                          right: Math.min(tapAt.x + MIN_HIT, panel === null ? Infinity : TOP_BAR.side + panel - CLOSE_COLUMN), bottom: tapAt.y + MIN_HIT };
  return (
    <>
      {/* THE DIM, over the map and under the sheet: while choosing only; it lifts at half so the map is clear */}
      <Animated.View testID="search-dim" pointerEvents="none" ref={layer as never}
                     onLayout={() => layer.current?.measure((_x, _y, _w, _h, x, y) => { origin.current = { x, y }; })}
                     style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
                              backgroundColor: palette.scrim,
                              opacity: Animated.multiply(gone.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
                                                         dimmed) }} />
      <Animated.View testID={`search-sheet-${session.size}`} {...resultsProps()}
                     onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
                     style={{ position: "absolute", top: top + SHEET_GAP, bottom: 0,
                              ...(panel === null ? { left: 0, right: 0 }
                                : { left: TOP_BAR.side, width: panel, borderLeftWidth: 1.5, borderRightWidth: 1.5,
                                    borderLeftColor: palette.ink, borderRightColor: palette.ink }),
                              backgroundColor: palette.card, borderTopWidth: 1.5, borderTopColor: palette.ink,
                              opacity: still ? gone.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) : 1,
                              transform: [{ translateY: Animated.add(Animated.add(
                                still ? 0 : gone.interpolate({ inputRange: [0, 1], outputRange: [0, height || 900] }),
                                lowered.interpolate({ inputRange: [0, 1], outputRange: [0, drop] })), pull) }] }}>
        {/* the grabber: says this is a sheet over the map, not a page — and (T730) on a phone it is what a swipe down pulls */}
        {!plain && <GestureDetector gesture={handlePull} touchAction="none">
          <View testID="search-sheet-handle" style={{ alignItems: "center", paddingTop: 7, paddingBottom: 3 }}>
            <View style={{ width: 38, height: 4, backgroundColor: palette.line2 }} />
          </View>
        </GestureDetector>}
        {panel !== null ? (
          /*
           * A WIDE SCREEN'S PANEL CLOSES FROM ITS TOP-RIGHT (owner 2026-10-22 late): the ✕ sits by the results, where the
           * eye is, not in the field (whose ✕ only clears) nor across the screen. The count moves left of it.
           */
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 6,
                         paddingLeft: 18, paddingRight: 6 }}>
            {!plain && !pick.town && total !== undefined && (
              <Text style={{ ...TYPE.section, color: palette.faint }}>{count(total, SEARCH_BAR.namedWaters)}</Text>
            )}
            <Pressable {...hitProps({ w: 44, h: 44 })} testID="search-panel-close" onPress={onClose} accessibilityRole="button"
                       accessibilityLabel={SEARCH_BAR.close}
                       style={({ pressed }) => ({ width: 44, height: 44, alignItems: "center", justifyContent: "center",
                                                  borderRadius: palette.r.box,
                                                  backgroundColor: pressed ? palette.wash : "transparent" })}>
              <Icon name="close" colour={palette.ink} size={24} />
            </Pressable>
          </View>
        ) : !pick.town && total !== undefined && (
          <View style={{ flexDirection: "row", justifyContent: "flex-end", paddingHorizontal: 18, paddingBottom: 2 }}>
            <Text style={{ ...TYPE.section, color: palette.faint }}>{count(total, SEARCH_BAR.namedWaters)}</Text>
          </View>
        )}
        {session.busy ? (
          <LoadingState palette={palette} size={86} label={SEARCH_BAR.searching}
                        style={{ alignItems: "center", paddingVertical: 28 }} />
        ) : (
          <GestureDetector gesture={listPull}>
            {/* (T440's lesson) a real view between the pan's detector and the list's own: drawn as its direct child, Android
                left the list out of the accessibility tree */}
            <View testID="search-list-frame" collapsable={false} onTouchMove={stay}   // the web's list tells of no drag
                  // (T1703) a wide screen's list ENDS where the window does: with its lower part below the edge, Tab onto a row there made
                  // the browser scroll the whole app up. A phone's keeps its room below: its sheet is dragged up by the finger
                  style={{ flex: 1, marginBottom: short }}>
              <CoachScrollContext.Provider value={coach.scroller}>
              <FlatList
                key={drawn.current.n}
                ref={listRef}
                testID="search-list"
                data={rows}
                initialNumToRender={back === null ? undefined : Math.min(rows.length, Math.ceil((back + tallWindow) / MIN_HIT))}
                keyExtractor={(r) => r.key}
                keyboardShouldPersistTaps="handled"
                // the list's own scroll runs beside the pull (neither cancels the other); `bounces` off: at the top a
                // downward pull moves the sheet, not an iOS overscroll of the list
                simultaneousWith={listPull} bounces={false} scrollEventThrottle={16}
                onScrollBeginDrag={stay}
                onScroll={(e) => { listTop.current = e.nativeEvent.contentOffset.y; coach.track(listTop.current); }}
                // at half the sheet's lower part is below the screen's edge: the list ends where the screen does
                contentContainerStyle={{ paddingBottom: low ? drop - short : keyboardRoom }}
                extraData={listData}
                // (T858) a highlighted row past what is drawn: near it by the rows' average height, then drawn and revealed
                onScrollToIndexFailed={(f) => list.current?.scrollToOffset({ offset: f.averageItemLength * f.index, animated: false })}
                renderItem={({ item: r }) => (
                  <SheetRow r={r} palette={palette} pick={pick} act={act} onOpenWater={onOpenWater} onOpenPlace={onOpenPlace} onOpenGauge={openGauge} onAddSpot={onAddSpot}
                            dots={{ source, index: statusIndex, facts: salmon, salmon: salmonView, on: today, day }} onRecent={onRecent}
                            onClearRecents={onClearRecents} active={active} />
                )}
              />
              </CoachScrollContext.Provider>
            </View>
          </GestureDetector>
        )}
      </Animated.View>
      {over && pickedNow && over.right > over.left && over.bottom > over.top && (
        // a screen reader and a keyboard use the row and its button: this is for the finger alone
        <Pressable {...hitProps({ w: 2 * MIN_HIT, h: 2 * MIN_HIT })} testID="search-second-tap" accessible={false} aria-hidden focusable={false} tabIndex={-1}
                   onPress={() => { setTapAt(null); openRow(pickedNow, pick, { onOpenWater, onOpenPlace, onOpenGauge }); }}
                   style={{ position: "absolute", left: over.left, top: over.top, width: over.right - over.left, height: over.bottom - over.top }} />
      )}
    </>
  );
}

/** A drag let go short of closing: the sheet springs back to where it stands. */
const springBack = (v: Animated.Value) => Animated.spring(v, { toValue: 0, useNativeDriver: NATIVE_DRIVER, bounciness: 0 }).start();
