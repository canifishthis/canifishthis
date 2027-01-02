/**
 * THE WATER'S MAP VIEW (P15), drawn to the prototype's water map (`design/regs-v11.html` `mapHtml` / `markPop`): the real
 * map with the part you are on lit (`selected`) and the rest of the water lit as `water`, the camera on the part's box,
 * the boundary marks (T985: and the mouth's, "Flows into <water>" on the mouth part), ⤢ Whole river / lake, and under the map the bar — where the part sits, its name, ▼ Downstream /
 * ▲ Upstream (the ends disabled: "Lowest part" / "Highest part"), "Flows into <water> ›" at the mouth, and "Show
 * regulations for this part".
 *
 * Every value is `useWaterMap`'s (@app/ui): this draws the view model and hands the reader's taps back as actions. The
 * geometry is the tiles' only; the part's section ids and box come from the release.
 *
 * What leaves the water map is the caller's (the Shell's route): the exit opens the receiving water, "Show regulations"
 * returns to the Regulations view on the part, a tap on another water opens it, ▲ / ▼ off the end into the water this
 * one goes on from or as opens that water's map (`onCross`), and every step to another part is the frame's part
 * (`onPart`) — so the Regulations and Conditions views agree with the map.
 */
import { LoadingState } from "../LoadingState";
import { useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import type { MapProps } from "@app/map";
import { ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance, type ViewInstance } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { NET_WORDS, PART_FIT_MAX_ZOOM, WATER_MAP_WORDS, DAY_LABELS, bcNow, imperialDeep, loadFailure, partSays, placeLine, type PartAnswer } from "@app/core";
import type { ItemId, SectionId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { inSeasonSections, isReleaseFault, markTap, withLabelRoom, useAskAgain, useAsync, useRetried, useBackLayer, useFrameViewQuiet, useInSeasonPlaced, useKeptWhilePending, usePartAnswers, useRegsStore, useReleaseLines, useSalmonKey, useTidalWaterMap, useUnits, useWaterMap,
         type WaterMapPartVM, type WaterMapVM, type WaterMapAction } from "@app/ui";
import { MapScreen } from "../MapScreen";
import { EdgeStrip } from "../EdgeStrip";
import { useInPane, useSplitReport, useTwoSides, WaterInset, WaterSplit } from "../WaterFrame";
import { Button } from "../Button";
import { Icon } from "../icons";
import { useHeldStep } from "../heldMap";
import { FactsWindowCover } from "../shell/FactsWindowCover";
import { useDrawnCover } from "../shell/drawnCover";
import { WATER_MAP_COVER_ON } from "./waterMapCoverOn";
import { useCorridorSave } from "../corridors/useCorridorSave";
import { PICK_SAVE } from "../corridors/pickWait";
import { reachBox, useReachGroup } from "@app/ui/reachMap";
import { useReachLine } from "./useReachLine";
import { useTestbedFlag } from "../testbedFlag";
import { CAPPED_SCALE, LABEL_SCALE, TYPE } from "../type";
import { useCappedScale } from "../textScale";
import { SPACE, type Palette } from "../theme";
import { toneColour } from "../tone";
import { useCoachTarget } from "../CoachMarks";
import { BAR_AREA_MIN, LIST_MAX, partsRoom } from "./partsRoom";
import { useLowWindow, usePageHeight } from "../lowWindow";
import { useBarFloor } from "./useBarFloor";
import { PANE_HOLD_MS, usePaneMap, usePaneReady } from "../shell/paneReveal";
import type { PaneFlow } from "../shell/usePaneFlow";
import { PaneKey } from "../shell/PaneKey";
import { ClosedLandKey } from "../shell/KeyBody";
import { MapNote } from "../info/FactsMapBar";
import { arrowFocusProps, focusList } from "../arrowFocus";
import { useEscapeClosesFirst } from "../escapeCloses";
import { LeaveSheet } from "./LeaveSheet";
import { usePublishWaterPlace } from "./waterPlace";
import { useNarrowWindow } from "../NameValue";

/** The map's own props: everything the water map does not decide. */
export type WaterMapMapProps = Omit<ComponentProps<typeof MapScreen>,
  "palette" | "highlight" | "inSeason" | "water" | "waterLine" | "selection" | "focus" | "near" | "marks" | "onPressMark" | "fit" | "onPressFeature">;

const NO_NEAR: readonly SectionId[] = [];

/** (T2125, look-large) at a larger text size the steps' words may take three lines; the room is kept at every water, so the buttons never move */
const stepLines = (scale: number) => (scale > 1 ? 3 : 2);
/** (T875) ▼ / ▲'s height: the room of `stepLines` at the reader's text size (capped at
 *  `CAPPED_SCALE`, as the words are), and the padding and border, so a one-line pair ("Downstream" / "Upstream") is as
 *  tall as a pair that wraps ("Upstream into Chilliwack River"). 53 px at 1×. */
const stepHeight = (scale: number) => stepLines(scale) * TYPE.bodyStrong.lineHeight * scale + 2 * 4 + 2 * 1.5;

/** (T1418 "C") the map's share of the Map tab under the short card (the owner's mock: about a third) */
const GROWN_MAP = "34%";
/** (T1687) and in a low window, where a third of what is left would be a strip */
const LOW_MAP = "56%";
/** (T2211) the "No entry" line covering more of the map than this leaves the river too little room */
const LOW_SHARE = 0.25;
/** …and more than this leaves no room over it: a fit into a few px zoomed out to the whole coast (the Mac, Android at twice the text size), so the river keeps its plain frame */
const MOST_SHARE = 0.45;
/** (T2024) the map's share of a computer's map pane over an open list, and what its bar holds beside the list (px) */
const PANE_MAP = 0.4, PANE_BAR = 240;

/** (T2105) how long the list of parts stays lit once the card has asked for it, ms */
const PARTS_LIT_MS = 1500;

/** The part's (or a tidal water's) name under the map: one style for every bar */
const NAME = { ...TYPE.name, fontSize: 19, lineHeight: 23, marginTop: 2 };

/** (T1545) the half-width, metres, of the frame round the tap on an unnamed reach's Map tab (about the stretch the save window reads) */
const UNNAMED_FRAME_M = 1000;
/** (T1545) the box with a sixth of it added on each side, so the lit line is never at the map's edge or under its buttons */
const padBox = (b: readonly [number, number, number, number]): [number, number, number, number] => {
  const x = (b[2] - b[0]) / 6 || 0.0005, y = (b[3] - b[1]) / 6 || 0.0005;
  return [b[0] - x, b[1] - y, b[2] + x, b[3] + y];
};
/** (T1545) a part is framed no closer than z12 (`PART_FIT_MAX_ZOOM`); the device log shows the unnamed Map tab's camera sat at z12 with nothing lit, so its frame may go closer (z14) */
const UNNAMED_FIT_MAX_ZOOM = 14;

/** What the map of a water is opened with. */
interface WaterMapProps {
  loader: ReleaseLoader | null;
  /** The water; null: an UNNAMED reach (T1545), the map of its one section `tapSid`, framed round `at` (`reachMap.ts`) */
  item: ItemId | null;
  at?: { lat: number; lon: number } | null;
  /** The frame's part (null: the part the Regulations view opens for `tapSid`). */
  part: number | null;
  tapSid: SectionId | null;
  palette: Palette;
  map: WaterMapMapProps;
  /** "Flows into …": the receiving water, at the part the mouth meets. */
  onOpenWater: (item: ItemId, part: number | null) => void;
  /** (T2100, owner 2026-12-28 "A: Conditions") the view the big button opens: the tab the water was opened from (`tabView`) */
  askView?: "regs" | "conditions" | "info";
  /** The big button: that view on the part (another item for a split lake's closure area). */
  onShowRegs: (item: ItemId, partIx: number) => void;
  /** A tap on a section that is not this water's, and (T369) where on it: the opened frame's "you are here". */
  onOtherSection: (sid: SectionId, at: { lat: number; lon: number } | null) => void;
  /** ▲ / ▼ into the water this one goes on from or as (`water_continue`), at its part there. */
  onCross: (item: ItemId, part: number) => void;
  /** A step to another part: the frame's part from now on (a split lake's other area: that water). */
  onPart?: (item: ItemId, partIx: number) => void;
  /** (T203, T369 D7) The frame's ⤢: framed on the whole water (a search result's, or ⤢ pressed). */
  whole?: boolean;
  /** (T369 D7) ⤢ pressed: the frame's `whole` toggled (the route's `whole`), so it outlives this view. */
  onWhole?: () => void;
  /** (T520) THE day (the Shell's map day; null = today): the in-season changes outlined are those in force then */
  day?: Date | null;
  /** (T1140) opened from a head's line to the list of parts (`WaterFrame.parts`): the list starts open */
  listOpen?: boolean | number | "asked";
  /** (T2196) beside a river's Conditions tab: the flow of every river in place of the rules, no water greyed, the part edged in pink */
  flow?: Omit<PaneFlow, "note"> | null;
}

/**
 * (T2005, r82-lost-1) A LOST FILE OF THE WATER'S MAP IS ASKED AGAIN: by itself (`useRetried`), when the line comes back, and on Try again.
 * Each try opens the view anew, so every read runs again (the loader forgets a failed one, T254); what it says stands in between.
 */
export function WaterMapView(p: WaterMapProps) {
  const ask = useAskAgain();
  const [read, setRead] = useState<"loading" | "ready" | "failed">("loading");
  const lost = useRetried(ask, read, `${p.item ?? ""}|${p.part ?? ""}|${p.tapSid ?? ""}`);
  return <WaterMapBody key={ask.n} {...p} lost={lost} again={ask.again} onRead={setRead} />;
}

function WaterMapBody({ loader, item, part, tapSid, at = null, palette, map, onOpenWater, askView = "regs", onShowRegs, onOtherSection,
                               onCross, onPart, whole = false, onWhole, day = null, listOpen = false, flow = null, lost, again, onRead }: WaterMapProps & {
  /** a read failed and none has answered since */ lost: boolean; again: () => void; onRead: (state: "loading" | "ready" | "failed") => void;
}) {
  const sides = useTwoSides(), split = sides === "wide", sideways = sides === "sideways";
  const report = useSplitReport();
  const store = useRegsStore(loader);
  // (T228, T517) parts of one run join only where salmon (the live DFO feed over the release) reads them alike
  const salmonKey = useSalmonKey(loader, store.value ?? null, item);
  // (T1545) an unnamed reach: its group of one part, made from the release's lines (`reachMap.ts`); a named water reads its own
  const reach = useReachGroup(store.value ?? null, loader, tapSid, at, item === null);
  const wm = useWaterMap(store.value ?? null, item, part, tapSid, onPart, whole, salmonKey, onWhole, loader, listOpen,
                         item === null ? reach : null);
  // (T2016) the ends of a part say feet too where Imperial is chosen, as its Rules page does
  const units = useUnits();
  const vm = useMemo(() => (wm.value?.vm ? imperialDeep(wm.value.vm, units) : null), [wm.value?.vm, units]);
  const act = wm.value?.act ?? (() => {});
  // (T518) the provincial in-season changes on this water today, outlined on exactly their sections (the banner's own
  // coverage, `useInSeasonPlaced`: one load path)
  const lines = useReleaseLines(loader);
  // the answer names the water it is for: `useAsync` keeps the last key's answer while the next loads
  const ordQ = useAsync(async () => ({ item, ord: item === null ? null : await store.value!.itemOrd(item) }), `inseason-ord:${item}`,
                        !!store.value);
  const ord = ordQ.state === "ready" && ordQ.value.item === item ? ordQ.value.ord : null;
  // (T520) on THE day the Regulations view reads (the Shell's map day): the banner and the outline agree
  const { covers, pending } = useInSeasonPlaced(store.value ?? null, lines, ord === null || item === null ? null : { item, ord, pieces: null }, day);
  const inSeason = useMemo(() => (vm && covers.length ? inSeasonSections(covers, [...vm.selected, ...vm.water]) : NO_NEAR),
    [covers, vm?.selected, vm?.water]);
  // (T2101) the sections a notice in force that day covers; null while that is not known
  const noticed = useMemo(() => (vm && ord !== null && !pending
    ? inSeasonSections(covers.filter((c) => c.change.phase !== "upcoming"), [...vm.selected, ...vm.water]) : null), [covers, pending, ord, vm?.selected, vm?.water]);
  const answers = usePartAnswers(loader, store.value ?? null, vm, map.status ?? null, item, noticed);
  // (T459) the water this one flows into stays in colour (muted) while every other water is grey; the test bed's
  // `receiving` switch draws it grey too, for the owner's pick between the two (shots in app/tools/testbed/out/t459/)
  const receivingKept = useTestbedFlag("receiving", true);
  const near = receivingKept ? wm.value?.receiving : undefined;
  // (T466) the walkthrough's closed example is reached with ▲ and opened with "Show regulations": its "Show me" presses
  // them as the reader's tap does (the same handlers), and it rings them
  const step = (dir: "up" | "down") => {
    const st = vm?.[dir];
    if (!st || st.disabled) return;
    if (st.cross) onCross(st.cross.item as ItemId, st.cross.part); else act({ type: dir });
  };
  const regsRing = useCoachTarget("map:regs");
  const askLabel = WATER_MAP_WORDS.show(askView, "part");
  // (T1483, owner 2026-12-10 "A: sheet") a step that LEAVES for another stream asks first: "Go to <water>?" (a step inside the water never asks)
  const [ask, setAsk] = useState<{ name: string; go: () => void } | null>(null);
  // (T1418) the reader's text size
  const textScale = useCappedScale();
  // (T1418, owner 2026-12-06 "C") from LABEL_SCALE (1.3x) up a phone's bar is a SHORT CARD under a map that keeps its share
  // (`GROWN_MAP`): the part's name whole, ▼ / ▲ stacked full width, "Show regulations", the satellite row, and a
  // "More about this water" row holding the parts, the where line, the exit and the report. The default size is as before.
  const grown = textScale >= LABEL_SCALE && !split;
  const low = useLowWindow() && !split;
  // (T2024) the map pane of a computer's page: in a low window the open list of parts leaves the map its share, three rows at least
  const pageH = usePageHeight(), inPane = useInPane();
  // (T2026) an upright phone's: by the room the view has under its header
  const [areaH, setAreaH] = useState(0);
  const room = !inPane && !sides && areaH > 0 && pageH > 0 ? partsRoom(areaH, pageH) : null;
  const listMax = inPane && pageH > 0 ? Math.round(Math.min(LIST_MAX, Math.max(132, pageH * (1 - PANE_MAP) - PANE_BAR))) : room?.list;
  const [more, setMore] = useState(false);
  // (review) another water opens with its More row shut (the view is not remounted for a new water)
  useEffect(() => { setMore(false); }, [item]);
  // (T688) a wholly tidal water lists no part, so the map has no view model: it frames the water itself and says what is
  // true (a tidal water), instead of keeping the last water's camera under "not available"
  // (T1687) the part the frame is on, as `useWaterMap` reads it: named by the link, or the tap's
  const framePart = useFrameViewQuiet(store.value ?? null, { item, part, tapSid, at: null }).value?.part ?? part;
  const td = useTidalWaterMap(store.value ?? null, item, !!store.value && wm.state === "ready" && vm === null, framePart);
  const tidal = td.value;
  const status = store.error || wm.error || td.error ? WATER_MAP_WORDS.unavailable
    : wm.state === "loading" || store.state === "loading" || td.state === "loading" ? WATER_MAP_WORDS.loading
    : vm === null && tidal === null ? WATER_MAP_WORDS.unavailable : null;
  // (T2005) only what asking again can mend: a release that refuses, or a part its water does not hold, stays as it is
  const fault = store.error ?? wm.error ?? td.error;
  const reads = fault ? (loadFailure(fault, "").retry && !isReleaseFault(fault) ? "failed" : "ready") : status === WATER_MAP_WORDS.loading ? "loading" : "ready";
  useEffect(() => { onRead(reads); }, [reads, onRead]);
  // (T508) DRAWN WHOLE: the bar with the part's view model (or the words that say it is unavailable), and the map
  // with that part lit and framed (`usePaneMap`, armed only once the view model hands the map its part: a first draw of
  // nothing never counts) — what a pane held over the browse map waits for (`shell/paneReveal.ts`)
  usePaneReady(status !== WATER_MAP_WORDS.loading);
  const armed = vm !== null || tidal !== null || status === WATER_MAP_WORDS.unavailable;
  const paneDrawn = usePaneMap(armed);
  // (T1629) a phone covers this map until its first whole draw: a new map's surface shows the kept browse map through it till then
  const cover = useDrawnCover(WATER_MAP_COVER_ON, armed, "water's map");
  const coverDrawn = cover.drawn;
  const onDrawn = useMemo(() => (paneDrawn && coverDrawn ? () => { paneDrawn(); coverDrawn(); } : paneDrawn ?? coverDrawn),
    [paneDrawn, coverDrawn]);
  /*
   * (T731, owner 2026-11-14: "you click upstream or downstream it is like menus briefly close at bottom and cause a flash
   * of a resize then rerender") A STEP CHANGES THE BAR IN PLACE. A step into another water (▲ / ▼ `onCross`, a split
   * lake's other area) moves the frame to a water whose group is not read yet, and for that read the bar drew its
   * loading state: the steps, the name and "Show regulations" went, the bar shrank to a spinner, the map above it grew
   * into the room (a resize, and a refit on a phone), then all of it came back. Now what was last drawn — the bar and
   * everything the map is handed — stays while the next water is read, inert (no press reaches the last water's
   * handlers) and busy to a screen reader, then the new part is drawn into the same bar and the map glides to it. Not on
   * a first open (nothing drawn yet: the waiting state, held over the browse map as before), and never past
   * `PANE_HOLD_MS`: a slow read then says it is loading.
   */
  const shown = useKeptWhilePending({ vm, tidal, status, act, near, inSeason, answers }, status === WATER_MAP_WORDS.loading, PANE_HOLD_MS);
  const kept = shown.kept;
  const d = shown.value;
  const dv = d.vm, dt = d.tidal;
  // (T2005) NO MAP OF ANOTHER PLACE: with no part and no water to frame, the map stood where the app starts, under this water's name
  const noPlace = dv === null && dt === null;
  const unplaced = noPlace && d.status === WATER_MAP_WORDS.unavailable;
  useEffect(() => { if (unplaced) onDrawn?.(); }, [unplaced, onDrawn]);   // a pane that waits for the map's first draw waits for none
  const dayLine = DAY_LABELS.map(day, bcNow());
  // (T1483) the part's place stands under the water's name in the top bar (the bar here no longer repeats the name)
  usePublishWaterPlace(dv ? ((dv.onePart ? dv.where : placeLine(dv.shown)) ?? "") : null);   // "": no place, the room is still held
  // (T731) a step into another water keeps the bar's height (an open parts list, a water with no exit: T875 holds the rest)
  const floor = useBarFloor(dv ? dv.regs.item : dt ? dt.regs.item : null, dv ? (dv.steps ? "steps" : dv.exit ? "exit-step" : "no-steps") : "tidal");
  // (T1411) a phone's satellite corridor of this water: the whole water's sections and its parts' (the web: none, by file)
  // (T1531) and the open part: what is saved is told of it
  // (T1540) none while a step's read keeps the last water's map: never this water's id on the last one's sections (a window
  // opened then read the last water's line)
  // (T2016) its part keeps the name with no feet: it is saved on the device and compared with later names, whatever the units then
  const rawName = wm.value?.vm?.shown ?? null, rawNames = wm.value?.vm?.partNames;
  const corridorWater = useMemo(() => dv && rawName !== null && dv.wholeBounds && !kept
    ? { item: item ?? dv.regs.item, name: dv.waterName, kind: dv.kind, sections: [...dv.selected, ...dv.water], partSids: dv.partSids, partBoxes: dv.partBoxes, box: dv.wholeBounds,
        selected: dv.selected, partBox: dv.partBox, partName: rawName, partNames: rawNames, partSides: dv.partSides, mouth: dv.mouthAt, at: map.at, ...(item === null ? { tight: true } : {}) } : null, [dv, rawName, rawNames, item, kept, map.at]);
  const save = useCorridorSave(corridorWater, palette);
  // (T1545) a phone's unnamed reach: its own line, read as the save window reads it, drawn lit and framed (the web reads none)
  const reachLine = useReachLine(item === null && !!dv && !kept, dv?.fitKey ?? "", map.at, dv?.selected ?? [], dv?.wholeBounds ?? null);
  const held = useHeldStep() !== null;   // (T1537) a held map has no download button

  // (T2120) the map begins at the window's left edge: not beside the words (T752, T1817), nor in a computer's pane
  const beside = sideways && !save.panel, atEdge = !split && !beside && !inPane;
  // the rules' own feeds are taken off the map while it shows the flow
  const flowMap = flow && { modes: flow.modes, standing: flow.standing, known: flow.known, conditions: flow.conditions, gauges: flow.gauges, hide: flow.hide, show: flow.show,
                            status: null, salmon: null, halves: null, closedParts: null };
  // (T2211) the red hatching is named while it is in view: on the map's foot, so the map's own size never follows it
  const [closedLand, setClosedLand] = useState(false);
  // (T443) a part in its country, framed the same however it was reached (the first open, a step)
  // (T1411, pick A; T1531) while a satellite corridor is chosen, the whole water it is cut from, with room round it: a ring at an end is never at the map's edge or under its buttons
  const fit: MapProps["fit"] = dv && save.frame ? { key: `${dv.fitKey}:save${save.whole ? "-whole" : ""}`, bbox: withLabelRoom(save.frame, true),
                                              refine: false, maxZoom: PART_FIT_MAX_ZOOM }
    // (T1545) an unnamed reach is framed round the tap, not on its whole span: a section can run for tens of km and the
    // frame then opened at z8, where its line is not in the tiles (device log); the window frames the stretch it reads
    : dv && reachLine ? { key: `${dv.fitKey}:line`, bbox: padBox(reachLine.frame), refine: false, maxZoom: UNNAMED_FIT_MAX_ZOOM }
    : dv ? { key: dv.fitKey, bbox: item === null && at ? reachBox(at, UNNAMED_FRAME_M) : dv.bounds, refine: false,
        maxZoom: item === null ? UNNAMED_FIT_MAX_ZOOM : PART_FIT_MAX_ZOOM }
    : dt ? { key: dt.fitKey, bbox: dt.bounds, refine: false, maxZoom: PART_FIT_MAX_ZOOM } : null;
  // on a low map that line lies over the river, so the river is framed above it: from its first showing on, or the two would take turns
  const [noted, setNoted] = useState<string | null>(null), [noteShare, setNoteShare] = useState(0), named = closedLand && !flow && !save.panel, fitKey = fit?.key ?? null;
  useEffect(() => { if (named) setNoted(fitKey); }, [named, fitKey]);
  const noteRoom = (f: MapProps["fit"]): MapProps["fit"] => (f && f.key === noted && noteShare > LOW_SHARE && noteShare <= MOST_SHARE ? { ...f, cover: { top: 0, sheet: noteShare } } : f);
  const mapPane = (
      <View style={split ? { flex: 1, minWidth: 0, minHeight: 0 } : { flex: 1 }}>
        {!unplaced && <MapScreen palette={palette} {...map} onDrawn={onDrawn} compact onClosedLand={flow ? undefined : setClosedLand}
                   // (T1502, T1564 pick D) the satellite's own place: a download button in the map's right column, under Layers (and under
                   // the locate button where it shows), so the credits "i" keeps the bottom-right corner alone
                   railBelow={dv && !held && !save.panel && save.rail ? save.rail : undefined}
                   // (T1411) while a satellite corridor's stretch is chosen, the whole water is lit under it
                   highlight={save.lit ?? dv?.selected ?? []}
                   // (T1411, pick A) and the stretch is drawn on the river, its two rings dragged along it
                   stretch={save.stretch}
                   litLine={reachLine?.lines}
                   inSeason={flow ? undefined : d.inSeason}
                   // (T2196) the water's other parts are not faded there: each wears its own flow
                   water={flow ? NO_NEAR : dv?.water ?? []}
                   // (T175) the whole water's line at every zoom, (T1742) read from the atlas file by the water's own box
                   // (T1545) an unnamed reach has no kept line at any zoom yet: the map steps in about the tap, a point on it, until its tiles carry it
                   waterLine={dv ? { sections: [...dv.selected, ...dv.water], ...(item === null ? { at } : { box: dv.wholeBounds }) } : undefined}
                   selection={flow ? "outline" : "dim"}
                   // (T459) step mode: every other water grey, the receiving water kept
                   focus={!flow} near={d.near ?? NO_NEAR}
                   {...flowMap}
                   marks={dv?.marks.map((m) => ({ lon: m.lon, lat: m.lat, label: m.label, a11y: m.a11y, on: m.on })) ?? []}
                   onPressMark={(i) => {
                     const m = dv?.marks[i];
                     if (!m || kept) return;
                     // (T985) a boundary opens its words; the mouth what the bar's "Flows into" link opens (tidal: nothing)
                     const t = markTap(m);
                     if (t && "open" in t) onOpenWater(t.open.item as ItemId, t.open.part);
                     else if (t) d.act(t.act);
                   }}
                   fit={noteRoom(fit)}
                   onPressFeature={(_layer, id, lat, lon) => {
                     // (T731) the last water's map while the next is read: its sections are not this frame's to step on
                     if (kept) return;
                     const sid = Number(id);
                     // (T1545) the water to save, picked on the map: the plain tap's hit-test found it, no card opens
                     if (PICK_SAVE.tap(sid, lat !== undefined && lon !== undefined ? { lat, lon } : null)) return;
                     if (save.tap(sid)) return;   // (T1411) the river under a satellite corridor's rings
                     if (vm && (vm.selected.includes(sid) || vm.water.includes(sid))) act({ type: "section", sid });
                     else onOtherSection(sid as SectionId, lat !== undefined && lon !== undefined ? { lat, lon } : null);
                   }} />}
        {flow && !unplaced && <PaneKey palette={palette} theme={map.theme} clarity={flow.clarity} gauges={flow.gauges !== undefined} />}
        {named && (
          <MapNote palette={palette} onShare={setNoteShare}><ClosedLandKey palette={palette} theme={map.theme} /></MapNote>
        )}
        {atEdge && <EdgeStrip />}
        {/* the map is read ahead under its cover while the place is on its way */}
        {noPlace && !unplaced && <FactsWindowCover palette={palette} testID="water-map-waiting" />}
        {unplaced && <View testID="water-map-no-place" style={{ flex: 1, backgroundColor: palette.tint }} />}
        {cover.covered && <FactsWindowCover palette={palette} testID="water-map-cover" />}
        {/* (T731) a kept bar is the part stepped FROM: the mark the step closed is not drawn again */}
        {!kept && vm?.pop && <MarkPop vm={vm} palette={palette} act={act} />}
      </View>
  );
  /*
   * (T875, owner 2026-11-18: "The ui shifts here when moving upstream in desktop too") THE ▼ / ▲ STEPS STAY PUT, part to
   * part and water to water: they are measured from the edge the bar is anchored to, and only fixed-height rows lie
   * between them and it. The desktop's text column hangs from the top of the split, so the steps head it; everything
   * whose height a part decides (the parts row, the where line, the name, an open list) is below them. The phone's bar
   * stands on the foot of the screen (the map takes what is left above it), so there the steps keep their place above
   * "Show regulations" and the exit's place (held at every part of every water), the bar's own content stands on its foot
   * (`justifyContent: "flex-end"`: room the T731 floor adds goes above it, not under it), and a water of one part holds
   * the parts row's place with a quiet line (`PartsOne`), so the bar and the map above it keep their size too.
   */
  /**
   * (T1483) A STEP'S WORDS AND PRESS. At the mouth the lower step is "Flows into <water>" (the old exit line, folded into it: tidal water
   * is only said, disabled); a step into another water is "Downstream into <water>". Both ask first (`LeaveSheet`).
   */
  const stepOf = (v: WaterMapVM, dir: "up" | "down") => {
    const st = v[dir];
    const exit = dir === "down" && st.disabled && v.exit ? v.exit : null;
    if (exit) {
      const nm = exit.name;
      return { label: exit.label, aria: exit.label, disabled: !!exit.tidal,
               onPress: () => { if (!kept) setAsk({ name: nm, go: () => onOpenWater(exit.item as ItemId, exit.part) }); } };
    }
    if (st.cross) {
      const nm = st.cross.name;
      return { label: st.label, aria: st.aria, disabled: st.disabled,
               onPress: () => { if (!kept) setAsk({ name: nm, go: () => onCross(st.cross!.item as ItemId, st.cross!.part) }); } };
    }
    return { label: st.label, aria: st.aria, disabled: st.disabled, onPress: () => step(dir) };
  };
  // (T1347) a lake has no up or down; (T1483) a lake that flows into a river still has its "Flows into X" step, alone
  // (T2011) in a narrow window (a phone's browser at 200 % page zoom) one above the other: side by side "Downstream" broke in letters
  const narrow = useNarrowWindow();
  const steps = (v: WaterMapVM, stacked = narrow) => !v.steps && !v.exit ? null : (
    <View style={{ flexDirection: stacked ? "column" : "row", gap: SPACE.s2, ...(split ? { marginBottom: 12 } : { marginTop: 10 }) }}
          testID="water-map-steps">
      {(v.steps ? ["down", "up"] as const : ["down"] as const).map((dir) => {
        const st = stepOf(v, dir);
        return <Step key={dir} dir={dir} palette={palette} label={st.label} aria={st.aria} disabled={st.disabled} onPress={st.onPress} stacked={stacked} />;
      })}
    </View>
  );
  // (T1418 "C") the short card's "More about this water": a 44 px toggle; open, what the default bar has under its name
  // (the parts row, the where line, the exit, the report). A list of parts opened from a head's line (T1140) opens it too.
  // An open list keeps More open after it closes again (its own toggle): the reader stays where they were.
  const listShown = !!dv?.list?.open;
  useEffect(() => { if (listShown) setMore(true); }, [listShown]);
  // (T2105) "Other parts of this water have different rules" on the card beside this map: the list it opens is lit for a moment and takes the keyboard
  const parts = useRef<ViewInstance>(null), answered = useRef(0);
  const [lit, setLit] = useState(0);
  const asked = inPane && typeof listOpen === "number" ? listOpen : 0;
  useEffect(() => {
    if (!asked || !listShown || answered.current === asked) return;
    answered.current = asked;
    setLit(asked);
    focusList(parts.current);
  }, [asked, listShown]);
  useEffect(() => {
    if (!lit) return;
    const t = setTimeout(() => setLit(0), PARTS_LIT_MS);
    return () => clearTimeout(t);
  }, [lit]);
  const moreOpen = more || listShown;
  // the frame stands outside the row's own box: nothing moves when it comes or goes, and the row keeps the bar's gutter
  const partsRow = (v: WaterMapVM, max?: number) => {
    const row = <Parts vm={v} answers={d.answers} palette={palette} act={d.act} split={false} max={max} />;
    return !inPane ? row : (
      <View ref={parts} testID={lit ? "parts-lit" : undefined}
            style={{ flexShrink: 1, minHeight: 0, ...(lit ? { backgroundColor: palette.tint, outlineWidth: 2, outlineStyle: "solid" as const, outlineColor: palette.accent } : {}) }}>
        {row}
      </View>
    );
  };
  // (T2024) beside the map there is room for all of it: the parts' list is as long as it is, and the column scrolls
  const sideCard = (v: WaterMapVM) => (
    <>
      {dayLine !== null && <Text style={{ ...TYPE.metaBold, color: palette.ink }} testID="water-map-day">{dayLine}</Text>}
      {steps(v, narrow || textScale >= LABEL_SCALE)}
      <RegsButton regs={v.regs} label={askLabel} palette={palette} ring={regsRing} onShowRegs={onShowRegs} centred />
      <Parts vm={v} answers={d.answers} palette={palette} act={d.act} split={false} whole />
      <View style={{ marginTop: 4 }}>{report}</View>
    </>
  );
  const shortCard = (v: WaterMapVM) => (
    <>
      {dayLine !== null && <Text style={{ ...TYPE.metaBold, color: palette.ink }} testID="water-map-day">{dayLine}</Text>}
      {steps(v, true)}
      <RegsButton regs={v.regs} label={askLabel} palette={palette} ring={regsRing} onShowRegs={onShowRegs} centred />
      <MoreAbout open={moreOpen} list={listShown} given={!!v.list?.given} palette={palette} onPress={() => { if (moreOpen && v.list?.open) d.act({ type: "list" }); setMore(!moreOpen); }} />
      {moreOpen && (
        <View testID="water-map-more">
          {partsRow(v)}
          <View style={{ marginTop: 4 }}>{report}</View>
        </View>
      )}
    </>
  );
  const bar = (
      <>
      {/* THE BAR spans the canvas's width (the map is full-bleed under the water frame's header, T44); its words are on
          the frame's column, at the gutter every view's content starts at */}
      <View style={split ? { paddingTop: 14, paddingBottom: 14, backgroundColor: palette.card, flexShrink: 1, minHeight: 0 }
                         : { paddingTop: 10, paddingBottom: 4, borderTopWidth: 1.5, borderTopColor: palette.ink,
                             backgroundColor: palette.card, minHeight: floor.minHeight, justifyContent: "flex-end" }}
            testID="water-map-bar"
            onLayout={split ? undefined : floor.onLayout}
            // (T731) kept through a step's read: drawn as it was, taking no press, busy to a screen reader
            pointerEvents={kept ? "none" : "auto"} aria-busy={kept}>
        <BarInset split={split}>
        {dv ? (
          <>
            {/* (T875) THE STEPS STAY PUT (`steps` above): on a desktop they head the text column, on a phone they sit
                above "Show regulations" and the exit's place */}
            {split && steps(dv)}
            {!split && partsRow(dv, listMax)}
            {/* (T582) which day the map's rules are for: a tab switch never changes the day silently */}
            {dayLine !== null && <Text style={{ ...TYPE.metaBold, color: palette.ink }} testID="water-map-day">{dayLine}</Text>}
            {!split && steps(dv)}
            <RegsButton regs={dv.regs} label={askLabel} palette={palette} ring={regsRing} onShowRegs={onShowRegs} />
            {split && <Parts vm={dv} answers={d.answers} palette={palette} act={d.act} split />}
          </>
        ) : dt ? (
          <>
            <Text style={{ ...TYPE.metaBold, color: palette.ink }} testID="water-map-tidal">{dt.title}</Text>
            <Text style={{ ...NAME, color: palette.ink }}
                  testID="water-map-name" accessibilityLabel={dt.name}>{dt.name}</Text>
            <Text style={{ ...TYPE.body, color: palette.sub, marginTop: 6 }} testID="water-map-tidal-body">{dt.body}</Text>
            <RegsButton regs={dt.regs} label={WATER_MAP_WORDS.show(askView, "water")} palette={palette} onShowRegs={onShowRegs} />
          </>
        ) : (
          <View style={{ gap: 12, alignItems: "flex-start" }}>
            {/* (T257) still loading: the one spinner, beside the words that say what is coming */}
            {d.status === WATER_MAP_WORDS.loading && !lost && <LoadingState palette={palette} size={64} label={d.status} />}
            <Text style={{ ...TYPE.body, color: palette.sub }} testID="water-map-status">{lost ? WATER_MAP_WORDS.unavailable : d.status}</Text>
            {lost && <Button palette={palette} kind="link" label={NET_WORDS.part.retry} onPress={again} testID="water-map-retry" />}
          </View>
        )}
        {/* (T979) PHONE: the report link is the bar's foot, not a row of its own under it (the map takes that height);
            on EVERY state (review: the tidal, loading and unavailable bars lost it) */}
        {!split && !(room && !room.report && listShown) && <View style={{ marginTop: 4 }}>{report}</View>}
        </BarInset>
      </View>
      </>
  );
  if (!split) {
    // (T1418 "C") from 1.3x the map keeps its share at the top and the card under it scrolls (a little) for what is below
    // the steps. One tree whatever the size or the satellite window: the map is never mounted again by a switch between them.
    // (T1687) and in a low window (a phone browser held sideways: the bar took all of it, the map 4 px)
    const short = (grown || low || sideways || (room !== null && areaH < BAR_AREA_MIN)) && !save.panel;
    return (
      <View style={{ flex: 1, backgroundColor: palette.card, flexDirection: beside ? "row-reverse" : "column" }} testID="water-map"
            onLayout={(e) => setAreaH(Math.round(e.nativeEvent.layout.height))}>
        <LeaveSheet palette={palette} name={ask?.name ?? null} onStay={() => setAsk(null)} onGo={() => { const g = ask?.go; setAsk(null); g?.(); }} />
        <View style={beside ? { flex: 1, minWidth: 0, borderLeftWidth: 1, borderLeftColor: palette.line2 } : short ? { height: low ? LOW_MAP : GROWN_MAP } : { flex: 1 }} testID={short ? "water-map-pane" : undefined}>{mapPane}</View>
        {/* (T1411, pick A) while a satellite corridor is chosen, its window takes the bar's place under the map */}
        {save.panel ?? (!short ? bar : (
          // a tidal water and the waiting words keep the bar they have (it has its own top line)
          <ScrollView style={{ flex: 1 }} testID="water-map-scroll">
            {dv ? (
              <View style={beside ? undefined : { borderTopWidth: 1.5, borderTopColor: palette.ink }} testID="water-map-bar"
                    pointerEvents={kept ? "none" : "auto"} aria-busy={kept}>
                <WaterInset column style={{ paddingTop: SPACE.s2, paddingBottom: SPACE.s3 }}>{beside ? sideCard(dv) : shortCard(dv)}</WaterInset>
              </View>
            ) : bar}
          </ScrollView>
        ))}
      </View>
    );
  }
  // (T752) the split (the frame's `WaterSplit`): the text column does not scroll as a whole: the steps stay pinned and an
  // open parts list takes what room is left and scrolls inside it
  return (
    <View style={{ flex: 1, backgroundColor: palette.card }} testID="water-map">
      <LeaveSheet palette={palette} name={ask?.name ?? null} onStay={() => setAsk(null)} onGo={() => { const g = ask?.go; setAsk(null); g?.(); }} />
      <WaterSplit palette={palette} map={mapPane}
                  text={save.panel ?? <>{bar}<View style={{ paddingBottom: SPACE.s3 }}>{report}</View></>} />
    </View>
  );
}

/** The bar's words: on the frame's column and gutter under the canvas; in the split the text column already is the gutter's
 *  (T752), and the box may shrink so an open parts list scrolls instead of pushing the steps away. */
function BarInset({ split, children }: { split: boolean; children: React.ReactNode }) {
  return split ? <View style={{ flexShrink: 1, minHeight: 0 }}>{children}</View> : <WaterInset column>{children}</WaterInset>;
}

/** (T2101) each row's two answers, in the rows' order; null: none are known */
type RowAnswers = readonly (readonly PartAnswer[])[] | null;

/** The parts row: the list's toggle on a water of many parts, the quiet one-part line on a water of one (T875). Under the
 *  map on a phone; under "Show regulations" in the split (the steps head the text column there). */
function Parts({ vm, answers, palette, act, split, whole = false, max }: { vm: WaterMapVM; answers: RowAnswers; palette: Palette; act: (a: WaterMapAction) => void; split: boolean; whole?: boolean; max?: number }) {
  const place = split || whole ? { marginTop: 8 } : { marginTop: -4, marginBottom: 6 };
  return vm.list ? <PartsList list={vm.list} answers={answers} palette={palette} act={act} tall={split} whole={whole} max={max} place={place} />
    : vm.onePart ? <PartsOne label={vm.onePart} palette={palette} place={place} /> : null;
}

/** (T875) A water of one part: the toggle's 44 px place, held by its words in a quiet line (nothing to open, no chevron). */
function PartsOne({ label, palette, place }: { label: string; palette: Palette; place: { marginTop: number; marginBottom?: number } }) {
  return (
    <View style={{ ...place, minHeight: 44, flexDirection: "row", alignItems: "center", gap: SPACE.s2 }} testID="water-map-parts-one">
      <Icon name="parts" colour={palette.faint} size={20} />
      <Text style={{ ...TYPE.body, flex: 1, color: palette.sub }}>{label}</Text>
    </View>
  );
}

/**
 * (T150) THE PARTS OF THIS WATER, under the map: one 44 px toggle (the list glyph the header's Parts button had, its
 * words "Show all 15 parts"), and open, every part by name — a radio group, the part shown checked (✓). The header's
 * Parts sheet moved here (owner 2026-10-23); tapping a part on the map still works. Names in normal weight (T151: no
 * bold competing with the map's colours); (T2101) under each, the part's answers for the map's day, the answer's word bold as on its page. The
 * list scrolls inside a bounded box so the bar stays on screen.
 */
function PartsList({ list, answers, palette, act, tall, whole, max = LIST_MAX, place }: {
  list: NonNullable<WaterMapVM["list"]>; answers: RowAnswers; palette: Palette; act: (a: WaterMapAction) => void; tall: boolean; /** (T2024) as long as it is: what holds it scrolls */ whole: boolean; max?: number;
  place: { marginTop: number; marginBottom?: number };
}) {
  // back closes the open list before it leaves the water (app/BACK.md "Back, everywhere")
  // (T2168) but not one the water was opened with: back and Escape go past what the reader did not open
  const theirs = list.open && !list.given;
  useBackLayer(theirs, () => act({ type: "list" }), true);
  const { scroll, onRow } = useRowInView(list.open ? list.rows.findIndex((r) => r.here) : -1);
  useEscapeClosesFirst(theirs, () => act({ type: "list" }));   // (T2105) Escape too, as the list of gauges (T2001)
  return (
    <View style={{ ...place, flexShrink: 1, minHeight: 0 }} testID="water-map-parts">
      <Pressable onPress={() => act({ type: "list" })} accessibilityRole="button" accessibilityLabel={list.toggle}
                 aria-expanded={list.open} testID="water-map-parts-toggle"
                 style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
        <Icon name="parts" colour={palette.accent} size={20} />
        <Text style={{ ...TYPE.body, flex: 1, color: palette.accent }}>{list.toggle}</Text>
        <Icon name={list.open ? "collapse" : "expand"} colour={palette.accent} size={20} />
      </Pressable>
      {list.open && (
        <ScrollView {...scroll} style={{ maxHeight: whole ? undefined : tall ? 380 : max, flexShrink: 1, minHeight: tall ? 132 : 0, marginBottom: 10, borderTopWidth: 1, borderTopColor: palette.line,
                             borderBottomWidth: 1.5, borderBottomColor: palette.ink }}
                    // (T1418 "C") from 1.3x it scrolls inside the short card's scroll: Android hands it the drag
                    nestedScrollEnabled
                    accessibilityRole="radiogroup" accessibilityLabel={list.title} testID="water-map-parts-list"
                    {...arrowFocusProps()}>
          {list.rows.map((r, i) => (
            <Pressable key={r.ix} onLayout={(e) => onRow(i, e.nativeEvent.layout)} onPress={() => act({ type: "part", ix: r.ix })} accessibilityRole="radio"
                       aria-checked={r.here} accessibilityLabel={partSays(r.aria, answers?.[r.ix] ?? [])} testID={`water-map-part-${r.ix}`}
                       style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: SPACE.s2,
                                paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: palette.line }}>
              <Text style={{ ...TYPE.body, width: 16, color: palette.accent }}>{r.here ? WATER_MAP_WORDS.partsHere : ""}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ ...TYPE.body, color: palette.ink }}>{r.name}</Text>
                {r.note ? <Text style={{ ...TYPE.small, color: palette.sub }}>{r.note}</Text> : null}
                {answers?.[r.ix]?.length ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: SPACE.s3 }} testID={`water-map-part-answers-${r.ix}`}>
                    {answers[r.ix]!.map((a) => (
                      <Text key={a.fish} style={{ ...TYPE.small, color: palette.sub }}>
                        {`${a.fish} `}<Text style={{ fontFamily: TYPE.metaBold.fontFamily, color: toneColour(palette, a.tone) }}>{a.word}</Text>
                      </Text>
                    ))}
                  </View>
                ) : null}
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

/**
 * (T2120, ui-g-map 4) THE SHOWN PART STAYS IN THE LIST'S VIEW: after a step, or a tap on the map, the list moves just enough to show row `here`
 * (-1: shut), and again as the box or a row changes size (the bar settles, the answers come in), until the reader scrolls: that is never undone
 * before `here` changes.
 */
function useRowInView(here: number) {
  const ref = useRef<ScrollViewInstance>(null);
  const at = useRef({ y: 0, h: 0 }), rows = useRef<{ y: number; height: number }[]>([]);
  const due = useRef(-1), asked = useRef<number[]>([]);   // the row kept in view (-1: none, or the reader scrolled); every y the list itself moved to for it
  const show = () => {
    const r = rows.current[due.current], { y, h } = at.current;
    if (!r || h <= 0) return;                       // not laid out yet: asked again as it is
    const to = r.y < y ? r.y : r.y + r.height > y + h ? r.y + r.height - h : null;
    if (to === null) return;
    at.current.y = to; asked.current.push(to);
    ref.current?.scrollTo({ y: to, animated: false });
  };
  useEffect(() => { if (here < 0) { at.current = { y: 0, h: 0 }; rows.current = []; } due.current = here; asked.current = [at.current.y]; show(); }, [here]);   // eslint-disable-line react-hooks/exhaustive-deps -- `show` reads refs only
  return {
    scroll: { ref, scrollEventThrottle: 50,
              onScroll: ({ nativeEvent: e }: NativeSyntheticEvent<NativeScrollEvent>) => {
                const y = at.current.y = e.contentOffset.y, end = e.contentSize.height - e.layoutMeasurement.height;
                // the list's own move, or one cut short at the list's end; any other is the reader's
                if (!asked.current.some((a) => Math.abs(a - y) <= 1 || (end > 0 && y >= end - 1 && a > y))) due.current = -1;
              },
              onLayout: (e: { nativeEvent: { layout: { height: number } } }) => { at.current.h = e.nativeEvent.layout.height; show(); } },
    onRow: (i: number, l: { y: number; height: number }) => {
      const all = rows.current;
      all[i] = { y: l.y, height: l.height };
      // the web reports a row that grew, not the rows it pushed down
      for (let k = i + 1; all[k]; k++) all[k]!.y = all[k - 1]!.y + all[k - 1]!.height;
      if (i <= due.current) show();
    },
  };
}

/** ▼ / ▲: a `stepHeight` (53 px at 1×) button; at an end it is disabled (a solid `line` frame, faded 0.45: never dashed) and says so ("Lowest part" / "Highest part"). Into another
 *  water its words say where (owner 2026-10-21 late: "▲ Upstream into Chilliwack River"): half the bar at 390 px, so
 *  the words wrap, centred, to `stepLines`, and a longer name is cut with an ellipsis (the full words stay the
 *  button's accessible name). */
function Step({ dir, palette, label, aria, disabled, onPress, stacked = false }: {
  dir: "up" | "down"; palette: Palette; label: string; aria: string; disabled: boolean; onPress: () => void;
  /** (T1418 "C") full width, one above the other: the words wrap only between words, and are never cut */
  stacked?: boolean;
}) {
  // (T186, Q162; T1395) the way's arrow is the icon set's — `arrowUp` / `arrowDown`, a chevron means "opens" and is not used
  // as a direction — beside the words, never a typed ▲ / ▼; an end ("Lowest part") goes nowhere and draws none
  const ring = useCoachTarget(dir === "up" ? "map:up" : undefined);   // (T466) the walkthrough's "Walk upstream"
  const scale = useCappedScale();   // (T875 review) the reader's text size: two lines of it, whatever it is
  return (
    <Pressable ref={ring} onPress={disabled ? undefined : onPress} disabled={disabled} accessibilityRole="button"
               accessibilityLabel={aria} aria-disabled={disabled}
               style={{ ...(stacked ? { minHeight: 52 } : { flex: 1, minWidth: 0, minHeight: stepHeight(scale) }),
                        alignItems: "center", justifyContent: "center",
                        flexDirection: "row", gap: 4,
                        paddingHorizontal: SPACE.s2, paddingVertical: 4, borderWidth: 1.5,
                        borderColor: disabled ? palette.line : palette.ink, opacity: disabled ? 0.45 : 1 }}>
      {!disabled && <Icon name={dir === "up" ? "arrowUp" : "arrowDown"} colour={palette.ink} size={20} />}
      <Text numberOfLines={stacked ? undefined : stepLines(scale)} ellipsizeMode="tail" maxFontSizeMultiplier={CAPPED_SCALE} testID={`water-map-step-${dir}`}
            style={{ ...TYPE.bodyStrong, fontFamily: disabled ? TYPE.bodyStrong.fontFamily : TYPE.metaBold.fontFamily,
                     flexShrink: 1, textAlign: "center", color: disabled ? palette.sub : palette.ink }}>{label}</Text>
    </Pressable>
  );
}

/** "Show rules for this part" (a tidal water's: "for this water"; T2100: conditions, facts): the bar's one filled button. `centred`: its words
 *  centred when they wrap (the short card's, T1418 "C"). */
function RegsButton({ regs, label, palette, ring, onShowRegs, centred = false }: {
  regs: { item: string; partIx: number }; label: string; palette: Palette; ring?: ReturnType<typeof useCoachTarget>;
  onShowRegs: (item: ItemId, partIx: number) => void; centred?: boolean;
}) {
  // (T2105, owner 2026-12-28 "A: Nothing") beside the water's card the rules follow the part by themselves: no button
  if (useInPane()) return null;
  return (
    <Pressable ref={ring} onPress={() => onShowRegs(regs.item as ItemId, regs.partIx)} accessibilityRole="button"
               accessibilityLabel={label} testID="water-map-regs"
               style={{ minHeight: 52, marginTop: 8, alignItems: "center", justifyContent: "center",
                        backgroundColor: palette.accent }}>
      <Text style={{ ...TYPE.bodyStrong, fontFamily: TYPE.metaBold.fontFamily, color: palette.onAccent,
                     ...(centred ? { textAlign: "center" as const } : {}) }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** (T1418 "C") The short card's "More about this water": a 44 px toggle, as the parts row's (icon, words, chevron). */
function MoreAbout({ open, list, given, palette, onPress }: { open: boolean; /** it holds the open list of parts */ list: boolean; /** (T2168) open for a list the reader did not open */ given: boolean; palette: Palette; onPress: () => void }) {
  // back closes the open row before it leaves the water (app/BACK.md "Back, everywhere")
  useBackLayer(open && !given, onPress, list);
  useEscapeClosesFirst(open && !given, onPress);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={WATER_MAP_WORDS.more} aria-expanded={open}
               testID="water-map-more-toggle"
               style={{ minHeight: 44, marginTop: 4, flexDirection: "row", alignItems: "center", gap: SPACE.s2,
                        borderTopWidth: 1, borderTopColor: palette.line }}>
      <Text style={{ ...TYPE.body, flex: 1, color: palette.accent }}>{WATER_MAP_WORDS.more}</Text>
      <Icon name={open ? "collapse" : "expand"} colour={palette.accent} size={20} />
    </Pressable>
  );
}

/** A part named in a mark's pop: its name, its water beside it where the water has several parts. */
function PartLine({ p, palette }: { p: WaterMapPartVM; palette: Palette }) {
  return (
    <>
      <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{p.name}</Text>
      {p.note ? <Text style={{ ...TYPE.small, color: palette.sub }}>{p.note}</Text> : null}
    </>
  );
}

const card = (palette: Palette) => ({
  maxHeight: "100%" as const, flexShrink: 1, paddingTop: 6, paddingBottom: 8, paddingLeft: 12,
  paddingRight: 6, backgroundColor: palette.card, borderWidth: 1.5, borderColor: palette.ink, ...palette.lift,
});

function Head({ title, close, palette, onClose }: {
  title: string; close: string; palette: Palette; onClose: () => void;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
      <Text style={{ ...TYPE.bodyStrong, fontFamily: TYPE.name.fontFamily, flex: 1, color: palette.ink }}>{title}</Text>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={close}
                 style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
        <Icon name="close" colour={palette.ink} size={20} />
      </Pressable>
    </View>
  );
}

/** A boundary mark, open: its words, the parts above it, the part below it (the prototype's `markPop`). (T1922) At the border: its
 *  side in B.C. alone. */
function MarkPop({ vm, palette, act }: { vm: WaterMapVM; palette: Palette; act: (a: WaterMapAction) => void }) {
  const pop = vm.pop!;
  // back closes the open mark before it leaves the water (app/BACK.md "Back, everywhere")
  useBackLayer(true, () => act({ type: "mark", ix: null }));
  const side = (lab: string, parts: readonly WaterMapPartVM[]) => (
    <View style={{ paddingTop: 6, paddingBottom: 2, borderTopWidth: 1, borderTopColor: palette.line }}>
      <Text style={{ ...TYPE.section, color: palette.faint }}>{lab}</Text>
      {parts.map((p) => <PartLine key={p.ix} p={p} palette={palette} />)}
    </View>
  );
  return (
    // (T1687) never taller than the map it stands on: its title and × stay, its two lists scroll
    <View style={{ position: "absolute", left: 10, right: 10, top: 10, bottom: 10, justifyContent: "flex-end" }} pointerEvents="box-none">
    <View style={card(palette)} role="dialog" aria-label={pop.title} testID="water-map-mark">
      <Head title={pop.title} close={pop.close} palette={palette} onClose={() => act({ type: "mark", ix: null })} />
      <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} testID="water-map-mark-lists">
        {pop.up.length > 0 && side(pop.upLabel, pop.up)}
        {pop.down.length > 0 && side(pop.downLabel, pop.down)}
      </ScrollView>
    </View>
    </View>
  );
}
