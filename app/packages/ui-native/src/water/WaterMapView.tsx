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
import { ScrollView, View, type ViewInstance } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { PART_FIT_MAX_ZOOM, WATER_MAP_WORDS, DAY_LABELS, bcNow, P2 } from "@app/core";
import type { ItemId, SectionId } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { inSeasonSections, markTap, withLabelRoom, useAsync, useBackLayer, useInSeasonCovers, useKeptWhilePending, useRegsStore, useReleaseLines, useSalmonKey, useTidalWaterMap, useWaterMap,
         type WaterMapPartVM, type WaterMapVM, type WaterMapAction } from "@app/ui";
import { MapScreen } from "../MapScreen";
import { useSplitReport, useWaterMapSplit, WaterInset, WaterSplit } from "../WaterFrame";
import { Icon } from "../icons";
import { Chevron } from "../Chevron";
import { useCorridorSave } from "../corridors/useCorridorSave";
import { useTestbedFlag } from "../testbedFlag";
import { CAPPED_SCALE, LABEL_SCALE, TYPE } from "../type";
import { useCappedScale } from "../textScale";
import { SPACE, type Palette } from "../theme";
import { useCoachTarget } from "../CoachMarks";
import { useBarFloor } from "./useBarFloor";
import { PANE_HOLD_MS, usePaneMap, usePaneReady } from "../shell/paneReveal";
import { arrowFocusProps } from "../arrowFocus";
import { ConfirmInPlace, ConfirmSheet, P2Sheet, placeOf, useP2PlaceSet } from "./p2r3";

/** The map's own props: everything the water map does not decide. */
export type WaterMapMapProps = Omit<ComponentProps<typeof MapScreen>,
  "palette" | "highlight" | "inSeason" | "water" | "waterLine" | "selection" | "focus" | "near" | "marks" | "onPressMark" | "fit" | "onPressFeature">;

const NO_NEAR: readonly SectionId[] = [];

/** (T875) ▼ / ▲'s height: two lines of their words (the most they draw) at the reader's text size (capped at
 *  `CAPPED_SCALE`, as the words are), and the padding and border, so a one-line pair ("Downstream" / "Upstream") is as
 *  tall as a pair that wraps ("Upstream into Chilliwack River"). 53 px at 1×, 95 px at 2×. */
const stepHeight = (scale: number) => 2 * TYPE.bodyStrong.lineHeight * scale + 2 * 4 + 2 * 1.5;

/** The place kept for the "Flows into" line: the 44 px target the line has when it is drawn (its words capped at
 *  `CAPPED_SCALE`: one line of them, 42 px at 2×, fits). */
const EXIT_SLOT = 44;

/** (T1418 "C") the map's share of the Map tab under the short card (the owner's mock: about a third) */
const GROWN_MAP = "34%";

/** The part's (or a tidal water's) name under the map: one style for every bar */
const NAME = { ...TYPE.name, fontSize: 19, lineHeight: 23, marginTop: 2 };

/** (T1212) the ⤢ button's distance from the map's foot */
const WHOLE_FOOT = 10;

