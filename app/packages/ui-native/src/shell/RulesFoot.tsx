/**
 * (T1189) THE RULES MAP'S FOOT: the floating line (the Trout & char | Salmon picker, the Map key chip, and on a phone the © last, see
 * `FootLine`) while the regulations are drawn; and, while another water colouring is chosen in the Layers sheet, that colouring's key bar.
 * PROPOSAL (desktop): the key is the same chip at every width (the desktop's centred key card is gone), and the line stacks with the legend
 * bar over the map's foot. The key chip's rows are the bar's own (T396), moved here unchanged out of `MapLegend.tsx` with the chip (T1211): the opened key
 * stands over the line. The picker is the strip that was the desktop's top-row switch (T856): one switch for every width now.
 */
import { closedKey, depthLineWords, GEAR_LEGEND, MAP_KEY, OBSTACLE_ICON_KINDS, salmonLegend, WATER_STATUS_LINE, WATER_STATUSES,
         type WaterStatus } from "@app/core";
import { closedCueColour, gearEdgeColour, issueStripeColours, notFishingColours, regionEdgeStyle, salmonCasingColour, salmonStatusColour } from "@app/map/colours";
import { useMemo } from "react";
import { View } from "react-native";
import { tabsAsRail, useDepthUnit, useLayoutClass, type HeldLookStore } from "@app/ui";
import { ObstacleIcon } from "../icons";
import { Text } from "../Text";
import { LegendCount, LegendStrip } from "../Chrome";
import { legendColour } from "../LayersSheet";
import { LEGEND_TEXT, TYPE } from "../type";
import { onSatellite, satelliteKeyEdge, type Palette } from "../theme";
import type { MapColouring } from "./useMapColouring";
import { FootLine, KeyOver } from "./FootLine";
import { MapKeyCard, MapKeyChip, useMapKey } from "./MapKey";
import { useHeldStep } from "../heldMap";
import { RegsLayerStrip } from "./RegsLayerStrip";
import { DepthBandKey } from "./DepthBandKey";
import { LandKeyGroup } from "./LandKey";
import { PrivateLandKeyGroup } from "./PrivateLandKey";
import { CorridorKeyGroup } from "./CorridorKey";

