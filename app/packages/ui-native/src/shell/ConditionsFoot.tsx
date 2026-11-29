/**
 * (T1189) THE CONDITIONS MAP'S FOOT: its floating line (the quantity picker, Flow | Level | Temp) over the legend bar below it:
 * for Flow and Level "C: forecast row" (`ForecastRow`: a sentence, a tile per day, a key; owner 2026-11-28), for Temp its
 * three bands in words (`TemperatureRow`). THE ONE PLACE the Conditions foot is built. A tap on a day's tile is the day pick,
 * `col.pickDay`: the top-left Now | Forecast | Change chips are gone from this map, so the tiles and the row's last cell, Change
 * (T1284: the delta colouring of the streams, its key back in the foot while it is on), are the one control for the day. The
 * ring's key (`GaugeOnlyKey`) is a quiet one-line caption on the map (T1283).
 */
import { CHANGE_LEGEND, changeMarkWords, CONDITIONS_PICKER, OTHER_QUANTITY_WORDS } from "@app/core";
import { MAP_GEOMETRY } from "@app/map";
import { gaugeOnlyColours } from "@app/map/colours";
import { useMemo } from "react";
import { View } from "react-native";
import { tabsAsRail, useLayoutClass } from "@app/ui";
import { CornerStrip, MAP_CELL } from "../CornerStrip";
import { LegendCount, LegendRamp, LegendStrip } from "../Chrome";
import { changeRampStops, onSatellite, type Palette } from "../theme";
import type { MapColouring } from "./useMapColouring";
import { FootLine } from "./FootLine";
import { ForecastRow, TemperatureRow } from "./ForecastRow";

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
        : <>
            <ForecastRow state={forecastRow!} palette={palette} theme={theme} onPick={col.pickDay} />
            {/* (T1284) Change is on: the key for the delta colouring of the streams returns to the foot (falling · steady · rising) */}
            {col.horizon === "change" && (
              <View testID="change-key" style={{ marginTop: 8 }}>
                <LegendRamp palette={palette} title={CHANGE_LEGEND.title} low={CHANGE_LEGEND.low} mid={CHANGE_LEGEND.mid}
                            high={CHANGE_LEGEND.high} band={CHANGE_LEGEND.steady} markWords={changeMarkWords}
                            describe={CHANGE_LEGEND.describe} stops={changeRampStops(theme)} marks={col.cond.marks} />
              </View>
            )}
          </>}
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
  return (
    <>
      <FootLine phone={phone} onHeight={onLine}>
        <CornerStrip palette={palette} testID="conditions-show" label={P.label} radio cellHeight={MAP_CELL}
                     segments={P.options.map((o) => ({ key: o.key, chip: o.chip, label: o.said, on: col.flowParam === o.key,
                                                       onPress: () => col.setFlowParam(o.key) }))} />
      </FootLine>
      <ConditionsBar col={col} palette={palette} theme={theme} />
    </>
  );
}

/**
 * (T636, T681) THE RING, NAMED ONCE — ON THE MAP, not in the bottom bar (owner 2026-11-12: "the condition gauge reporting
 * legend should be on the map instead of at the bottom bar"). A gauge reporting only the other quantity today is a grey dot
 * with a ring on the map (no words beside it); this card says what the ring means, for the quantity shown. Only while the
 * gauge dots are drawn, never under Temperature. (T1283, owner 2026-11-28: "the gauge level legend should be made less intrusive")
 * A QUIET CAPTION now: no border, 11 px words, a faint card behind so it reads on any ground. A card over the map's bottom-left corner, above the foot block and the map's scale bar (`bottom` =
 * the foot's height), square corners, never in the way of a tap. The other legends (ramp, status key) stay in the bar (T367).
 */
/** (T681) the map's own scale bar sits at its bottom-left corner (≈ 28 px with its margin): the card starts above it */
const SCALE_CLEAR = 36;
/** (T1283) the note stands on the map's own left grid line (the scale bar's `scaleLeft`), not 8 px in */
const GAUGE_KEY_LEFT = MAP_GEOMETRY.scaleLeft;

export function GaugeOnlyKey({ col, palette, theme, bottom }: { col: MapColouring; palette: Palette; theme: string; bottom: number }) {
  const { flowParam, layers } = col;
  if (!(layers.effective.layers.gauges === true && flowParam !== "temperature")) return null;
  const ring = gaugeOnlyColours(theme);
  return (
    <View testID="gauge-only-key" style={{ pointerEvents: "none", position: "absolute", left: GAUGE_KEY_LEFT, bottom: bottom + SCALE_CLEAR,
                                           paddingVertical: 2, paddingHorizontal: 6, borderRadius: palette.r.box,
                                           backgroundColor: palette.card, opacity: 0.8 }}>
      <LegendCount palette={palette} colour={ring.fill} ring={ring.ring} quiet
                   label={OTHER_QUANTITY_WORDS[flowParam === "level" ? "discharge" : "level"].key} />
    </View>
  );
}
