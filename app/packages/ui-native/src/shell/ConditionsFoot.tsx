/**
 * (T1189) THE CONDITIONS MAP'S FOOT: its floating line (the picker, Flow | Level | Temp | Change, and the one Key chip) over the
 * bar below it: for Flow and Level "C: forecast row" (`ForecastRow`: a sentence, a tile per day; owner 2026-11-28), for Temp
 * its title and note. THE ONE PLACE the Conditions foot is built. A tap on a day's tile is the day pick, `col.pickDay`; Change
 * (T1284: the delta colouring of the streams) is the picker's fourth segment (T1401, owner 2026-12-04 "A: 4th segment + Key chip").
 * (T1401; T1372 item 9) THE KEY LEFT THE FOOT: the bands, the flow-change line, the ring's line and, while Change is
 * on, its three colours are `LegendRow` groups in the one `MapKeyCard` that the one `MapKeyChip` in the line opens
 * (`ConditionsKey.tsx`), as on the Rules tab. The floating `ChangeKey` is gone with it.
 */
import { CONDITIONS_PICKER, LEVEL_RING_KEY, conditionsOptionOn, conditionsOptionPress, type Horizon } from "@app/core";
import { gaugeOnlyColours } from "@app/map/colours";
import { useMemo } from "react";
import { View } from "react-native";
import { tabsAsRail, useLayoutClass } from "@app/ui";
import { CornerStrip, MAP_CELL } from "../CornerStrip";
import { LegendStrip } from "../Chrome";
import { MAP_EDGE, onSatellite, type Palette } from "../theme";
import type { MapColouring } from "./useMapColouring";
import { FootLine, type LineLook } from "./FootLine";
import { useProposal } from "../proposal";
import { ForecastRow, TemperatureRow } from "./ForecastRow";
import { ConditionsKeyGroups, type ConditionsKeyFor } from "./ConditionsKey";
import { ObstacleKeyGroup } from "./ObstacleKey";
import { leadColours } from "./keyLead";
import { PrivateLandKeyGroup } from "./PrivateLandKey";
import { CorridorKeyGroup } from "./CorridorKey";
import { MapKeyCard, MapKeyChip, useMapKey } from "./MapKey";

/** the key shows Change's three colours while Change is the answered horizon (only Flow answers it: Level and Temperature answer as Now) */
export const changeKeyOn = (horizon: Horizon, flowParam: string): boolean => horizon === "change" && flowParam === "discharge";

/** the Conditions legend bar: for Flow and Level the forecast row, for Temp its bands */
export function ConditionsBar({ col, palette: drawnPalette, theme }: { col: MapColouring; palette: Palette; theme: string }) {
  const { flowParam, mm, forecastRow } = col;
  // (T940) over satellite the key's swatches are the satellite set the map paints there
  const sat = mm.basemap === "satellite";
  const palette = useMemo(() => (sat ? onSatellite(drawnPalette, theme) : drawnPalette), [drawnPalette, theme, sat]);
  // (T904) the desktop's Conditions key is a card over the map, not a bar under it; phones and narrow web keep the bar
  const card = tabsAsRail(useLayoutClass());
  const temperature = flowParam === "temperature";
  // Flow / Level on a map whose data pair is not proven: the map draws no colour and its banner says why; nothing to key
  if (!temperature && forecastRow === null) return null;
  return (
    <LegendStrip palette={palette} full card={card}>
      {/* NO QUANTITY SWITCH HERE (owner 2026-10-22): the picker is the floating line above (T1189) */}
      {temperature
        ? <TemperatureRow palette={palette} />
        : <ForecastRow state={forecastRow!} palette={palette} onPick={col.pickDay} gaugeNote={null} />}
    </LegendStrip>
  );
}

/** The Conditions foot: the floating line with the quantity picker and the Key chip, then the bar. */
export function ConditionsFoot({ col, palette: drawnPalette, theme, onLine }: {
  col: MapColouring; palette: Palette; theme: string;
  /** the line's own height */
  onLine?: (h: number) => void;
}) {
  const phone = !tabsAsRail(useLayoutClass());
  const key = useMapKey(!phone);   // a desktop's key is open by default, as the Rules tab's is
  // (PROPOSAL T1534) a/c: the line at the bottom edge, the day tiles over it; b: the bar on top of them
  const look = useProposal("t1534") as LineLook;
  const under = look === "a" || look === "c";
  const P = CONDITIONS_PICKER;
  const at = { quantity: col.flowParam, horizon: col.pickedHorizon } as const;
  const sat = col.mm.basemap === "satellite";
  const palette = useMemo(() => (sat ? onSatellite(drawnPalette, theme) : drawnPalette), [drawnPalette, theme, sat]);
  const temperature = col.flowParam === "temperature";
  const row = col.forecastRow;
  // Flow / Level on a map whose data pair is not proven draws no colour: nothing to key, no chip
  const keyed = temperature || row !== null;
  // (T636, T681; T1283) THE RING, NAMED ONCE: a gauge that reports level has a ring on its dot (Flow and Level, never Temperature), said in the key only while the gauge dots are drawn
  const ringColours = gaugeOnlyColours(theme);
  const ready = row !== null && row.state === "ready" ? row.vm : null;
  const f: ConditionsKeyFor = {
    temperature,
    moves: ready !== null && ready.moveLine && ready.moves,
    change: changeKeyOn(col.horizon, col.flowParam),
    ring: !temperature && col.layers.effective.layers.gauges === true
      ? { label: LEVEL_RING_KEY, fill: ringColours.fill, ring: ringColours.ring } : null,
  };
  const card = key.open && keyed
    ? <MapKeyCard palette={palette} groups={<>
                  <ConditionsKeyGroups palette={palette} theme={theme} f={f} />
                  {/* (T1302) the Layers sheet's switch has no key of its own now: the marks join this card while it is on */}
                  {col.layers.effective.groups.obstacles === true && <ObstacleKeyGroup palette={palette} />}
                  {col.layers.effective.groups.ownership === true && <PrivateLandKeyGroup palette={palette} />}
                  <CorridorKeyGroup palette={palette} corridors={col.corridors} />
                </>} />
    : undefined;
  const bar = <ConditionsBar col={col} palette={drawnPalette} theme={theme} />;
  return (
    <>
      {under && card && <View pointerEvents="box-none" style={{ paddingHorizontal: MAP_EDGE, paddingBottom: 8, alignItems: "flex-start" }}>{card}</View>}
      {under && bar}
      <FootLine onHeight={onLine} card={under ? undefined : card} look={look} palette={palette}>
        {/* (T1408) the Key chip is the line's FIRST cell on every map: the same place, the same three colours */}
        {keyed && <MapKeyChip palette={palette} open={key.open} onToggle={key.toggle} lead={leadColours(palette, theme, f)} />}
        <CornerStrip palette={palette} testID="conditions-show" label={P.label} radio cellHeight={MAP_CELL} tight={phone}
                     segments={P.options.map((o) => ({ key: o.key, chip: o.chip, label: o.said, on: conditionsOptionOn(o.key, at),
                                                       onPress: () => {
                                                         // (T1304, T1401) one tap sets quantity and day together; Flow from Change is Flow on Now
                                                         const next = conditionsOptionPress(o.key, at);
                                                         if (next.quantity !== at.quantity) col.setFlowParam(next.quantity);
                                                         if (next.horizon !== at.horizon) col.pickDay(next.horizon);
                                                       } }))} />
      </FootLine>
      {!under && bar}
    </>
  );
}