export function RulesFoot({ col, palette: drawnPalette, theme, mapDay, look, onLine }: {
  col: MapColouring; palette: Palette; theme: string;
  /** The day shown: the key says "Closed on Oct 10" for it. */
  mapDay: Date | null;
  /** (T566) the key held until the map draws the chosen colouring: the picker's chosen cell is busy meanwhile */
  look?: HeldLookStore<unknown>;
  onLine?: (h: number) => void;
}) {
  const { layers, mm } = col;
  // (T940) over satellite the key's status swatches are the satellite set the map paints there
  const sat = mm.waterOnImagery;
  const palette = useMemo(() => (sat ? onSatellite(drawnPalette, theme) : drawnPalette), [drawnPalette, theme, sat]);
  const edgeOf = (colour: string) => (sat ? satelliteKeyEdge(palette, colour) : undefined);
  const phone = !tabsAsRail(useLayoutClass());
  const depthLine = depthLineWords(useDepthUnit());   // (T1397) the depth-line rows follow the Depth units setting
  const key = useMapKey(!phone);   // (T1189 PROPOSAL) a desktop's key is open by default, as main's is
  // (T396) the regulations key's entries, laid in two rows below (`LegendRows`)
  const gearRows = col.gearMarked ? GEAR_LEGEND.map((m) => (
    <LegendCount key={m} palette={palette} colour={gearEdgeColour(theme)} edge={m === "fly" ? "solid" : "dashed"} tight
                 label={MAP_KEY.gear[m]} />
  )) : [];
  // (T759) THE ISSUE STRIPE'S ENTRY: only while the Salmon key is up and the feed has a water the stripe can mark
  const issueRow = col.issueFeed ? [
    <LegendCount key="issue" palette={palette} colour={palette.sub} line tight issue={issueStripeColours(theme)} label={MAP_KEY.issue} />,
  ] : [];
  // (T377) A CLASS IS TAPPABLE while the map draws it: a tap shows it alone, again (or the one shown) shows all
  const tap = (cls: string) => (col.statusOk
    ? { onPress: () => col.isolate(cls), alone: col.isolated === cls, faded: col.isolated != null && col.isolated !== cls }
    : {});
  // (T937) one entry per status, No access too: Salmon's key wears that very entry (not tappable there: no salmon class)
  const statusRow = (s: WaterStatus, tapped: boolean) => (
    <LegendCount key={s} palette={palette} colour={palette.waterStatus[s]} outline={edgeOf(palette.waterStatus[s])} tight
                 line dotted={WATER_STATUS_LINE[s] === "dotted"} striped={s === "closed" ? closedCueColour(theme) : undefined}
                 label={s === "closed" ? closedKey(mapDay) : MAP_KEY.status[s]} {...(tapped ? tap(s) : {})} />
  );
  const statusRows = WATER_STATUSES.map((s) => statusRow(s, true));
  const salmonRows = salmonLegend().map((r) => (
    <LegendCount key={r.status} palette={palette} colour={salmonStatusColour(theme, r.status, sat)} outline={edgeOf(salmonStatusColour(theme, r.status, sat))} line tight
                 striped={r.status === "closed" ? closedCueColour(theme) : undefined}
                 cased={r.status === "open" ? salmonCasingColour(theme) ?? undefined : undefined}
                 label={MAP_KEY.salmon[r.status]} {...tap(r.status)} />
  ));
  // (T300) FISH OBSTACLES ON: their marks join the key, one icon and a word each (the same drawings the map wears)
  const obstacles = layers.effective.groups.obstacles === true ? (
    <View key="obstacles" testID="legend-obstacles" style={{ width: "100%", flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, rowGap: 4 }}>
      {OBSTACLE_ICON_KINDS.map((k) => (
        <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
          <ObstacleIcon type={k} ink={palette.ink} size={16} />
          <Text style={{ ...TYPE.small, fontSize: LEGEND_TEXT, lineHeight: 20, color: palette.sub }}>{MAP_KEY.obstacle[k]}</Text>
        </View>
      ))}
    </View>
  ) : null;
  // (T1269) DEPTH LINES ON: the thin line (numbered in metres) and the heavier 10 m line join the key, in the line's own colour
  const depthLines = layers.effective.groups.depth === true ? (
    <View key="depth-lines" testID="legend-depth-lines" style={{ width: "100%", flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, rowGap: 4 }}>
      <LegendCount palette={palette} colour={palette.contour} outline={palette.ink} line tight entryId="legend-depth-line" label={depthLine.line} />
      <LegendCount palette={palette} colour={palette.contour} outline={palette.ink} line tight entryId="legend-depth-index" label={depthLine.index} />
      {/* (T1289) the colour bands under the lines: their 13 steps, metres and feet */}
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
        {depthLines}
      </LegendStrip>
    );
  }
  // the picker: Trout & char | Salmon, where the release offers the salmon colouring (`salmonOffered`)
  const held = useHeldStep() !== null;   // (T1537) a held map has no fish switch
  const strip = col.salmonOffered && !held ? <RegsLayerStrip col={col} palette={palette} look={look} /> : null;
  if (!col.statusOk) return null;
  const off = <LegendCount key="off" palette={palette} colour={notFishingColours(theme).fill} tight
                           rim={notFishingColours(theme).edge} label={MAP_KEY.notFishing} />;
  const salmon = col.regsLayer === "salmon";
  const region = regionEdgeStyle(theme);
  // the opened key's rows are the bar's own (T396): the three classes, then the rest; Salmon's issue entry on a third
  const rows = salmon ? [salmonRows.slice(0, 3), [...salmonRows.slice(3), statusRow("no_access", false), ...gearRows], issueRow]
                      : [statusRows.filter((s) => s.key !== "no_access"), [...statusRows.filter((s) => s.key === "no_access"), ...gearRows, off]];
  // then the map's other marks: the region boundary (both modes draw it) and the obstacles while on
  const lines = <>
    <LegendCount palette={palette} colour={region.colour} line boundary={region.dash} entryId="legend-region" tight label={MAP_KEY.region} />
    {obstacles}
    <LandKeyGroup palette={palette} theme={theme} />
    {layers.effective.groups.ownership === true && <PrivateLandKeyGroup palette={palette} far={col.landFar} />}
    {/* (T1411) a phone's saved satellite corridors on screen */}
    <CorridorKeyGroup palette={palette} corridors={col.corridors} />
    {depthLines}
  </>;
  // (T377) the class shown alone, said on the chip (open or closed) with its one-tap way back
  const cls = col.isolated;
  const isolated = cls == null ? null : salmon
    ? { label: MAP_KEY.salmon[cls as keyof typeof MAP_KEY.salmon] ?? cls, colour: salmonStatusColour(theme, cls as never, sat) }
    : { label: cls === "closed" ? closedKey(mapDay) : MAP_KEY.status[cls as keyof typeof MAP_KEY.status] ?? cls,
        colour: palette.waterStatus[cls as WaterStatus] };
  // (T1498) the map's lead colours, the Key button's bars: the first three of the salmon key, or the three water statuses
  const lead = salmon ? salmonLegend().slice(0, 3).map((r) => salmonStatusColour(theme, r.status, sat))
                      : (["own", "base", "closed"] as const).map((s) => palette.waterStatus[s]);
  return (
    <>
    <KeyOver card={key.open ? <MapKeyCard palette={palette} rows={rows} lines={lines} /> : undefined} />
    <FootLine onHeight={onLine} palette={palette}>
      <MapKeyChip palette={palette} open={key.open} onToggle={key.toggle} lead={lead}
                  isolated={isolated} onShowAll={() => { if (cls != null) col.isolate(cls); }} />
      {strip}
    </FootLine>
    </>
  );
}
