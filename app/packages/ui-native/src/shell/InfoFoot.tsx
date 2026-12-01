/**
 * (T1189) THE INFO MAP'S FOOT: its floating line (the picker: Runs, and Stocked / Depth once a release carries them: a segment is
 * drawn only from its data being present, `infoSegments`) over today's Runs foot. THE ONE PLACE the Info foot is built: the Runs key
 * and the runs bar are TODAY'S CODE MOVED HERE UNCHANGED out of `MapLegend.tsx` (T1189 lane (i)); lane (ii) (Stocked, Depth and their
 * one-line keys) edits this file and not the Shell, `BrowseHost` or `MapLegend`.
 */
import { DepthBandKey } from "./DepthBandKey";
import { DEPTH_PAST_SHORE, depthKeyWords, depthLegend, infoFootRoom, INFO_PICKER, infoSegments, LAYER_WORDS, MAP_KEY, NO_INFO_FOOT_HEIGHTS, RUN_WORDS, slotsFor, withFootHeight,
         type InfoFootHeights, type InfoSegment } from "@app/core";
import { runStateColour } from "@app/map/colours";
import { useMemo, useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { tabsAsRail, useLayoutClass } from "@app/ui";
import { CornerStrip, MAP_CELL } from "../CornerStrip";
import { RunDayCaption, RunDaySlider, RunSpeciesChips } from "../RunsControls";
import type { FishImages } from "../regs/types";
import { LegendCount, LegendStrip, legendCard } from "../Chrome";
import { legendColour } from "../LayersSheet";
import { useCoachTarget } from "../CoachMarks";
import { LABEL_SCALE, LEGEND_TEXT, TYPE } from "../type";
import { round, unchartedColour, type Palette } from "../theme";
import type { MapColouring } from "./useMapColouring";
import { FootLine } from "./FootLine";

/**
 * (T300) THE RUNS MAP'S KEY: a vertical bar down the right of the map, one band per state in the colour the stream wears,
 * each with a tick and a plain label. An overlay on the map (T275: it takes no room, the map rect does not move), never in
 * the way of a tap (`pointerEvents` none). The colours are the map's own (`runStateColour`).
 */
/** (T309) the map's own furniture at its bottom-right corner — the ⓘ attribution (≤ 36 px) and the scale above it — sits
 *  `insetBottom` over the foot block; an overlay on the map's right edge starts above both, so none covers another. */
export const CORNER_CLEAR = 56;

export function RunsKey({ theme, palette, bottom }: { theme: string; palette: Palette; bottom: number }) {
  const K = MAP_KEY.runs;
  return (
    <View testID="runs-key" accessibilityRole="image" accessibilityLabel={K.describe}
          style={{ pointerEvents: "none", position: "absolute", right: 8, bottom: bottom + CORNER_CLEAR, flexDirection: "row", alignItems: "stretch", gap: 5,
                   paddingVertical: 6, paddingLeft: 7, paddingRight: 8, borderRadius: palette.r.chip, borderWidth: 1,
                   borderColor: palette.line, backgroundColor: palette.card, opacity: 0.96 }}>
      <View style={{ width: 8, borderRadius: round(8), overflow: "hidden" }}>
        {K.rows.map((r) => <View key={r.state} style={{ flex: 1, backgroundColor: runStateColour(theme, r.state) }} />)}
      </View>
      <View style={{ justifyContent: "space-between", gap: 8 }}>
        {K.rows.map((r) => (
          <View key={r.state} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <View style={{ width: 5, height: 1.5, backgroundColor: palette.sub }} />
            <Text style={{ ...TYPE.small, fontSize: 12, lineHeight: 15, color: palette.ink }}>{r.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * (T261, T276) THE RUNS TAB'S FOOT: the day and species line with a "?" that replays the tutorial, and the date slider.
 * That is all: the colour key and the count scale are the tutorial's, the credit is the Sources page's, and the one
 * line below appears only while loading — never the routine offline line. Tap it for the whole text. (T367) What is
 * WRONG (stale, failed) is the bar over the map (`PairBanner`), not a grey line here.
 */
/**
 * (T902) the Runs bar's column: 760 px on a phone; from the tablet class (900 px) up it widens to 960 (the window less its 14 px margins, if narrower) so the species chips
 * (six species and All, each with its fish) sit on one line, with no sideways scroll (RunSpeciesChips wraps if ever more).
 */
const RUNS_PANEL_MAX = { phone: 760, tablet: 960, desktop: 960 } as const;
export function RunsLegend({ col, palette, theme, fishImages }: { col: MapColouring; palette: Palette; theme: string;
                                                                      fishImages?: FishImages }) {
  const r = col.runs;
  const slots = useMemo(() => (r.facts ? slotsFor(r.facts, r.chosen, r.year) : []), [r.facts, r.chosen, r.year]);
  const season = useMemo(() => (r.facts ? r.facts.season(slots) : []), [r.facts, slots]);
  // (T367) each chosen species' own season, in its colour: the histogram stacks them
  const bySpecies = useMemo(() => (r.facts ? r.chosen.map((s) => ({
    name: s.name, colour: palette.runSpecies[s.name] ?? palette.sub, season: r.facts!.season(slotsFor(r.facts!, [s], r.year)),
  })) : []), [r.facts, r.chosen, r.year, palette.sub]);
  const [open, setOpen] = useState(false);
  const layout = useLayoutClass();
  // (T904) the desktop's Runs key is a card over the map, as the Map and Conditions keys are
  const card = tabsAsRail(layout);
  // (T261) the walkthrough points at the species row by this key
  const speciesTarget = useCoachTarget("runs:species");
  const note = !r.problem && r.loading ? RUN_WORDS.loading : null;
  return (
    <View testID={card ? "runs-legend-card" : "runs-legend"}
          style={card ? { ...legendCard(palette), width: "100%", maxWidth: RUNS_PANEL_MAX[layout] + 28, paddingHorizontal: 14, paddingVertical: 8, gap: 6 }
                      : { borderTopWidth: 1, borderTopColor: palette.line, backgroundColor: palette.card,
                          paddingHorizontal: 14, paddingTop: 8, paddingBottom: 8, gap: 6 }}>
      <View style={{ width: "100%", maxWidth: RUNS_PANEL_MAX[layout], alignSelf: "center", gap: 6 }}>
        {/* (T367, owner 2026-11-04) THE SPECIES, in the bar with the rest of run timing (they sat over the map): tap to
            show or hide, long-press for one alone, All for every one; each chip's colour is its band in the histogram */}
        {r.species.length > 0 && (
          <View ref={speciesTarget} collapsable={false}>
            <RunSpeciesChips species={r.species} chosen={r.chosen} onToggle={r.toggle} onOnly={r.only} onAll={r.all}
                             fishImages={fishImages} palette={palette} />
          </View>
        )}
        <RunDayCaption pentad={r.pentad} today={r.today} title={r.chosen.length ? RUN_WORDS.legendTitle(r.chosen.map((s) => s.name)) : null}
                       onToday={() => r.setPentad(r.today)} palette={palette} />
        <RunDaySlider pentad={r.pentad} today={r.today} playing={r.playing} onPentad={r.setPentad} onPlay={r.setPlaying}
                      season={season} bySpecies={bySpecies} theme={theme} palette={palette} />
        {note && (
          <Pressable testID="runs-legend-loading" onPress={() => setOpen((o) => !o)}
                     accessibilityRole="button" accessibilityLabel={note}>
            <Text numberOfLines={open ? undefined : 1}
                  style={{ ...TYPE.small, fontSize: LEGEND_TEXT, lineHeight: 20, color: palette.sub }}>{note}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

/**
 * (T1189 lane ii) THE INFO MAP'S DEPTH FOOT: the Depth colouring's key (the Layers sheet's, in the strip's few words: lines drawn, a chart
 * with no lines only where the release has one, none) and the depth lines' own entries (they draw with it). (T1288, owner: "© only")
 * The credit is the map's own © list's (@app/map credits.ts "Lake depth", shown while depth is drawn), not a second line here.
 */
export function DepthKey({ col, palette, phone, theme, measure }: { col: MapColouring; palette: Palette; phone: boolean; theme: string;
                                                                     /** (T1301 A) the copy drawn nowhere to measure the key: the entries it owns carry no test id of the real key's */
                                                                     measure?: boolean }) {
  const legend = depthLegend(col.depthSegment.sheets);
  const keyWords = depthKeyWords(col.depthSegment.sheets);
  return (
    <LegendStrip palette={palette} wrap card={!phone}>
      {legend.map((r, i) => (
        <LegendCount key={r.label} entryId={measure ? "legend-measure" : undefined} palette={palette} colour={r.swatch.kind === "neutral" ? unchartedColour(theme) : legendColour(palette, r.swatch)} label={keyWords[i] ?? r.label} />
      ))}
      <View key="depth-lines" testID={measure ? undefined : "legend-depth-lines"} style={{ width: "100%", flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, rowGap: 4 }}>
        <LegendCount palette={palette} colour={palette.contour} outline={palette.ink} line tight entryId={measure ? "legend-measure" : "legend-depth-line"} label={MAP_KEY.depthLine.line} />
        <LegendCount palette={palette} colour={palette.contour} outline={palette.ink} line tight entryId={measure ? "legend-measure" : "legend-depth-index"} label={MAP_KEY.depthLine.index} />
        {/* (T1289) the colour bands under the lines: their 13 steps, metres and feet, and the "Not charted" hatch */}
        <DepthBandKey palette={palette} />
        {/* (T1296, owner 2026-11-30: "B: whole ramp") a very shallow lake on screen: its own 0.5 m steps, and the words that say on that
            lake the colours mean these depths (core `DEPTH_FINE_NOTE`) */}
        {col.depthSegment.fine && <DepthBandKey palette={palette} fine />}
        {/* (T1294, owner 2026-11-30: "A only") the chart is drawn as it is; this line says why it can pass the dotted Atlas shore: its swatch is that dotted outline, the line the angler sees running inside the chart */}
        <LegendCount palette={palette} colour={palette.chartShore} line dotted tight entryId={measure ? "legend-measure" : "legend-depth-past-shore"} label={DEPTH_PAST_SHORE} />
      </View>
    </LegendStrip>
  );
}

/**
 * The Info foot: the floating line (the picker), the run-size key down the right and the runs bar; under the Depth segment the depth
 * key and its credit in their place. `bottom` is the block the key stands over (the foot's height, as `RunsKey` always had it).
 *
 * (T1189 lane ii, T1288) THE DEPTH SEGMENT is the Info tab's OWN state (`col.infoDepth` / `col.chooseInfo`): no Layers choice, nothing kept. It is drawn only from
 * the release carrying depth tint data (`infoSegments`, `depthSegment.has`); while the lake file is being read it is a greyed cell that
 * says "Checking", and when the file is there and unreadable one that says "Could not load" and a line says it is a fault: a segment is
 * never absent for a reason the reader is not told. A release with no lake file draws no Depth segment (the one legitimate no-data).
 * Stocked stays absent: no release carries stocking.
 */
export function InfoFoot({ col, palette, theme, fishImages, bottom, onLine }: {
  col: MapColouring; palette: Palette; theme: string; fishImages?: FishImages; bottom: number;
  onLine?: (h: number) => void;
}) {
  const phone = !tabsAsRail(useLayoutClass());
  const { has, file } = col.depthSegment;
  const segments = infoSegments({ runs: col.runsOffered, stocked: false, depth: has });
  const picked: InfoSegment = col.infoDepth ? "depth" : "runs";
  // the Depth cell that is not (yet) a segment: asked and not answered, or answered with a fault
  const wait = !has && (file === "loading" || file === "idle") ? "loading" as const : !has && file === "failed" ? "load-failed" as const : null;
  const choose = (k: InfoSegment) => col.chooseInfo(k);
  // (T1301 A) the heights of the two feet as laid out: the room both keep
  const [seen, setSeen] = useState<InfoFootHeights>(NO_INFO_FOOT_HEIGHTS);
  const heard = (which: keyof InfoFootHeights) => (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    setSeen((s) => withFootHeight(s, which, h));
  };
  return (
    <>
      {picked === "runs" && <RunsKey theme={theme} palette={palette} bottom={bottom} />}
      {segments.length > 0 && (
        <FootLine phone={phone} onHeight={onLine}>
          {segments.length === 1 && !wait
            // (T1189 review P3-9, PROPOSAL) ONE segment is a label, never a radio that does nothing: it says what the map shows;
            // the picker (a radiogroup) is drawn once a second segment exists
            ? <View testID="info-show" accessibilityRole="text" accessibilityLabel={INFO_PICKER.segments[segments[0]!].said}
                    style={{ minHeight: MAP_CELL + 2, paddingHorizontal: 12, justifyContent: "center", backgroundColor: palette.card,
                             borderWidth: 1, borderColor: palette.line2, borderRadius: palette.r.pill, ...palette.lift }}>
                <Text maxFontSizeMultiplier={LABEL_SCALE} style={{ ...TYPE.micro, fontSize: 13, lineHeight: 17, fontWeight: "600", color: palette.ink }}>
                  {INFO_PICKER.segments[segments[0]!].chip}
                </Text>
              </View>
            : <CornerStrip palette={palette} testID="info-show" label={INFO_PICKER.label} radio cellHeight={MAP_CELL}
                           segments={[
                             ...segments.map((k) => ({ key: k, chip: INFO_PICKER.segments[k].chip, label: INFO_PICKER.segments[k].said,
                                                       on: k === picked, onPress: () => choose(k) })),
                             ...(wait ? [{ key: "depth", chip: INFO_PICKER.segments.depth.chip, label: `${INFO_PICKER.segments.depth.said}. ${LAYER_WORDS.tags[wait]}`,
                                           note: LAYER_WORDS.tags[wait], on: false, enabled: false, busy: wait === "loading", onPress: () => {} }] : []),
                           ]} />}
        </FootLine>
      )}
      {wait === "load-failed" && (
        <View style={{ backgroundColor: palette.card, paddingHorizontal: 14, paddingVertical: 4 }}>
          <Text testID="info-depth-fault" style={{ ...TYPE.small, fontSize: LEGEND_TEXT, lineHeight: 20, color: palette.ink }}>{LAYER_WORDS.reasons["load-failed"]}</Text>
        </View>
      )}
      {/* (T1301 A) the foot under the picker keeps the taller of the Runs and Depth feet's room, so the picker does not move on a switch.
          The shorter foot stands at the top of it (the phone's strip keeps its card ground behind the spare room). The Depth key's height is
          measured by a copy that is drawn nowhere (not seen, not read aloud, not touched) while Runs is shown and it has not been seen. */}
      <View testID="info-foot-body" style={{ minHeight: infoFootRoom(seen), backgroundColor: phone ? palette.card : undefined }}>
        <View testID={`info-foot-${picked}`} onLayout={heard(picked)}>
          {picked === "depth" ? <DepthKey col={col} palette={palette} phone={phone} theme={theme} />
            : <RunsLegend col={col} palette={palette} theme={theme} fishImages={fishImages} />}
        </View>
        {picked === "runs" && seen.depth === 0 && (
          <View testID="info-foot-measure" aria-hidden pointerEvents="none" importantForAccessibility="no-hide-descendants"
                style={{ position: "absolute", left: 0, right: 0, top: 0, opacity: 0, overflow: "hidden" }} onLayout={heard("depth")}>
            <DepthKey col={col} palette={palette} phone={phone} theme={theme} measure />
          </View>
        )}
      </View>
    </>
  );
}
