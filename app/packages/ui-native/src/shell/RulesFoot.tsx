/**
 * (T1189, T2197) THE RULES MAP'S FOOT: the one card of every map (`MapCard`) with Game fish | Salmon and the key, while the regulations are drawn; and, while another
 * water colouring is chosen in the Layers sheet, that colouring's key bar.
 */
import { AGE_CLOSED_WORDS, closedKey, GEAR_LEGEND, MAP_KEY, OBSTACLE_ICON_KINDS, salmonLegend, WATER_STATUS_LINE, WATER_STATUSES,
         type WaterStatus } from "@app/core";
import { closedCueColour, gearEdgeColour, issueStripeColours, notFishingColours, regionEdgeStyle, salmonCasingColour, salmonStatusColour } from "@app/map/colours";
import { useMemo } from "react";
import { View } from "react-native";
import { tabsAsRail, useLayoutClass, type HeldLookStore } from "@app/ui";
import { ObstacleIcon } from "../icons";
import { Text } from "../Text";
import { LegendCount, LegendStrip } from "../Chrome";
import { KeyBar, MapCard } from "./MapCard";
import { KeyBody, landGroup, type KeyEntry } from "./KeyBody";
import { legendColour } from "../LayersSheet";
import { Pressable } from "../Pressable";
import { MIN_HIT } from "../regs/hit";
import { LABEL_PROPS, LEGEND_TEXT, TYPE } from "../type";
import { onSatellite, satelliteKeyEdge, SPACE, type Palette } from "../theme";
import type { MapColouring } from "./useMapColouring";
import { useMapKey } from "./MapKey";
import { useHeldStep } from "../heldMap";
import { RegsLayerStrip } from "./RegsLayerStrip";
import { DepthBandKey } from "./DepthBandKey";
import { ObstaclesFarRow } from "./ObstacleKey";
import { PrivateLandKeyGroup } from "./PrivateLandKey";
import { RiverPlaceKeyRow } from "./RiverPlaceKey";
import { CorridorKeyGroup } from "./CorridorKey";