export function WaterMapView({ loader, item, part, tapSid, palette, map, onOpenWater, onShowRegs, onOtherSection,
                               onCross, onPart, whole = false, onWhole, day = null, listOpen = false }: {
  loader: ReleaseLoader | null;
  item: ItemId;
  /** The frame's part (null: the part the Regulations view opens for `tapSid`). */
  part: number | null;
  tapSid: SectionId | null;
  palette: Palette;
  map: WaterMapMapProps;
  /** "Flows into …": the receiving water, at the part the mouth meets. */
  onOpenWater: (item: ItemId, part: number | null) => void;
  /** "Show regulations for this part": the Regulations view on it (another item for a split lake's closure area). */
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
  listOpen?: boolean;
}) {
  const split = useWaterMapSplit();
  const report = useSplitReport();
  const store = useRegsStore(loader);
  // (T228, T517) parts of one run join only where salmon (the live DFO feed over the release) reads them alike
  const salmonKey = useSalmonKey(loader, store.value ?? null, item);
  const wm = useWaterMap(store.value ?? null, item, part, tapSid, onPart, whole, salmonKey, onWhole, loader, listOpen);
  const vm = wm.value?.vm ?? null;
  const act = wm.value?.act ?? (() => {});
  // (T518) the provincial in-season changes on this water today, outlined on exactly their sections (the banner's own
  // coverage, `useInSeasonCovers`: one load path)
  const lines = useReleaseLines(loader);
  // the answer names the water it is for: `useAsync` keeps the last key's answer while the next loads
  const ordQ = useAsync(async () => ({ item, ord: await store.value!.itemOrd(item) }), `inseason-ord:${item}`,
                        !!store.value);
  const ord = ordQ.state === "ready" && ordQ.value.item === item ? ordQ.value.ord : null;
  // (T520) on THE day the Regulations view reads (the Shell's map day): the banner and the outline agree
  const covers = useInSeasonCovers(store.value ?? null, lines, ord === null ? null : { item, ord, pieces: null }, day);
  const inSeason = useMemo(() => (vm && covers.length ? inSeasonSections(covers, [...vm.selected, ...vm.water]) : NO_NEAR),
    [covers, vm?.selected, vm?.water]);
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
  // (T1418) the reader's text size: past LABEL_SCALE the "Flows into" line gets lines, not "…"
  const textScale = useCappedScale();
  const exitLines = textScale > LABEL_SCALE ? 3 : 1;
  // (T1418, owner 2026-12-06 "C") from LABEL_SCALE (1.3x) up a phone's bar is a SHORT CARD under a map that keeps its share
  // (`GROWN_MAP`): the part's name whole, ▼ / ▲ stacked full width, "Show regulations", the satellite row, and a
  // "More about this water" row holding the parts, the where line, the exit and the report. The default size is as before.
  const grown = textScale >= LABEL_SCALE && !split;
  const [more, setMore] = useState(false);
  // (review) another water opens with its More row shut (the view is not remounted for a new water)
  useEffect(() => { setMore(false); }, [item]);
  // (T688) a wholly tidal water lists no part, so the map has no view model: it frames the water itself and says what is
  // true (a tidal water), instead of keeping the last water's camera under "not available"
  const td = useTidalWaterMap(store.value ?? null, item, !!store.value && wm.state === "ready" && vm === null);
  const tidal = td.value;
  const status = store.error || wm.error || td.error ? WATER_MAP_WORDS.unavailable
    : wm.state === "loading" || store.state === "loading" || td.state === "loading" ? WATER_MAP_WORDS.loading
    : vm === null && tidal === null ? WATER_MAP_WORDS.unavailable : null;
  // (T508) DRAWN WHOLE: the bar with the part's view model (or the words that say it is unavailable), and the map
  // with that part lit and framed (`usePaneMap`, armed only once the view model hands the map its part: a first draw of
  // nothing never counts) — what a pane held over the browse map waits for (`shell/paneReveal.ts`)
  usePaneReady(status !== WATER_MAP_WORDS.loading);
  const onDrawn = usePaneMap(vm !== null || tidal !== null || status === WATER_MAP_WORDS.unavailable);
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
  const shown = useKeptWhilePending({ vm, tidal, status, act, near, inSeason }, status === WATER_MAP_WORDS.loading, PANE_HOLD_MS);
  const kept = shown.kept;
  const d = shown.value;
  const dv = d.vm, dt = d.tidal;
  // (round 3 proposal, DEV ONLY, `?p2r3=a|b|c`) the owner's Map tab design: the ask before leaving for another stream, the fixed bar, the place in the top bar
  const [ask, setAsk] = useState<{ name: string; go: () => void } | null>(null);
  const [blockH, setBlockH] = useState(0);
  const [moreSheet, setMoreSheet] = useState(false);
  useP2PlaceSet(P2.r3 && !split && dv ? (dv.parts.length > 1 ? placeOf(dv.shown) : dv.where) : null);
  const dayLine = DAY_LABELS.map(day, bcNow());
  // (T731) a step into another water keeps the bar's height (an open parts list, a water with no exit: T875 holds the rest)
  const floor = useBarFloor(dv ? dv.regs.item : dt ? dt.regs.item : null, dv ? (dv.steps ? "steps" : "no-steps") : "tidal");
  // (T1411) a phone's satellite corridor of this water: the whole water's sections and its parts' (the web: none, by file)
  const corridorWater = useMemo(() => dv && dv.wholeBounds
    ? { item, name: dv.waterName, kind: dv.kind, sections: [...dv.selected, ...dv.water], partSids: dv.partSids, box: dv.wholeBounds,
        mouth: dv.mouthAt, at: map.at } : null, [dv, item, map.at]);
  const save = useCorridorSave(corridorWater, palette);

  const mapPane = (
      <View style={split ? { flex: 1, minWidth: 0, minHeight: 0 } : { flex: 1 }}>
        <MapScreen palette={palette} {...map} onDrawn={onDrawn}
                   // (T1411) while a satellite corridor's stretch is chosen, the whole water is lit under it
                   highlight={save.lit ?? dv?.selected ?? []}
                   // (T1411, pick A) and the stretch is drawn on the river, its two rings dragged along it
                   stretch={save.stretch}
                   inSeason={d.inSeason}
                   water={dv?.water ?? []}
                   // (T175) the whole water's line at every zoom, and it opens no further out than its first zoom
                   waterLine={dv ? { sections: [...dv.selected, ...dv.water] } : undefined}
                   selection="dim"
                   // (T1464) the ⤢ below stands at the right foot: the credit words end before it
                   cornerButton={!!dv && !save.panel && (P2.expand === null || P2.expand === "c")}
                   // (T459) step mode: every other water grey, the receiving water kept
                   focus near={d.near ?? NO_NEAR}
                   marks={dv?.marks.map((m) => ({ lon: m.lon, lat: m.lat, label: m.label, a11y: m.a11y, on: m.on })) ?? []}
                   onPressMark={(i) => {
                     const m = dv?.marks[i];
                     if (!m || kept) return;
                     // (T985) a boundary opens its words; the mouth what the bar's "Flows into" link opens (tidal: nothing)
                     const t = markTap(m);
                     if (t && "open" in t) onOpenWater(t.open.item as ItemId, t.open.part);
                     else if (t) d.act(t.act);
                   }}
                   // (T443) a part in its country, framed the same however it was reached (the first open, a step)
                   // (T1411, pick A) while a satellite corridor is chosen, the whole water with room round it: a ring
                   // at an end is never at the map's edge or under its buttons
                   fit={dv && save.panel && dv.wholeBounds ? { key: `${dv.fitKey}:save`, bbox: withLabelRoom(dv.wholeBounds, true),
                                                               refine: false, maxZoom: PART_FIT_MAX_ZOOM }
                     : dv ? { key: dv.fitKey, bbox: dv.bounds, refine: false, maxZoom: PART_FIT_MAX_ZOOM }
                     : dt ? { key: dt.fitKey, bbox: dt.bounds, refine: false, maxZoom: PART_FIT_MAX_ZOOM } : null}
                   onPressFeature={(_layer, id, lat, lon) => {
                     // (T731) the last water's map while the next is read: its sections are not this frame's to step on
                     if (kept) return;
                     const sid = Number(id);
                     if (save.tap(sid)) return;   // (T1411) the river under a satellite corridor's rings
                     if (vm && (vm.selected.includes(sid) || vm.water.includes(sid))) act({ type: "section", sid });
                     else onOtherSection(sid as SectionId, lat !== undefined && lon !== undefined ? { lat, lon } : null);
                   }} />
        {/* (T1411) not while a satellite corridor is chosen: the window is of the whole water, and a ring must never be under it */}
        {dv && !save.panel && P2.expand !== "a" && (
          <Pressable onPress={() => { if (!kept) d.act({ type: "whole" }); }} accessibilityRole="button"
                     accessibilityLabel={dv.whole.aria} testID="water-map-whole" aria-disabled={kept}
                     // (T1349, owner 2026-11-30 "A") the zoom buttons' size and look (MapRail): one 44 px square with an icon,
                     // so it hides no water label; its words are the accessible name
                     style={{ position: "absolute", right: P2.expand === "b" ? 16 : 10, ...(P2.expand === "b" ? { top: 61 } : { bottom: WHOLE_FOOT }),
                              width: P2.expand === "c" ? 30 : 44, height: P2.expand === "c" ? 30 : 44, alignItems: "center",
                              justifyContent: "center", backgroundColor: palette.card, borderWidth: 1, borderColor: palette.line2,
                              borderRadius: palette.r.box, ...palette.lift }}>
            <Icon name="whole" colour={palette.ink} size={P2.expand === "c" ? 16 : 24} />
          </Pressable>
        )}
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
  const steps = (v: WaterMapVM, stacked = false) => !v.steps ? null : (   // (T1347) a lake has no up or down
    <View style={{ flexDirection: stacked ? "column" : "row", gap: SPACE.s2, ...(split ? { marginBottom: 12 } : { marginTop: P2.lean ? 6 : 10 }) }}
          testID="water-map-steps">
      {([["down", v.down], ["up", v.up]] as const).map(([dir, st]) => (
        <Step key={dir} dir={dir} palette={palette} label={st.label} aria={st.aria} disabled={st.disabled}
              onPress={() => step(dir)} stacked={stacked} />
      ))}
    </View>
  );
  // (T203, T214 item 4, T875) the exit's place: see where the bar draws it
  const exitRow = (v: WaterMapVM) => !v.exitHeld || (P2.lean && !v.exit) ? null : (
              <View style={{ minHeight: EXIT_SLOT, marginTop: P2.lean ? 0 : 8 }} testID="water-map-exit-slot">
                {/* (T345) the mouth meets tidal water: the line is said, with no way into it */}
                {v.exit?.tidal && (
                  <View style={{ minHeight: EXIT_SLOT, justifyContent: "center" }} testID="water-map-exit">
                    <Text numberOfLines={exitLines} maxFontSizeMultiplier={CAPPED_SCALE} style={{ ...TYPE.body, color: palette.faint }}>{v.exit.label}</Text>
                  </View>
                )}
                {v.exit && !v.exit.tidal && (
                  <Pressable onPress={() => onOpenWater(v.exit!.item as ItemId, v.exit!.part)} accessibilityRole="link"
                             accessibilityLabel={v.exit.label} testID="water-map-exit"
                             style={{ minHeight: EXIT_SLOT, flexDirection: "row", alignItems: "center", columnGap: SPACE.s1 }}>
                    <Text numberOfLines={exitLines} maxFontSizeMultiplier={LABEL_SCALE} style={{ ...TYPE.bodyStrong, color: palette.accent, flexShrink: 1 }}>{v.exit.label}</Text>
                    <Chevron kind="next" colour={palette.sub} />
                  </Pressable>
                )}
              </View>
  );
  // (T1418 "C") the short card's "More about this water": a 44 px toggle; open, what the default bar has under its name
  // (the parts row, the where line, the exit, the report). A list of parts opened from a head's line (T1140) opens it too.
  // An open list keeps More open after it closes again (a pick, its own toggle): the reader stays where they were.
  const listShown = !!dv?.list?.open;
  useEffect(() => { if (listShown) setMore(true); }, [listShown]);
  const moreOpen = more || listShown;
  const shortCard = (v: WaterMapVM) => (
    <>
      {dayLine !== null && <Text style={{ ...TYPE.metaBold, color: palette.ink }} testID="water-map-day">{dayLine}</Text>}
      {/* the part's name whole: never cut, the card scrolls instead */}
      <Text style={{ ...NAME, color: palette.ink }}
            testID="water-map-name" accessibilityLabel={v.current.name}>{v.shown}</Text>
      {steps(v, true)}
      <RegsButton regs={v.regs} palette={palette} ring={regsRing} onShowRegs={onShowRegs} centred />
      {/* (T1411, owner 2026-12-06) "Save satellite for offline" and the saved part's card stay on the short card */}
      <View style={{ marginTop: SPACE.s1 }}>{save.bar}</View>
      <MoreAbout open={moreOpen} palette={palette} onPress={() => { if (moreOpen && v.list?.open) d.act({ type: "list" }); setMore(!moreOpen); }} />
      {moreOpen && (
        <View testID="water-map-more">
          <Parts vm={v} palette={palette} act={d.act} split={false} />
          <Text style={{ ...TYPE.section, color: palette.faint }} testID="water-map-where">{v.where}</Text>
          {exitRow(v)}
          <View style={{ marginTop: 4 }}>{report}</View>
        </View>
      )}
    </>
  );
  const r3Steps = (v: WaterMapVM) => {
    const mk = (dir: "up" | "down") => {
      const st = v[dir];
      const exit = dir === "down" && st.disabled && v.exit ? v.exit : null;
      if (exit) {
        const nm = exit.label.replace(/^Flows into /, "");
        return { label: exit.label, aria: exit.label, disabled: !!exit.tidal, onPress: () => setAsk({ name: nm, go: () => onOpenWater(exit.item as ItemId, exit.part) }) };
      }
      if (st.cross) {
        const nm = st.label.replace(/^(Downstream|Upstream) into /, "");
        return { ...st, onPress: () => setAsk({ name: nm, go: () => onCross(st.cross!.item as ItemId, st.cross!.part) }) };
      }
      return { ...st, onPress: () => step(dir) };
    };
    return (
      <View style={{ flexDirection: "row", gap: SPACE.s2, marginTop: 6 }} testID="water-map-steps">
        {(["down", "up"] as const).map((dir) => { const s = mk(dir); return <Step key={dir} dir={dir} palette={palette} label={s.label} aria={s.aria} disabled={s.disabled} onPress={s.onPress} />; })}
      </View>
    );
  };
  const r3Body = (v: WaterMapVM) => (
    <>
      {P2.r3 !== "c" && <Parts vm={v} palette={palette} act={d.act} split={false} />}
      <View onLayout={(e) => { if (!ask) setBlockH(Math.round(e.nativeEvent.layout.height)); }}>
        {ask && P2.r3 === "b"
          ? <ConfirmInPlace palette={palette} name={ask.name} height={blockH} onGo={() => { const g = ask.go; setAsk(null); g(); }} onStay={() => setAsk(null)} />
          : <>{r3Steps(v)}<RegsButton regs={v.regs} palette={palette} ring={regsRing} onShowRegs={onShowRegs} /></>}
      </View>
      {ask && P2.r3 !== "b" && <ConfirmSheet palette={palette} name={ask.name} onGo={() => { const g = ask.go; setAsk(null); g(); }} onStay={() => setAsk(null)} />}
      {P2.r3 === "c" ? (
        <>
          <MoreAbout open={moreSheet} palette={palette} onPress={() => setMoreSheet((o) => !o)} />
          {moreSheet && (
            <P2Sheet palette={palette} onClose={() => setMoreSheet(false)}>
              <Parts vm={v} palette={palette} act={d.act} split={false} />
              {report}
            </P2Sheet>
          )}
        </>
      ) : <View style={{ marginTop: 4 }}>{report}</View>}
    </>
  );
  const bar = (
      <>
      {/* THE BAR spans the canvas's width (the map is full-bleed under the water frame's header, T44); its words are on
          the frame's column, at the gutter every view's content starts at */}
      <View style={split ? { paddingTop: 14, paddingBottom: 14, backgroundColor: palette.card, flexShrink: 1, minHeight: 0 }
                         : { paddingTop: P2.lean ? 6 : 10, paddingBottom: 4, borderTopWidth: 1.5, borderTopColor: palette.ink,
                             backgroundColor: palette.card, minHeight: floor.minHeight, justifyContent: "flex-end" }}
            testID="water-map-bar"
            onLayout={split ? undefined : floor.onLayout}
            // (T731) kept through a step's read: drawn as it was, taking no press, busy to a screen reader
            pointerEvents={kept ? "none" : "auto"} aria-busy={kept}>
        <BarInset split={split}>
        {dv && P2.r3 && !split ? r3Body(dv) : dv ? (
          <>
            {/* (T875) THE STEPS STAY PUT (`steps` above): on a desktop they head the text column, on a phone they sit
                above "Show regulations" and the exit's place */}
            {split && steps(dv)}
            {!split && !(P2.lean && dv.onePart) && P2.lean !== "c" && <Parts vm={dv} palette={palette} act={d.act} split={false} />}
            {/* (T1411) "Save satellite for offline", under the parts (a phone's only) */}
            {!split && save.bar}
            {/* (T582) which day the map's rules are for: a tab switch never changes the day silently */}
            {dayLine !== null && <Text style={{ ...TYPE.metaBold, color: palette.ink }} testID="water-map-day">{dayLine}</Text>}
            {!P2.lean && <Text style={{ ...TYPE.section, color: palette.faint }} testID="water-map-where">{dv.where}</Text>}
            {/* (T214 item 4) two lines are kept for the name at every part: a name that wraps in one part and not in the
                next must not move the steps when the reader steps between them (a longer name is cut; its full words are the label) */}
            <Text style={{ ...NAME, minHeight: P2.lean ? 0 : 46, color: palette.ink }}
                  testID="water-map-name" numberOfLines={2} accessibilityLabel={dv.current.name}>{dv.shown}</Text>
            {!split && steps(dv)}
            <RegsButton regs={dv.regs} palette={palette} ring={regsRing} onShowRegs={onShowRegs} />
            {split && <Parts vm={dv} palette={palette} act={d.act} split />}
            {split && save.bar}
            {/* (T203, T214 item 4) LAST, in a place kept for it. The bar sits at the foot of the screen, so a line that
                appears (only at the mouth part) grows it UPWARD and lifts every control above it, whatever its order
                (T203's "last" was not enough: the steps and "Show regulations" still jumped). On a water whose mouth
                flows into another the place is held at every part, empty or not, so nothing moves under a finger.
                (T875 review) On the phone it is held on EVERY water: it lies between the steps and the foot the bar stands
                on, so a step into a water with no exit (a headwater, the Cowichan) would drop the steps by its height. */}
            {P2.lean === "b" && !split ? (
              // (round 2 proposal b) the two links on one row (they wrap only when they must)
              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s4 }}>{exitRow(dv)}{report}</View>
            ) : P2.lean === "c" && !split ? (
              // (round 2 proposal c) everything past the button folds into "More about this water"
              <>
                <MoreAbout open={moreOpen} palette={palette} onPress={() => { if (moreOpen && dv.list?.open) d.act({ type: "list" }); setMore(!moreOpen); }} />
                {moreOpen && (
                  <View testID="water-map-more">
                    <Parts vm={dv} palette={palette} act={d.act} split={false} />
                    <Text style={{ ...TYPE.section, color: palette.faint }} testID="water-map-where">{dv.where}</Text>
                    {exitRow(dv)}
                    <View style={{ marginTop: 4 }}>{report}</View>
                  </View>
                )}
              </>
            ) : exitRow(dv)}
          </>
        ) : dt ? (
          <>
            <Text style={{ ...TYPE.metaBold, color: palette.ink }} testID="water-map-tidal">{dt.title}</Text>
            <Text style={{ ...NAME, color: palette.ink }}
                  testID="water-map-name" accessibilityLabel={dt.name}>{dt.name}</Text>
            <Text style={{ ...TYPE.body, color: palette.sub, marginTop: 6 }} testID="water-map-tidal-body">{dt.body}</Text>
            <RegsButton regs={dt.regs} palette={palette} onShowRegs={onShowRegs} />
          </>
        ) : (
          <View style={{ gap: 12, alignItems: "flex-start" }}>
            {/* (T257) still loading: the one spinner, beside the words that say what is coming */}
            {d.status === WATER_MAP_WORDS.loading && <LoadingState palette={palette} size={64} label={d.status} />}
            <Text style={{ ...TYPE.body, color: palette.sub }} testID="water-map-status">{d.status}</Text>
          </View>
        )}
        {/* (T979) PHONE: the report link is the bar's foot, not a row of its own under it (the map takes that height);
            on EVERY state (review: the tidal, loading and unavailable bars lost it) */}
        {!split && !(dv && (P2.r3 || P2.lean === "b" || P2.lean === "c")) && <View style={{ marginTop: 4 }}>{report}</View>}
        </BarInset>
      </View>
      </>
  );
  if (!split) {
    // (T1418 "C") from 1.3x the map keeps its share at the top and the card under it scrolls (a little) for what is below
    // the steps. One tree whatever the size or the satellite window: the map is never mounted again by a switch between them.
    const short = grown && !save.panel;
    return (
      <View style={{ flex: 1, backgroundColor: palette.card }} testID="water-map">
        <View style={short ? { height: GROWN_MAP } : { flex: 1 }} testID={short ? "water-map-pane" : undefined}>{mapPane}</View>
        {/* (T1411, pick A) while a satellite corridor is chosen, its window takes the bar's place under the map */}
        {save.panel ?? (!short ? bar : (
          // a tidal water and the waiting words keep the bar they have (it has its own top line)
          <ScrollView style={{ flex: 1 }} testID="water-map-scroll">
            {dv ? (
              <View style={{ borderTopWidth: 1.5, borderTopColor: palette.ink }} testID="water-map-bar"
                    pointerEvents={kept ? "none" : "auto"} aria-busy={kept}>
                <WaterInset column style={{ paddingTop: SPACE.s2, paddingBottom: SPACE.s3 }}>{shortCard(dv)}</WaterInset>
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

/** The parts row: the list's toggle on a water of many parts, the quiet one-part line on a water of one (T875). Under the
 *  map on a phone; under "Show regulations" in the split (the steps head the text column there). */
function Parts({ vm, palette, act, split }: { vm: WaterMapVM; palette: Palette; act: (a: WaterMapAction) => void; split: boolean }) {
  const place = split ? { marginTop: 8 } : { marginTop: -4, marginBottom: 6 };
  return vm.list ? <PartsList list={vm.list} palette={palette} act={act} tall={split} place={place} />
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
 * Parts sheet moved here (owner 2026-10-23); tapping a part on the map still works. Normal weight throughout (T151: no
 * bold competing with the map's colours); the list scrolls inside a bounded box so the bar stays on screen.
 */
function PartsList({ list, palette, act, tall, place }: {
  list: NonNullable<WaterMapVM["list"]>; palette: Palette; act: (a: WaterMapAction) => void; tall: boolean;
  place: { marginTop: number; marginBottom?: number };
}) {
  // back closes the open list before it leaves the water (app/BACK.md "Back, everywhere")
  useBackLayer(list.open, () => act({ type: "list" }));
  // a pick closes the list, so the row that had focus is gone: focus goes back to the toggle (still drawn), not to the
  // top of the page — a keyboard or screen-reader reader stays where they were (T150 review)
  const toggle = useRef<ViewInstance>(null);
  const pick = (ix: number) => { act({ type: "part", ix }); (toggle.current as { focus?: () => void } | null)?.focus?.(); };
  return (
    <View style={{ ...place, flexShrink: 1, minHeight: 0 }} testID="water-map-parts">
      <Pressable ref={toggle} onPress={() => act({ type: "list" })} accessibilityRole="button" accessibilityLabel={list.toggle}
                 aria-expanded={list.open} testID="water-map-parts-toggle"
                 style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: SPACE.s2 }}>
        <Icon name="parts" colour={palette.accent} size={20} />
        <Text style={{ ...TYPE.body, flex: 1, color: palette.accent }}>{list.toggle}</Text>
        <Icon name={list.open ? "collapse" : "expand"} colour={palette.accent} size={20} />
      </Pressable>
      {list.open && (
        <ScrollView style={{ maxHeight: tall ? 380 : 232, flexShrink: 1, minHeight: tall ? 132 : 0, marginBottom: 10, borderTopWidth: 1, borderTopColor: palette.line,
                             borderBottomWidth: 1.5, borderBottomColor: palette.ink }}
                    // (T1418 "C") from 1.3x it scrolls inside the short card's scroll: Android hands it the drag
                    nestedScrollEnabled
                    accessibilityRole="radiogroup" accessibilityLabel={list.title} testID="water-map-parts-list"
                    {...arrowFocusProps()}>
          {list.rows.map((r) => (
            <Pressable key={r.ix} onPress={() => pick(r.ix)} accessibilityRole="radio"
                       aria-checked={r.here} accessibilityLabel={r.aria} testID={`water-map-part-${r.ix}`}
                       style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: SPACE.s2,
                                paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: palette.line }}>
              <Text style={{ ...TYPE.body, width: 16, color: palette.accent }}>{r.here ? WATER_MAP_WORDS.partsHere : ""}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ ...TYPE.body, color: palette.ink }}>{r.name}</Text>
                {r.note ? <Text style={{ ...TYPE.small, color: palette.sub }}>{r.note}</Text> : null}
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

/** ▼ / ▲: a `stepHeight` (53 px at 1×) button; at an end it is disabled (a solid `line` frame, faded 0.45: never dashed) and says so ("Lowest part" / "Highest part"). Into another
 *  water its words say where (owner 2026-10-21 late: "▲ Upstream into Chilliwack River"): half the bar at 390 px, so
 *  the words wrap, centred, to two lines at most and a longer name is cut with an ellipsis (the full words stay the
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
      <Text numberOfLines={stacked ? undefined : 2} ellipsizeMode="tail" maxFontSizeMultiplier={CAPPED_SCALE} testID={`water-map-step-${dir}`}
            style={{ ...TYPE.bodyStrong, fontFamily: disabled ? TYPE.bodyStrong.fontFamily : TYPE.metaBold.fontFamily,
                     flexShrink: 1, textAlign: "center", color: disabled ? palette.sub : palette.ink }}>{label}</Text>
    </Pressable>
  );
}

/** "Show regulations for this part" (a tidal water's: "for this water"): the bar's one filled button. `centred`: its words
 *  centred when they wrap (the short card's, T1418 "C"). */
function RegsButton({ regs, palette, ring, onShowRegs, centred = false }: {
  regs: { item: string; partIx: number; label: string }; palette: Palette; ring?: ReturnType<typeof useCoachTarget>;
  onShowRegs: (item: ItemId, partIx: number) => void; centred?: boolean;
}) {
  return (
    <Pressable ref={ring} onPress={() => onShowRegs(regs.item as ItemId, regs.partIx)} accessibilityRole="button"
               accessibilityLabel={regs.label} testID="water-map-regs"
               style={{ minHeight: 52, marginTop: 8, alignItems: "center", justifyContent: "center",
                        backgroundColor: palette.accent }}>
      <Text style={{ ...TYPE.bodyStrong, fontFamily: TYPE.metaBold.fontFamily, color: palette.onAccent,
                     ...(centred ? { textAlign: "center" as const } : {}) }}>
        {regs.label}
      </Text>
    </Pressable>
  );
}

/** (T1418 "C") The short card's "More about this water": a 44 px toggle, as the parts row's (icon, words, chevron). */
function MoreAbout({ open, palette, onPress }: { open: boolean; palette: Palette; onPress: () => void }) {
  // back closes the open row before it leaves the water (app/BACK.md "Back, everywhere")
  useBackLayer(open, onPress);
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
  position: "absolute" as const, left: 10, right: 10, bottom: 10, paddingTop: 6, paddingBottom: 8, paddingLeft: 12,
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

/** A boundary mark, open: its words, the parts above it, the part below it (the prototype's `markPop`). */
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
    <View style={card(palette)} role="dialog" aria-label={pop.title} testID="water-map-mark">
      <Head title={pop.title} close={pop.close} palette={palette} onClose={() => act({ type: "mark", ix: null })} />
      {side(pop.upLabel, pop.up)}
      {side(pop.downLabel, [pop.down])}
    </View>
  );
}
