/**
 * (T1189) THE INFO MAP'S FOOT: its floating line (the picker: Runs, and Stocked / Depth once a release carries them: a segment is
 * drawn only from its data being present, `infoSegments`) over today's Runs foot. THE ONE PLACE the Info foot is built: the Runs key
 * and the runs bar are TODAY'S CODE MOVED HERE UNCHANGED out of `MapLegend.tsx` (T1189 lane (i)); lane (ii) (Stocked, Depth and their
 * one-line keys) edits this file and not the Shell, `BrowseHost` or `MapLegend`.
 */
import { INFO_PICKER, infoSegments, MAP_KEY, RUN_WORDS, slotsFor, type InfoSegment } from "@app/core";
import { runStateColour } from "@app/map/colours";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { tabsAsRail, useLayoutClass } from "@app/ui";
import { CornerStrip, MAP_CELL } from "../CornerStrip";
import { RunDayCaption, RunDaySlider, RunSpeciesChips } from "../RunsControls";
import type { FishImages } from "../regs/types";
import { legendCard } from "../Chrome";
import { useCoachTarget } from "../CoachMarks";
import { LABEL_SCALE, LEGEND_TEXT, TYPE } from "../type";
import { round, type Palette } from "../theme";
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
 * The Info foot: the floating line (the picker), the run-size key down the right and the runs bar. `bottom` is the block the key
 * stands over (the foot's height, as `RunsKey` always had it).
 */
export function InfoFoot({ col, palette, theme, fishImages, bottom, onLine }: {
  col: MapColouring; palette: Palette; theme: string; fishImages?: FishImages; bottom: number;
  onLine?: (h: number) => void;
}) {
  const phone = !tabsAsRail(useLayoutClass());
  // a segment is drawn from its data being present: only Runs is fed today (Stocked and Depth are lane (ii)'s). PROPOSAL: a picker of ONE
  // segment is still drawn (it says what the map shows); the plan left this open
  const segments = infoSegments({ runs: col.runsOffered, stocked: false, depth: false });
  const picked: InfoSegment = "runs";
  return (
    <>
      <RunsKey theme={theme} palette={palette} bottom={bottom} />
      {segments.length > 0 && (
        <FootLine phone={phone} onHeight={onLine}>
          {segments.length === 1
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
                           segments={segments.map((k) => ({ key: k, chip: INFO_PICKER.segments[k].chip, label: INFO_PICKER.segments[k].said,
                                                             on: k === picked, onPress: () => {} }))} />}
        </FootLine>
      )}
      <RunsLegend col={col} palette={palette} theme={theme} fishImages={fishImages} />
    </>
  );
}
