/**
 * (T1189) THE CONDITIONS MAP'S FOOT: its floating line (the picker, Flow | Level | Temp | Change) over the legend bar below it:
 * for Flow and Level "C: forecast row" (`ForecastRow`: a sentence, a tile per day, a key; owner 2026-11-28), for Temp its
 * three bands in words (`TemperatureRow`). THE ONE PLACE the Conditions foot is built. A tap on a day's tile is the day pick,
 * `col.pickDay`: the top-left Now | Forecast | Change chips are gone from this map, so the tiles are the one control for the day and
 * Change (T1284: the delta colouring of the streams; its key is on the map while it is on, `ChangeKey`) is the picker's fourth segment (T1399). The
 * ring's note ("Ring: gauge reports level") is a legend item in the row's key line (T1283).
 */
import { CONDITIONS_PICKER, LEVEL_RING_KEY, conditionsOptionOn, conditionsOptionPress } from "@app/core";
import { gaugeOnlyColours } from "@app/map/colours";
import { useMemo } from "react";
import { tabsAsRail, useLayoutClass } from "@app/ui";
import { CornerStrip, MAP_CELL } from "../CornerStrip";
import { LegendStrip } from "../Chrome";
import { onSatellite, type Palette } from "../theme";
import type { MapColouring } from "./useMapColouring";
import { FootLine } from "./FootLine";
import { ForecastRow, TemperatureRow } from "./ForecastRow";

/** the Conditions legend bar: for Flow and Level the forecast row, for Temp its bands */
export function ConditionsBar({ col, palette: drawnPalette, theme }: { col: MapColouring; palette: Palette; theme: string }) {
  const { flowParam, mm, forecastRow, layers } = col;
  // (T940) over satellite the key's swatches are the satellite set the map paints there
  const sat = mm.basemap === "satellite";
  const palette = useMemo(() => (sat ? onSatellite(drawnPalette, theme) : drawnPalette), [drawnPalette, theme, sat]);
  // (T904) the desktop's Conditions key is a card over the map, not a bar under it; phones and narrow web keep the bar
  const card = tabsAsRail(useLayoutClass());
  const temperature = flowParam === "temperature";
  // Flow / Level on a map whose data pair is not proven: the map draws no colour and its banner says why; nothing to key
  if (!temperature && forecastRow === null) return null;
  /*
   * (T636, T681; T1283) THE RING, NAMED ONCE: a gauge that reports level has a ring on its dot, in Flow and in Level (T1313; no
   * words beside it); the foot's key line says what the ring means, for the quantity shown, only while the gauge dots are drawn and
   * never under Temperature. It was a card on the map's bottom-left corner: the map cannot keep its labels out from under a card
   * (owner 2026-11-28: "Fix before the cut"), so it is a legend item now and only the scale bar stands in that corner.
   */
  const ring = gaugeOnlyColours(theme);
  const gaugeNote = !temperature && layers.effective.layers.gauges === true
    ? { label: LEVEL_RING_KEY, fill: ring.fill, ring: ring.ring } : null;
  return (
    <LegendStrip palette={palette} full card={card}>
      {/* NO QUANTITY SWITCH HERE (owner 2026-10-22): the picker is the floating line above (T1189) */}
      {temperature
        ? <TemperatureRow palette={palette} />
        : <ForecastRow state={forecastRow!} palette={palette} onPick={col.pickDay} gaugeNote={gaugeNote} />}
    </LegendStrip>
  );
}

/** The Conditions foot: the floating line with the quantity picker, then the legend bar. */
export function ConditionsFoot({ col, palette, theme, onLine }: {
  col: MapColouring; palette: Palette; theme: string;
  /** the line's own height, for the © (`footCreditsInset`) */
  onLine?: (h: number) => void;
}) {
  const phone = !tabsAsRail(useLayoutClass());
  const P = CONDITIONS_PICKER;
  const at = { quantity: col.flowParam, horizon: col.pickedHorizon } as const;
  return (
    <>
      <FootLine phone={phone} onHeight={onLine}>
        <CornerStrip palette={palette} testID="conditions-show" label={P.label} radio cellHeight={MAP_CELL}
                     segments={P.options.map((o) => ({ key: o.key, chip: o.chip, label: o.said, on: conditionsOptionOn(o.key, at),
                                                       onPress: () => {
                                                         // (T1304, T1399) one tap sets quantity and day together; Flow from Change is Flow on Now
                                                         const next = conditionsOptionPress(o.key, at);
                                                         if (next.quantity !== at.quantity) col.setFlowParam(next.quantity);
                                                         if (next.horizon !== at.horizon) col.pickDay(next.horizon);
                                                       } }))} />
      </FootLine>
      <ConditionsBar col={col} palette={palette} theme={theme} />
    </>
  );
}
