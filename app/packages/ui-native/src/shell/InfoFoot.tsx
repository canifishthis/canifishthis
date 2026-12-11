/**
 * (T1189) THE INFO MAP'S FOOT: its floating line (the picker: Runs, and Stocked / Depth once a release carries them: a segment is
 * drawn only from its data being present, `infoSegments`) over today's Runs foot. THE ONE PLACE the Info foot is built: the Runs key
 * and the runs bar are TODAY'S CODE MOVED HERE UNCHANGED out of `MapLegend.tsx` (T1189 lane (i)); lane (ii) (Stocked, Depth and their
 * one-line keys) edits this file and not the Shell, `BrowseHost` or `MapLegend`.
 * (T1401, T1372 item 9) THE KEYS LEFT: the floating Runs key and the Depth strip are `LegendRow` groups in the one `MapKeyCard` that the one
 * `MapKeyChip` in the floating line opens (`InfoKey.tsx`), as on the Rules tab. What stays here is the controls: the picker, the species
 * chips and the date slider (Runs), and the fault line.
 */
import { depthWaitAria, infoFootRoom, INFO_PICKER, infoSegments, LAYER_WORDS, NO_INFO_FOOT_HEIGHTS, RUN_WORDS, slotsFor, withFootHeight,
         type InfoFootHeights, type InfoSegment } from "@app/core";
