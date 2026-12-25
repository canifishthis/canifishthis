/**
 * (T1822) THE LAND'S KEY GROUP: the four land areas the map always draws (a park's green tint, Indigenous land's brown, the red hatching of
 * land with no public access, an ecological reserve or a national park, and the hatching of permit-only land), in the one key card of the
 * maps that draw them. The colours, tints and hatches are the map's own (`landKeyColours`); the words are core's (`MAP_KEY.land`).
 */
import { AGE_CLOSED_WORDS, MAP_KEY } from "@app/core";
import { landKeyColours, type LandKind } from "@app/map/colours";
import { View } from "react-native";
import { Text } from "../Text";
import { LEGEND_TEXT, TYPE } from "../type";
import { SPACE, type Palette } from "../theme";

/** the swatch's side, px */
const SIDE = 16;
/** the hatch's stripes across the swatch: how far each stands from the middle, px (the map's weave is 6 to 8 px apart) */
const STRIPES = [-6, 0, 6] as const;

/** The weave's stripes over a swatch `SIDE` px a side, in one direction. */
function stripes(colour: string, turn: string, width = 1.5) {
  return STRIPES.map((x) => (
    <View key={`${turn}${x}`} style={{ position: "absolute", left: (SIDE - 2) / 2 + x - width / 2, top: -SIDE / 2, width, height: SIDE * 2,
                                       backgroundColor: colour, transform: [{ rotate: turn }] }} />
  ));
}

/**
 * (T2008) A lake closed to most anglers 16 and over, as the Rules map draws it: red stripes and a red border over the lake's own colour (the
 * one most of these lakes have: a water with its own rules).
 */
export function AgeClosedSwatch({ palette }: { palette: Palette }) {
  const red = palette.waterStatus.closed;
  return (
    <View testID="swatch-age-closed" aria-hidden style={{ width: SIDE, height: SIDE, backgroundColor: palette.waterStatus.own, borderWidth: 2, borderColor: red, overflow: "hidden" }}>
      {stripes(red, "45deg", 2)}
    </View>
  );
}

/** One area as the map draws it: its tint or its hatch on the map's own ground, in its own edge. */
export function LandSwatch({ theme, kind }: { theme: string; kind: LandKind }) {
  const c = landKeyColours(theme)[kind];
  const stripe = (turn: string) => stripes(c.colour, turn);
  return (
    <View testID={`swatch-land-${kind}`} aria-hidden style={{ width: SIDE, height: SIDE, backgroundColor: c.ground, borderWidth: 1, borderColor: c.edge, overflow: "hidden" }}>
      {c.hatch === "none" ? <View style={{ flex: 1, backgroundColor: c.colour, opacity: c.opacity }} /> : stripe("45deg")}
      {c.hatch === "double" && stripe("-45deg")}
    </View>
  );
}

/** (T2008) its line in the Rules map's key, whole: a sentence, so a line of its own under the short entries. */
export function AgeClosedKeyRow({ palette }: { palette: Palette }) {
  return (
    <View testID="legend-age-closed" style={{ flexDirection: "row", alignItems: "center", columnGap: SPACE.s2 }}>
      <AgeClosedSwatch palette={palette} />
      <Text style={{ ...TYPE.small, fontSize: LEGEND_TEXT, lineHeight: 20, color: palette.sub, flexGrow: 1, flexShrink: 1 }}>{AGE_CLOSED_WORDS.key}</Text>
    </View>
  );
}

export function LandKeyGroup({ palette, theme }: { palette: Palette; theme: string }) {
  const words = { ...TYPE.small, fontSize: LEGEND_TEXT, lineHeight: 20 };
  return (
    <View testID="legend-land" style={{ rowGap: SPACE.s1 }}>
      <Text style={{ ...words, color: palette.ink, fontWeight: "600" }}>{MAP_KEY.landTitle}</Text>
      {(Object.keys(MAP_KEY.land) as LandKind[]).map((k) => (
        <View key={k} testID="legend-land-row" style={{ flexDirection: "row", alignItems: "center", columnGap: SPACE.s2 }}>
          <LandSwatch theme={theme} kind={k} />
          <Text style={{ ...words, color: palette.sub, flexGrow: 1, flexShrink: 1 }}>{MAP_KEY.land[k]}</Text>
        </View>
      ))}
    </View>
  );
}
