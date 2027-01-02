/**
 * (T2196, jasij 2027-01-02 "it needs the unchanging part only") THE CONDITIONS TAB IN A WEB PAGE THAT IS BUILT AHEAD: what stays true of this water, and the
 * live cards as empty boxes that keep their place and claim nothing. The running app never draws it (`isPrerendering`); its own tab takes over.
 */
import { View } from "react-native";
import { CONDITIONS_WORDS, figureIn, gaugePath, OUTLOOK_WORDS as W } from "@app/core";
import type { SectionId, WaterSource } from "@app/data";
import { useLastingConditions } from "@app/ui";
import { cardFace, SoftCard, SOFT_PAD } from "./Soft";
import { Text } from "./Text";
import { GUTTER, SPACE, type Palette } from "./theme";
import { TYPE } from "./type";

const HELD = { now: 176, days: 300 } as const;

export function LastingConditions({ source, section, here, lead, palette }: {
  source: WaterSource; section: SectionId; here: { lat: number; lon: number } | null; lead: React.ReactNode; palette: Palette;
}) {
  const got = useLastingConditions(source, section, here), v = got.state === "ready" ? got.value : null;
  const held = (height: number) => <View aria-hidden style={{ height, ...cardFace(palette) }} />;
  return (
    <View testID="lasting-conditions" style={{ backgroundColor: palette.page, paddingHorizontal: GUTTER, paddingTop: SPACE.s3, paddingBottom: SPACE.s4, gap: SPACE.s4 }}>
      <View style={{ marginHorizontal: -GUTTER }}>{lead}</View>
      {held(HELD.now)}
      {held(HELD.days)}
      {v && (
        <View testID="lasting-gauge" style={{ padding: SOFT_PAD, gap: SPACE.s1, ...cardFace(palette) }}>
          {!v.gauge.lake && <Text style={{ ...TYPE.meta, color: palette.sub }}>{v.gauge.own ? W.gauge : W.bestGauge}</Text>}
          {/* a plain link: this page is read before any script runs (react-native-web's `href`, which react-native does not type) */}
          <Text {...({ href: gaugePath(v.gauge.station, v.gauge.name) } as object)} style={{ ...TYPE.bodyStrong, color: palette.accent }}>{v.gauge.name}</Text>
          {v.gauge.far && <Text style={{ ...TYPE.meta, color: palette.ink }}>{W.away(v.gauge.far.about, v.gauge.far.way)}</Text>}
          {v.controlled && <Text style={{ ...TYPE.meta, color: palette.ink }}>{W.controlled}</Text>}
        </View>
      )}
      {v && v.months.length > 0 && (
        <SoftCard palette={palette} testID="lasting-months">
          <Text accessibilityRole="header" style={{ ...TYPE.name, color: palette.ink }}>{W.byMonth}</Text>
          {v.months.map((m) => (
            <View key={m.label} style={{ flexDirection: "row", justifyContent: "space-between", gap: SPACE.s3, paddingVertical: SPACE.s1 }}>
              <Text style={{ ...TYPE.body, color: palette.ink }}>{m.label}</Text>
              <Text style={{ ...TYPE.body, color: palette.ink }}>{`${W.to(figureIn(m.lo, "discharge"), figureIn(m.hi, "discharge"))} ${CONDITIONS_WORDS.unit.discharge}`}</Text>
            </View>
          ))}
        </SoftCard>
      )}
    </View>
  );
}
