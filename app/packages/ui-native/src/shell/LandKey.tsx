/**
 * (T1822) THE LAND'S KEY GROUP: the four land areas the map always draws (a park's green tint, Indigenous land's brown, the red hatching of
 * land with no public access, an ecological reserve or a national park, and the hatching of permit-only land), in the one key card of the
 * maps that draw them. The colours, tints and hatches are the map's own (`landKeyColours`); the words are core's (`MAP_KEY.land`).
 */
import { MAP_KEY } from "@app/core";
import { landKeyColours, type LandKind } from "@app/map/colours";
import { View } from "react-native";
import { Text } from "../Text";
import { LEGEND_TEXT, TYPE } from "../type";
import { SPACE, type Palette } from "../theme";

/** the swatch's side, px */
const SIDE = 16;
/** the hatch's stripes across the swatch: how far each stands from the middle, px (the map's weave is 6 to 8 px apart) */
const STRIPES = [-6, 0, 6] as const;

/** One area as the map draws it: its tint or its hatch on the map's own ground, in its own edge. */
export function LandSwatch({ theme, kind }: { theme: string; kind: LandKind }) {
  const c = landKeyColours(theme)[kind];
  const stripe = (turn: string) => STRIPES.map((x) => (
    <View key={`${turn}${x}`} style={{ position: "absolute", left: (SIDE - 2) / 2 + x - 0.75, top: -SIDE / 2, width: 1.5, height: SIDE * 2,
                                       backgroundColor: c.colour, transform: [{ rotate: turn }] }} />
  ));
  return (
    <View testID={`swatch-land-${kind}`} aria-hidden style={{ width: SIDE, height: SIDE, backgroundColor: c.ground, borderWidth: 1, borderColor: c.edge, overflow: "hidden" }}>
      {c.hatch === "none" ? <View style={{ flex: 1, backgroundColor: c.colour, opacity: c.opacity }} /> : stripe("45deg")}
      {c.hatch === "both ways" && stripe("-45deg")}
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
