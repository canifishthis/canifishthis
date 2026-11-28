/**
 * (T1189) THE CONDITIONS MAP'S FOOT: its floating line (the quantity picker, Flow | Level | Temp) over the legend bar below it
 * (the ramp or the temperature bands, the watershed group's days). THE ONE PLACE the Conditions foot is built: the legend bar and the
 * ring's key are TODAY'S CODE MOVED HERE UNCHANGED out of `MapLegend.tsx` (T1189 lane (i)); lane (iii) (the forecast row, the pale
 * days) edits this file and not the Shell, `BrowseHost` or `MapLegend`. A day's pick is `col.pickDay`, the same call the top-left
 * horizon chips make (those go with lane (iii)).
 */
import { CHANGE_LEGEND, changeMarkWords, CONDITIONS_PICKER, FLOW_LEGEND, OTHER_QUANTITY_WORDS, TEMP_LEGEND } from "@app/core";
import { gaugeOnlyColours } from "@app/map/colours";
import { useMemo } from "react";
import { View } from "react-native";
import { tabsAsRail, useLayoutClass } from "@app/ui";
import { CornerStrip, MAP_CELL } from "../CornerStrip";
import { LEGEND_RAMP_MAX, LegendCount, LegendRamp, LegendStrip } from "../Chrome";
import { BasinDays } from "../BasinDays";
import { changeRampStops, flowRampStops, onSatellite, type Palette } from "../theme";
import type { MapColouring } from "./useMapColouring";
import { FootLine } from "./FootLine";

/** the Conditions legend bar: what the colours mean for the quantity shown, and the watershed group's days (moved unchanged) */
export function ConditionsBar({ col, palette: drawnPalette, theme }: { col: MapColouring; palette: Palette; theme: string }) {
  const { flowParam, horizon, mm, cond } = col;
  // (T940) over satellite the key's swatches are the satellite set the map paints there
  const sat = mm.basemap === "satellite";
  const palette = useMemo(() => (sat ? onSatellite(drawnPalette, theme) : drawnPalette), [drawnPalette, theme, sat]);
  // (T904) the desktop's Conditions key is a card over the map, not a bar under it; phones and narrow web keep the bar
  const card = tabsAsRail(useLayoutClass());
  // The readings on screen, as positions on the legend's own scale (sentinels excluded: a state, not a point).
  const visibleMarks = cond.marks;
  return (
    <LegendStrip palette={palette} full card={card}>
      {/* NO QUANTITY SWITCH HERE (owner 2026-10-22): Flow · Level · Temperature is the Layers sheet's Show, one
          choice — a second switch in the strip would be two answers to "where do I change this". The ramp below
          names the quantity shown; the horizon control stays on the map (`horizons`). (T1189: the picker is the floating line above) */}
      {
      // READ FROM THE STYLE, never restated. These seven hex values used to be
      // written out here while the map's own ramp resolved to three shades of one
      // blue — so the legend promised red-through-cyan and the map drew a wash of
      // blue. A legend that disagrees with its map is worse than no legend.
      flowParam === "temperature" ? (
        // A DIFFERENT SCALE ENTIRELY, so a different legend. The flow ramp under
        // temperature dots was the map promising a ranking it was not drawing —
        // and these thresholds are absolute degrees, not positions in a record.
        // ONE ROW. The Conditions strip renders its children in a plain column so
        // the flow ramp can span the screen — which stacked these three bands
        // vertically and took three lines of map to say what fits on one. A legend
        // is a caption; the moment it needs three rows it has become a panel.
        // The bands and their words are the publisher's (`TEMP_LEGEND`, from `_TEMP_BANDS`); the colours are
        // the map's own for them (`palette.temp`, from @app/core `TEMP_BAND_TOKEN`, as the dots are painted).
        <View style={{ flexDirection: "row", alignItems: "center", gap: 18,
                       flexWrap: "wrap" }}>
          {TEMP_LEGEND.map((b) => (
            <LegendCount key={b.band} palette={palette} colour={palette.temp[b.band]}
                         label={b.label} />
          ))}
        </View>
      ) : horizon === "change" ? (
        // THE EXPECTED CHANGE (T52): the same map mode's change stops, its words from core — falling · steady ·
        // rising, the bracket over "little change" — and the gauges on screen as marks, like the flow legend
        <>
          {/* (T300) the ELF low-water statement is not on the map: it lives in the chart's collapsed Sources and notes */}
          <LegendRamp palette={palette} title={CHANGE_LEGEND.title}
                      low={CHANGE_LEGEND.low} mid={CHANGE_LEGEND.mid} high={CHANGE_LEGEND.high}
                      band={CHANGE_LEGEND.steady} markWords={changeMarkWords}
                      describe={CHANGE_LEGEND.describe}
                      stops={changeRampStops(theme)} marks={visibleMarks} />
        </>
      ) : (
        <>
          <LegendRamp palette={palette}
                      title={FLOW_LEGEND.title[flowParam === "level" ? "level" : "discharge"]}
                      low={FLOW_LEGEND.low} mid={FLOW_LEGEND.mid} high={FLOW_LEGEND.high}
                      stops={flowRampStops(theme)} marks={visibleMarks} />
        </>
      )
      }
      {/* (T377) THE CENTRE GROUP'S DAYS, under the ramp in the bottom bar: a tap on a day is the horizon chips' pick */}
      {col.basinDays && (
        <View style={{ width: "100%", maxWidth: LEGEND_RAMP_MAX, alignSelf: "center", marginTop: 4 }}>
          <BasinDays state={col.basinDays} palette={palette} theme={theme} onPick={col.pickDay} layout="strip"
                     testID="legend-basin-days" />
        </View>
      )}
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
 * gauge dots are drawn, never under Temperature. A card over the map's bottom-left corner, above the foot block and the map's scale bar (`bottom` =
 * the foot's height), square corners, never in the way of a tap. The other legends (ramp, status key) stay in the bar (T367).
 */
/** (T681) the map's own scale bar sits at its bottom-left corner (≈ 28 px with its margin): the card starts above it */
const SCALE_CLEAR = 36;

export function GaugeOnlyKey({ col, palette, theme, bottom }: { col: MapColouring; palette: Palette; theme: string; bottom: number }) {
  const { flowParam, layers } = col;
  if (!(layers.effective.layers.gauges === true && flowParam !== "temperature")) return null;
  const ring = gaugeOnlyColours(theme);
  return (
    <View testID="gauge-only-key" style={{ pointerEvents: "none", position: "absolute", left: 8, bottom: bottom + SCALE_CLEAR,
                                           paddingVertical: 6, paddingHorizontal: 9, borderRadius: palette.r.box, borderWidth: 1,
                                           borderColor: palette.line, backgroundColor: palette.card, opacity: 0.96 }}>
      <LegendCount palette={palette} colour={ring.fill} ring={ring.ring}
                   label={OTHER_QUANTITY_WORDS[flowParam === "level" ? "discharge" : "level"].key} />
    </View>
  );
}
