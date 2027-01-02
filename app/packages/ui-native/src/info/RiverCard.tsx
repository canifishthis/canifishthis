/**
 * (T2197; jasij 2027-01-02: "this looks decent") ALONG THE RIVER, drawn from its mouth up: what stands on it in order with the map's own numbers, and a bar where salmon and
 * steelhead stop. A press on a place shows it on the map. Core's `riverStops` says where the bar stands and how many rows show first.
 */
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { FACTS_CARD_WORDS as W, riverStops, type riverLine, type StreamMapView } from "@app/core";
import { infoMarkColours, reachKeyColours } from "@app/map/colours";
import { Badge } from "../Badge";
import { Chevron } from "../Chevron";
import { Icon, ObstacleIcon } from "../icons";
import { Pressable } from "../Pressable";
import { hitProps, MIN_HIT } from "../regs/hit";
import { Text } from "../Text";
import { round, SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { FactsCard, ShowAll } from "./FactsCard";

const DISC = 28, LINE = 8, ROW = { flexDirection: "row", alignItems: "center", gap: SPACE.s3, minHeight: 48 } as const, END = { ...ROW, minHeight: 36 } as const;

export function RiverCard({ view, line, theme, palette, onGo }: {
  view: StreamMapView; line: ReturnType<typeof riverLine>; theme: string; palette: Palette; /** show a place on the map; null: no map here */ onGo: ((n: number) => void) | null;
}) {
  const [all, setAll] = useState(false), rows = view.along?.rows ?? [], { reach, stop, few } = riverStops(view, line), shown = all ? rows : rows.slice(0, few), whole = shown.length === rows.length;
  const { ink, paper } = infoMarkColours(theme), swum = reachKeyColours(theme).dark, water = palette.depthBands[4]!, at = line?.whole ? rows.length + 1 : line?.reach ? stop : 0;
  const railOf = (i: number) => (at !== null && i < at ? swum : water);
  const rail = (c: string, part: "whole" | "upper" | "lower" = "whole") => <View pointerEvents="none" style={{ position: "absolute", left: (DISC - LINE) / 2, width: LINE, top: part === "lower" ? "50%" : 0, bottom: part === "upper" ? "50%" : 0, backgroundColor: c }} />;
  const disc = (fill: string, child?: ReactNode) => <View style={{ width: DISC, height: DISC, borderRadius: round(DISC), backgroundColor: fill, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: palette.card }}>{child}</View>;
  const swim = (
    <View style={{ flex: 1 }}>
      {reach.map((w) => <Text key={w} style={{ ...TYPE.bodyStrong, color: palette.ink }}>{w}</Text>)}
      <View style={{ alignSelf: "flex-start" }}><Badge palette={palette} label={view.modelled} /></View>
    </View>
  );
  const bar = reach.length > 0 && (
    <View testID="facts-river-reach" style={{ ...ROW, paddingVertical: SPACE.s2 }}>
      {rail(line?.reach ? swum : water, "upper")}{rail(water, "lower")}
      <View style={{ width: DISC, height: 6, backgroundColor: palette.ink }} />
      {swim}
    </View>
  );
  return (
    <FactsCard title={view.along?.title ?? view.words?.title ?? null} aside={rows.length ? view.along!.kmHead : null} palette={palette} testID="facts-river">
      {/* (T2212) fish that swim the whole river have no bar: the words stand over a line that is theirs up to the source */}
      {stop === null && reach.length > 0 && <View testID="facts-river-reach" style={{ flexDirection: "row" }}>{swim}</View>}
      {(rows.length > 0 || stop !== null || line?.whole) && (
        <View>
          <View style={END}>
            {rail(line?.reach ? swum : water, "lower")}{disc(line?.reach ? swum : water)}
            <Text style={{ ...TYPE.body, color: palette.sub, flex: 1 }}>{W.mouth}</Text>
          </View>
          {shown.map((r, i) => {
            const body = (
              <>
                {rail(railOf(i))}{disc(ink, <Text maxFontSizeMultiplier={1.1} style={{ ...TYPE.metaBold, color: paper }}>{r.n}</Text>)}
                <View style={{ width: 24, alignItems: "center" }}>{r.kind === "lake" ? <Icon name="conditions" size={20} colour={palette.ink} /> : <ObstacleIcon type={r.kind} ink={palette.ink} size={24} />}</View>
                <View style={{ flex: 1 }}>
                  <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.words}</Text>
                  {r.sub && <Text style={{ ...TYPE.meta, color: palette.sub }}>{r.sub}</Text>}
                </View>
                <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.kmText}</Text>
                {onGo && r.at && <Chevron kind="next" colour={palette.accent} size={16} />}
              </>
            );
            return (
              <View key={r.key}>
                {i === stop && bar}
                {onGo && r.at ? <Pressable testID={`stream-along-${r.n}`} accessibilityRole="button" accessibilityLabel={r.label} onPress={() => onGo(r.n)} {...hitProps({ w: 200, h: MIN_HIT })} style={ROW}>{body}</Pressable>
                  : <View testID={`stream-along-${r.n}`} accessible accessibilityLabel={r.label} style={ROW}>{body}</View>}
              </View>
            );
          })}
          {whole && (
            <>
              {stop === rows.length && bar}
              <View style={END}>{rail(railOf(rows.length), "upper")}{disc(railOf(rows.length))}<Text style={{ ...TYPE.body, color: palette.sub }}>{W.source}</Text></View>
            </>
          )}
        </View>
      )}
      {!whole && <ShowAll words={W.all(rows.length)} onPress={() => setAll(true)} palette={palette} testID="facts-river-all" />}
      {whole && rows.length > 0 && <Text testID="facts-river-caption" style={{ ...TYPE.small, color: palette.sub }}>{view.along!.caption}</Text>}
      {view.words?.dam && <Text testID="facts-river-dam" style={{ ...TYPE.body, color: palette.ink }}>{view.words.dam}</Text>}
    </FactsCard>
  );
}