import { useMemo, useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { tabsAsRail, useLayoutClass } from "@app/ui";
import { CornerStrip, MAP_CELL } from "../CornerStrip";
import { RunDayCaption, RunDaySlider, RunSpeciesChips } from "../RunsControls";
import type { FishImages } from "../regs/types";
import { legendCard } from "../Chrome";
import { useCoachTarget } from "../CoachMarks";
import { LABEL_SCALE, LEGEND_TEXT, TYPE } from "../type";
import { MAP_EDGE, type Palette } from "../theme";
import type { MapColouring } from "./useMapColouring";
import { FootLine } from "./FootLine";
import { MapKeyCard, MapKeyChip, useMapKey } from "./MapKey";
import { ObstacleKeyGroup } from "./ObstacleKey";
import { infoLead } from "./keyLead";
import { PrivateLandKeyGroup } from "./PrivateLandKey";
import { CorridorKeyGroup } from "./CorridorKey";
import { DepthKeyGroups, RunsKeyGroups } from "./InfoKey";
import { DepthBandKey } from "./DepthBandKey";
import { useProposal } from "../proposal";
import type { LineLook } from "./FootLine";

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
 * The Info foot: the floating line (the picker and the Key chip) and the runs bar; under the Depth segment the line alone.
 *
 * (T1189 lane ii, T1288) THE DEPTH SEGMENT is the Info tab's OWN state (`col.infoDepth` / `col.chooseInfo`): no Layers choice, nothing kept. It is drawn only from
 * the release carrying depth tint data (`infoSegments`, `depthSegment.has`); while the lake file is being read it is a greyed cell that
 * says "Checking", and when the file is there and unreadable one that says "Could not load" and a line says it is a fault: a segment is
 * never absent for a reason the reader is not told. A release with no lake file draws no Depth segment (the one legitimate no-data).
 * Stocked stays absent: no release carries stocking.
 */
export function InfoFoot({ col, palette, theme, fishImages, onLine }: {
  col: MapColouring; palette: Palette; theme: string; fishImages?: FishImages;
  onLine?: (h: number) => void;
}) {
  const phone = !tabsAsRail(useLayoutClass());
  const { has, file } = col.depthSegment;
  const segments = infoSegments({ runs: col.runsOffered, stocked: false, depth: has });
  const picked: InfoSegment = col.infoDepth ? "depth" : "runs";
  // the Depth cell that is not (yet) a segment: asked and not answered, or answered with a fault
  const wait = !has && (file === "loading" || file === "idle") ? "loading" as const : !has && file === "failed" ? "load-failed" as const : null;
  const choose = (k: InfoSegment) => col.chooseInfo(k);
  const key = useMapKey(!phone);
  // (PROPOSAL T1534) where the line stands: a/c at the bottom edge (the Runs card over it), b on top of a painted room
  const look = useProposal("t1534") as LineLook;
  const under = look === "a" || look === "c";
  // (T1301 A) the heights of the two feet as laid out: the room both keep
  const [seen, setSeen] = useState<InfoFootHeights>(NO_INFO_FOOT_HEIGHTS);
  const heard = (which: keyof InfoFootHeights) => (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    setSeen((s) => withFootHeight(s, which, h));
  };
  // (PROPOSAL T1534 a/c) the Runs card over the line, no held room (the line is at the bottom edge and never moves); b: the room under
  // the bar is painted, and under Depth it holds the depth colours
  const keyCard = key.open ? <MapKeyCard palette={palette}
                                               groups={<>
                                                 {picked === "depth" ? <DepthKeyGroups col={col} palette={palette} theme={theme} />
                                                                     : <RunsKeyGroups theme={theme} palette={palette} />}
                                                 {/* (T1302) the Layers sheet's switch has no key of its own now */}
                                                 {col.layers.effective.groups.obstacles === true && <ObstacleKeyGroup palette={palette} />}
                                                 {col.layers.effective.groups.ownership === true && <PrivateLandKeyGroup palette={palette} />}
                                                 <CorridorKeyGroup palette={palette} corridors={col.corridors} />
                                               </>} /> : undefined;
  // (PROPOSAL T1534 a/c) the open key stands over the Runs card, never on it
  const keyOver = under && keyCard ? <View pointerEvents="box-none" style={{ paddingHorizontal: MAP_EDGE, paddingBottom: 8, alignItems: "flex-start" }}>{keyCard}</View> : null;
  const card = under ? (
    <View testID="info-foot-body">{picked === "runs" && <RunsLegend col={col} palette={palette} theme={theme} fishImages={fishImages} />}</View>
  ) : look === "b" ? (
    <View testID="info-foot-body" style={{ minHeight: infoFootRoom(seen), backgroundColor: palette.card }}>
      <View testID={`info-foot-${picked}`} onLayout={heard(picked)}>
        {picked === "runs" ? <RunsLegend col={col} palette={palette} theme={theme} fishImages={fishImages} />
                           : <View style={{ paddingHorizontal: 14, paddingVertical: 10 }}><DepthBandKey palette={palette} /></View>}
      </View>
    </View>
  ) : null;
  const line = (
    <>
      {segments.length > 0 && (
        <FootLine onHeight={onLine} look={look} palette={palette}
                  card={under ? undefined : keyCard}>
          <MapKeyChip palette={palette} open={key.open} onToggle={key.toggle}
                      lead={infoLead(picked, col, palette, theme)} />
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
                             ...(wait ? [{ key: "depth", chip: INFO_PICKER.segments.depth.chip, label: depthWaitAria(wait),
                                           note: LAYER_WORDS.tags[wait], on: false, enabled: false, busy: wait === "loading", onPress: () => {} }] : []),
                           ]} />}
        </FootLine>
      )}
    </>
  );
  if (look !== null) return <>{keyOver}{under && card}{line}{!under && card}      {wait === "load-failed" && (
        <View style={{ backgroundColor: palette.card, paddingHorizontal: MAP_EDGE, paddingVertical: 4 }}>
          <Text testID="info-depth-fault" style={{ ...TYPE.small, fontSize: LEGEND_TEXT, lineHeight: 20, color: palette.ink }}>{LAYER_WORDS.reasons["load-failed"]}</Text>
        </View>
      )}</>;
  return (
    <>
      {line}
      {wait === "load-failed" && (
        <View style={{ backgroundColor: palette.card, paddingHorizontal: MAP_EDGE, paddingVertical: 4 }}>
          <Text testID="info-depth-fault" style={{ ...TYPE.small, fontSize: LEGEND_TEXT, lineHeight: 20, color: palette.ink }}>{LAYER_WORDS.reasons["load-failed"]}</Text>
        </View>
      )}
      {/* (T1301 A) the foot under the picker keeps the room the Runs foot (species, slider) took once it was seen, so the picker does not
          move on a switch to Depth, whose foot is the line alone now that its key is in the card (T1401). (T1401) That room is the
          Runs foot's own card: under Depth it holds nothing, so it is clear (the map shows through, down to the tab bar) and takes no press. */}
      <View testID="info-foot-body" pointerEvents={picked === "runs" ? "auto" : "none"}
            style={{ minHeight: infoFootRoom(seen), backgroundColor: phone && picked === "runs" ? palette.card : undefined }}>
        <View testID={`info-foot-${picked}`} onLayout={heard(picked)}>
          {picked === "runs" && <RunsLegend col={col} palette={palette} theme={theme} fishImages={fishImages} />}
        </View>
      </View>
    </>
  );
}
