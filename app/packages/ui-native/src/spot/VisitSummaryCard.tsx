/**
 * (T1317, owner 2026-11-30: "A but make sure the flow band is the same as everywhere else. it will be the same component
 * everywhere") A VISIT'S SUMMARY: the flow with its trend pill over THE APP'S OWN FLOW BAND (`LegendRamp`, drawn exactly as the
 * gauge page draws it, `GaugeReading`: the flow ramp, the mark where the visit sat, "Normal" the middle half), then four small
 * weather tiles of one height. Draws `VisitSummary` (core, from the frozen record); a flow the record does not hold draws no band
 * and says so.
 */
import { View } from "react-native";
import { Text } from "../Text";
import { FLOW_LEGEND, GAUGE_PAGE_WORDS } from "@app/core";
import type { VisitPageVM } from "@app/ui";
import { LegendRamp } from "../Chrome";
import { Icon, type IconName } from "../icons";
import { TYPE } from "../type";
import { flowRampStops, round, SPACE, type Palette } from "../theme";

export function VisitSummaryCard({ summary, palette, theme }: { summary: VisitPageVM["summary"]; palette: Palette; theme: string }) {
  const f = summary.flow;
  return (
    <View testID="visit-summary" style={{ gap: SPACE.s3, padding: 14, borderRadius: palette.r.box, borderWidth: 1,
                                           borderColor: palette.line2, backgroundColor: palette.card }}>
      {f ? (
        <View style={{ gap: SPACE.s2 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Icon name="conditions" colour={palette.live} size={18} />
            <Text testID="visit-flow" style={{ ...TYPE.bodyStrong, color: palette.ink, flex: 1 }}>{f.head}</Text>
            {f.trend && (
              <View testID="visit-flow-trend" style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: round(12), backgroundColor: palette.tint }}>
                <Text style={{ ...TYPE.caption, color: palette.ink }}>{f.trend}</Text>
              </View>
            )}
          </View>
          {f.percentile !== null ? (
            <LegendRamp palette={palette} stops={flowRampStops(theme)} marks={[f.percentile]} title=""
                        low={FLOW_LEGEND.low} mid={f.normal} high={FLOW_LEGEND.high} counted={false}
                        tickLabel={(_n, at) => GAUGE_PAGE_WORDS.barMark(FLOW_LEGEND.near(at))}
                        describe={`${FLOW_LEGEND.scale(FLOW_LEGEND.title.discharge, FLOW_LEGEND.low, FLOW_LEGEND.high, f.normal)}. ${GAUGE_PAGE_WORDS.barMark(FLOW_LEGEND.near(f.percentile))}`} />
          ) : null}
        </View>
      ) : (
        <Text testID="visit-flow-none" style={{ ...TYPE.small, color: palette.sub }}>{summary.noFlow}</Text>
      )}
      <View style={{ flexDirection: "row", gap: 8 }}>
        {summary.tiles.map((t) => {
          const icon = (t.key === "air" ? summary.tileIcons.air ?? "cloud" : t.key === "rain" ? "cloudRain" : t.key === "pressure" ? "conditions" : "change") as IconName;
          return (
            <View key={t.key} testID={`visit-tile-${t.key}`} accessible accessibilityLabel={t.said}
                  style={{ flex: 1, minWidth: 0, minHeight: 84, alignItems: "center", justifyContent: "center", gap: 2, padding: 6,
                           borderRadius: palette.r.box, backgroundColor: palette.tint }}>
              <Icon name={icon} colour={palette.sub} size={18} />
              <Text numberOfLines={1} style={{ ...TYPE.bodyStrong, color: palette.ink }}>{t.top}</Text>
              <Text numberOfLines={1} style={{ ...TYPE.caption, color: palette.sub }}>{t.sub}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}
