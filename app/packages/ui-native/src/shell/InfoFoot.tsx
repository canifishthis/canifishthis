/**
 * (T1189) THE INFO MAP'S FOOT: its floating line (the picker: Runs, and Stocked / Depth once a release carries them: a segment is
 * drawn only from its data being present, `infoSegments`) over today's Runs foot. THE ONE PLACE the Info foot is built: the Runs key
 * and the runs bar are TODAY'S CODE MOVED HERE UNCHANGED out of `MapLegend.tsx` (T1189 lane (i)); lane (ii) (Stocked, Depth and their
 * one-line keys) edits this file and not the Shell, `BrowseHost` or `MapLegend`.
 * (T1401, T1372 item 9) THE KEYS LEFT: the floating Runs key and the Depth strip are `LegendRow` groups in the one `MapKeyCard` that the one
 * `MapKeyChip` in the floating line opens (`InfoKey.tsx`), as on the Rules tab. What stays here is the controls: the picker, the species
 * chips and the date slider (Runs), and the fault line.
 */
import { depthWaitAria, INFO_PICKER, infoSegments, LAYER_WORDS, RUN_WORDS, slotsFor, STOCKING_WORDS, type InfoSegment } from "@app/core";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { tabsAsRail, useLayoutClass } from "@app/ui";
import { RunDayCaption, RunDaySlider, RunSpeciesChips } from "../RunsControls";
import type { FishImages } from "../regs/types";
import { legendCard } from "../Chrome";
import { useCoachTarget } from "../CoachMarks";
import { LABEL_PROPS, LEGEND_TEXT, TYPE } from "../type";
import { SPACE, MAP_EDGE, type Palette } from "../theme";
import type { MapColouring } from "./useMapColouring";
import { FOOT_ROW_GAP, FootLine, KeyOver } from "./FootLine";
import { hitProps, MIN_HIT } from "../regs/hit";
import { FOOT_TAB_H, FootTabs } from "./FootTabs";
import { useSidePanel } from "../sidePanel";
import { MapKeyCard, MapKeyChip, useMapKey } from "./MapKey";
import { ObstacleKeyGroup } from "./ObstacleKey";
import { infoLead } from "./keyLead";
import { RiverPlaceKeyRow } from "./RiverPlaceKey";
import { LandKeyGroup } from "./LandKey";
import { PrivateLandKeyGroup } from "./PrivateLandKey";
import { CorridorKeyGroup } from "./CorridorKey";
import { useHeldStep } from "../heldMap";
import { DepthKeyGroups, RunsKeyGroups, StockedKeyGroups } from "./InfoKey";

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
        {/* (T367, owner 2026-11-04) THE SPECIES, in the bar with the rest of run timing (they sat over the map): a tap
            shows one alone (T2120), All every one; each chip's colour is its band in the histogram */}
        {r.species.length > 0 && (
          <View ref={speciesTarget} collapsable={false}>
            <RunSpeciesChips species={r.species} chosen={r.chosen} onOnly={r.only} onAll={r.all}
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
 * The Info foot: the floating line (the picker and the Key chip) and the runs bar; under the Depth and Stocked segments the line alone.
 *
 * (T1189 lane ii, T1288) THE DEPTH SEGMENT is the Info tab's OWN state (`col.infoDepth` / `col.chooseInfo`): no Layers choice, nothing kept. It is drawn only from
 * the release carrying depth tint data (`infoSegments`, `depthSegment.has`); while the lake file is being read it is a greyed cell that
 * says "Checking", and when the file is there and unreadable one that says "Could not load" and a line says it is a fault: a segment is
 * never absent for a reason the reader is not told. A release with no lake file draws no Depth segment (the one legitimate no-data).
 * (T200) Stocked is drawn once the stocking feed is read and lists lakes; with no feed it is absent.
 */
export function InfoFoot({ col, palette, theme, fishImages, onLine }: {
  col: MapColouring; palette: Palette; theme: string; fishImages?: FishImages;
  onLine?: (h: number) => void;
}) {
  const phone = !tabsAsRail(useLayoutClass());
  const { has, file } = col.depthSegment;
  const segments = infoSegments({ runs: col.runsOffered, stocked: col.hasStocked, depth: has });
  const picked: InfoSegment = col.infoDepth ? "depth" : col.infoStocked ? "stocked" : "runs";
  // the Depth cell that is not (yet) a segment: asked and not answered, or answered with a fault
  const wait = !has && (file === "loading" || file === "idle") ? "loading" as const : !has && file === "failed" ? "load-failed" as const : null;
  // the badges' places could not be read: an empty map would say that no lake was stocked
  const fault = wait === "load-failed" || (picked === "stocked" && col.stockedState === "failed");
  const choose = (k: InfoSegment) => col.chooseInfo(k);
  const [low, setLow] = useState(false);
  const key = useMapKey(!phone, low);
  const held = useHeldStep() !== null;   // (T1386) the paused card hides the fish buttons (the species)
  // (T2004) beside the map, Depth and Stocked have nothing over their buttons: the key stands there, always open (a fault is said in its place)
  const keyStands = useSidePanel() && picked !== "runs" && !fault;
  const keyCard = key.open || keyStands ? <MapKeyCard palette={palette}
                                               groups={<>
                                                 {picked === "depth" ? <DepthKeyGroups col={col} palette={palette} theme={theme} />
                                                                     : picked === "stocked" ? <StockedKeyGroups palette={palette} far={col.stockedFar} all={col.stockedAll} />
                                                                     : <RunsKeyGroups theme={theme} palette={palette} today={col.runs.pentad === col.runs.today} areas={col.fieldOn} />}
                                                 {/* (T1302) the Layers sheet's switch has no key of its own now */}
                                                 {col.layers.effective.groups.obstacles === true && <ObstacleKeyGroup palette={palette} far={col.obstaclesFar} />}
                                                 <RiverPlaceKeyRow col={col} palette={palette} />
                                                 <LandKeyGroup palette={palette} theme={theme} />
                                                 {col.layers.effective.groups.ownership === true && <PrivateLandKeyGroup palette={palette} far={col.landFar} />}
                                                 <CorridorKeyGroup palette={palette} corridors={col.corridors} />
                                               </>} /> : undefined;
  // an open key that stands already has nothing to close: Back would do nothing
  useEffect(() => { if (keyStands && key.open) key.toggle(); }, [keyStands, key.open]);   // eslint-disable-line react-hooks/exhaustive-deps
  const faultLine = fault ? (
    <View style={{ backgroundColor: palette.card, paddingHorizontal: MAP_EDGE, paddingVertical: 4 }}>
      <Text testID="info-depth-fault" style={{ ...TYPE.small, fontSize: LEGEND_TEXT, lineHeight: 20, color: palette.ink }}>{LAYER_WORDS.reasons["load-failed"]}</Text>
    </View>
  ) : null;
  // (T2144) an empty Stocked map says so, with the way to the nearest lake
  const noneLine = !fault && picked === "stocked" && col.noStocked ? (
    <View testID="info-stocked-none" style={{ backgroundColor: palette.card, paddingLeft: MAP_EDGE, paddingTop: SPACE.s1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s3,
                                              ...(phone ? { borderTopWidth: 1, borderTopColor: palette.line } : { alignSelf: "flex-start", marginLeft: MAP_EDGE, marginBottom: FOOT_ROW_GAP, borderWidth: 1, borderColor: palette.line2, ...palette.lift }) }}>
      <Text style={{ ...TYPE.small, fontSize: LEGEND_TEXT, lineHeight: 20, color: palette.ink }}>{STOCKING_WORDS.mapNone}</Text>
      <Pressable testID="info-stocked-nearest" accessibilityRole="button" accessibilityLabel={STOCKING_WORDS.mapNearest} onPress={col.showNearest} {...hitProps({ w: 120, h: MIN_HIT })}
                 style={{ minHeight: MIN_HIT, justifyContent: "center", paddingRight: MAP_EDGE }}>
        <Text {...LABEL_PROPS} style={{ ...TYPE.bodyStrong, color: palette.accent }}>{STOCKING_WORDS.mapNearest}</Text>
      </Pressable>
    </View>
  ) : null;
  // (T1534 A) the Runs card and a fault line stand over the docked bar, and the open key over them: the bar never moves on a switch to
  // Depth (whose foot is the bar alone), so no room is held for the Runs card any more (T1301)
  return (
    <>
      <KeyOver card={keyCard} fault={faultLine} onLow={setLow} besideWidth={fault ? Infinity : picked === "runs" && !held ? RUNS_PANEL_MAX.desktop + 28 : 0}>
        {faultLine}
        {noneLine}
        {/* (T1607 item 5, owner 2026-12-16 "same with white bar on other tabs like facts on webapp desktop") a desktop's runs panel is a card
            on the map (`RunsLegend` card), not a band across the window: no white ground behind it, in the map's edge */}
        <View testID="info-foot-body" style={phone ? { backgroundColor: picked === "runs" && !held ? palette.card : undefined }
                                                   : { paddingHorizontal: MAP_EDGE, paddingBottom: FOOT_ROW_GAP }}>
          <View testID={`info-foot-${picked}`}>
            {picked === "runs" && !held && <RunsLegend col={col} palette={palette} theme={theme} fishImages={fishImages} />}
          </View>
        </View>
      </KeyOver>
      {segments.length > 0 && (
        <FootLine onHeight={onLine} palette={palette}>
          {!keyStands && <MapKeyChip palette={palette} open={key.open} onToggle={key.toggle}
                                     lead={infoLead(picked, col, palette, theme)} />}
          {segments.length === 1 && !wait
            // (T1189 review P3-9, PROPOSAL) ONE segment is a label, never a radio that does nothing: it says what the map shows;
            // the picker (a radiogroup) is drawn once a second segment exists
            ? <View testID="info-show" accessibilityRole="text" accessibilityLabel={INFO_PICKER.segments[segments[0]!].said}
                    style={{ minHeight: FOOT_TAB_H, paddingHorizontal: SPACE.s4, justifyContent: "center", backgroundColor: palette.card,
                             ...(phone ? null : { borderWidth: 1, borderColor: palette.line2, ...palette.lift }) }}>
                <Text {...LABEL_PROPS} style={{ ...TYPE.regsBodyBold, color: palette.ink }}>{INFO_PICKER.segments[segments[0]!].chip}</Text>
              </View>
            : <FootTabs palette={palette} testID="info-show" label={INFO_PICKER.label}
                        tabs={[
                             ...segments.map((k) => ({ key: k, chip: INFO_PICKER.segments[k].chip, label: INFO_PICKER.segments[k].said,
                                                       on: k === picked, onPress: () => choose(k) })),
                             ...(wait ? [{ key: "depth", chip: INFO_PICKER.segments.depth.chip, label: depthWaitAria(wait),
                                           note: LAYER_WORDS.tags[wait], on: false, enabled: false, busy: wait === "loading", onPress: () => {} }] : []),
                           ]} />}
        </FootLine>
      )}
    </>
  );
}