export function RulesFoot({ col, palette: drawnPalette, theme, mapDay, look }: {
  col: MapColouring; palette: Palette; theme: string;
  /** The day shown: the key says "Closed on Oct 10" for it. */
  mapDay: Date | null;
  /** (T566) the key held until the map draws the chosen colouring: the picker's chosen cell is busy meanwhile */
  look?: HeldLookStore<unknown>;
}) {
  const { layers, mm } = col;
  // (T940) over satellite the key's status swatches are the satellite set the map paints there
  const sat = mm.waterOnImagery;
  const palette = useMemo(() => (sat ? onSatellite(drawnPalette, theme) : drawnPalette), [drawnPalette, theme, sat]);
  const phone = !tabsAsRail(useLayoutClass());
  const key = useMapKey();
  // (T300) FISH OBSTACLES ON: their marks join the key, one icon and a word each (the same drawings the map wears)
  const obstacles = layers.effective.groups.obstacles !== true ? null : col.obstaclesFar ? <ObstaclesFarRow key="obstacles" palette={palette} /> : (
    <View key="obstacles" testID="legend-obstacles" style={{ width: "100%", flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, rowGap: 4 }}>
      {OBSTACLE_ICON_KINDS.map((k) => (
        <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
          <ObstacleIcon type={k} ink={palette.ink} size={16} />
          <Text style={{ ...TYPE.small, fontSize: LEGEND_TEXT, lineHeight: 20, color: palette.sub }}>{MAP_KEY.obstacle[k]}</Text>
        </View>
      ))}
    </View>
  );
  // (T1289) DEPTHS ON: their colours join the key. (T1856) No line does: the map draws the colours and the numbers alone
  const depthLines = layers.effective.groups.depth === true ? (
    <View key="depth-lines" testID="legend-depth-lines" style={{ width: "100%", flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, rowGap: 4 }}>
      <DepthBandKey palette={palette} />
    </View>
  ) : null;
  // ONE COLOURING FOR ALL WATER (Stocked, Depth: the Layers sheet's choice): the measure's key bar, ending with what draws neutral and why
  if (layers.water.drawn !== "regulations") {
    return (
      <LegendStrip palette={palette} wrap card={!phone}>
        {layers.water.legend.map((r, i) => (
          <LegendCount key={r.label} palette={palette} colour={legendColour(palette, r.swatch)}
                       label={layers.water.keyWords[i] ?? r.label} />
        ))}
        {/* (T300) FISH OBSTACLES ON: their marks join the key (`obstacles`, above) */}
        {obstacles}
        <RiverPlaceKeyRow col={col} palette={palette} />
        {depthLines}
      </LegendStrip>
    );
  }
  // the picker: Trout & char | Salmon, where the release offers the salmon colouring (`salmonOffered`)
  const held = useHeldStep() !== null;   // (T1537) a held map has no fish switch
  const strip = col.salmonOffered && !held ? <RegsLayerStrip col={col} palette={palette} look={look} /> : null;
  if (!col.statusOk) return null;
  const salmon = col.regsLayer === "salmon", region = regionEdgeStyle(theme), cue = closedCueColour(theme), shut = notFishingColours(theme), W = MAP_KEY.groups;
  const closed = closedKey(mapDay), statusWords = (s: WaterStatus) => (s === "closed" ? closed : MAP_KEY.status[s]);
  // (T377) a tap on a class shows it alone, again (or "Show all") shows all
  const cls = col.isolated, showAll = () => { if (cls != null) col.isolate(cls); };
  const alone = (c: string) => ({ press: () => col.isolate(c), on: cls === c, off: cls != null && cls !== c });
  // (T940) the satellite set is pale: on the key's ground a colour that needs it has an outline
  const outlined = (c: string) => { const o = sat ? satelliteKeyEdge(palette, c) : undefined; return { line: c, ...(o ? { outline: o } : {}) }; };
  const statusRow = (s: WaterStatus): KeyEntry => ({ key: s, words: statusWords(s), mark: { ...outlined(palette.waterStatus[s]), w: 5, ...(s === "closed" ? { on: cue } : WATER_STATUS_LINE[s] === "dotted" ? { dash: "4 4" } : {}) } });
  const waters: KeyEntry[] = salmon ? [
    ...salmonLegend().map((r) => ({ key: r.status, words: MAP_KEY.salmon[r.status], ...alone(r.status),
                                    mark: { ...outlined(salmonStatusColour(theme, r.status, sat)), w: 5, ...(r.status === "closed" ? { on: cue } : {}), ...(r.status === "open" && !sat && salmonCasingColour(theme) ? { edge: salmonCasingColour(theme)! } : {}) } })),
    statusRow("no_access"),   // (T937) not tappable there: no salmon class
    // (T759) only while the feed has a water the stripe can mark
    ...(col.issueFeed ? [{ key: "issue", words: MAP_KEY.issue, mark: { line: palette.sub, w: 6, on: issueStripeColours(theme).casing } }] : []),
  ] : [
    ...WATER_STATUSES.map((s) => ({ ...statusRow(s), ...alone(s) })),
    { key: "off", words: MAP_KEY.notFishing, mark: { area: shut.fill, rim: shut.edge, rimDash: "4 3" } },
    // (T2008) only where the release says which lakes: the map draws no stripes for another. Not in Salmon, whose map has none
    ...(col.mapStatus?.index.age ? [{ key: "age", words: AGE_CLOSED_WORDS.key, mark: { area: palette.waterStatus.own, hatch: palette.waterStatus.closed, rim: palette.waterStatus.closed } }] : []),
  ];
  const sheet = (
    <KeyBody palette={palette} theme={theme} groups={[
      { title: W.waters, rows: waters },
      { title: W.gear, rows: [
        ...(col.gearMarked ? GEAR_LEGEND.map((m) => ({ key: m, words: MAP_KEY.gear[m], mark: { line: palette.waterStatus.own, edge: gearEdgeColour(theme), ...(m === "fly" ? {} : { edgeDash: "5 4" }) } })) : []),
        { key: "region", words: MAP_KEY.region, mark: { line: region.colour, w: 2, dash: region.dash.map((d) => d * 2).join(" ") } }] },
      landGroup(theme),
      { body: <>
        {obstacles}
        <RiverPlaceKeyRow col={col} palette={palette} />
        {layers.effective.groups.ownership === true && <PrivateLandKeyGroup palette={palette} far={col.landFar} />}
        {/* (T1411) a phone's saved satellite corridors on screen */}
        <CorridorKeyGroup palette={palette} corridors={col.corridors} />
        {depthLines}
      </> }]} />
  );
  // the bar: the first three of the salmon key, or the three water statuses
  const parts = salmon ? salmonLegend().slice(0, 3).map((r) => ({ colour: salmonStatusColour(theme, r.status, sat), word: MAP_KEY.salmon[r.status] }))
    : WATER_STATUSES.filter((s) => s !== "no_access").map((s) => ({ colour: palette.waterStatus[s], word: statusWords(s), flex: s === "base" ? 1.4 : 1 }));
  // (T1211) a class shown alone is never unexplained: with the key shut the card says it, with the one-tap way back. (T2120) Inside the open key the way
  // back has its own row, always there, so its rows never move under a second tap
  const showing = cls == null ? null : salmon ? MAP_KEY.salmon[cls as keyof typeof MAP_KEY.salmon] ?? cls : WATER_STATUSES.includes(cls as WaterStatus) ? statusWords(cls as WaterStatus) : cls;
  if (held) return null;
  return (
    <MapCard testID="rules-map-card" palette={palette}
             bar={<KeyBar palette={palette} parts={parts} open={key.open} toggle={key.toggle} said={!key.open && showing !== null ? MAP_KEY.chip.showingAloud(showing) : undefined} />}
             popup={key.open ? { title: MAP_KEY.chip.chipLabel, onShut: key.toggle, body: sheet, foot: <ShowAll palette={palette} on={cls != null} press={showAll} line /> } : null}>
      {strip && <View style={{ flexDirection: "row", overflow: "hidden" }}>{strip}</View>}
      {!key.open && showing !== null && (
        <View testID="map-key-alone" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", paddingLeft: SPACE.s3, borderTopWidth: strip ? 1 : 0, borderTopColor: palette.line }}>
          <Text testID="map-key-word" style={{ ...TYPE.bodyStrong, color: palette.ink, flexShrink: 1 }}>{MAP_KEY.chip.showing(showing)}</Text>
          <ShowAll palette={palette} on press={showAll} />
        </View>
      )}
    </MapCard>
  );
}

/** every class again; `line`: the open key's last row, faded with nothing to undo */
function ShowAll({ palette, on, press, line = false }: { palette: Palette; on: boolean; press: () => void; line?: boolean }) {
  return (
    <Pressable testID="map-key-show-all" accessibilityRole="button" accessibilityLabel={MAP_KEY.chip.showAll} accessibilityHint={MAP_KEY.chip.showAllHint} disabled={!on} aria-disabled={!on} onPress={press}
               style={{ minHeight: MIN_HIT, flexShrink: 0, justifyContent: "center", paddingHorizontal: SPACE.s3, borderTopWidth: line ? 1 : 0, borderTopColor: palette.line, opacity: on ? 1 : 0.45 }}>
      <Text {...LABEL_PROPS} style={{ ...TYPE.bodyStrong, color: on ? palette.accent : palette.sub }}>{MAP_KEY.chip.showAll}</Text>
    </Pressable>
  );
}
