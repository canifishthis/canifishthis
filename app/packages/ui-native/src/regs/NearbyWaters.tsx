/**
 * (T1152, owner 2027-01-01 "B: nearby waters") THE BOX AT THE FOOT OF A WATER'S RULES PAGE: four waters near it, and on the website "All of
 * Region 2". Each water opens on the Rules of its part that is near, on top of this one (Back returns). In the page Google reads, each is a link to that water's own
 * page (tools/seo `linkNearby`, by the test id). Core `nearbyWaters` picks them; nothing is drawn until they are read.
 */
import { View } from "react-native";
import { NEARBY_WORDS, regionPath } from "@app/core";
import type { ItemId } from "@app/data";
import { Chevron } from "../Chevron";
import { siteHref } from "../siteHref";
import { Text } from "../Text";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { WaterInset } from "../WaterFrame";
import { MIN_HIT } from "./hit";
import { RegsPress } from "./RegsPress";

const ROW = { minHeight: MIN_HIT, flexDirection: "row", alignItems: "center", gap: SPACE.s1, maxWidth: "100%" } as const;

export function NearbyWaters({ near, palette, onOpen }: {
  near: { readonly waters: readonly { readonly item: ItemId; readonly name: string; readonly part: number }[]; readonly regions: readonly number[] };
  palette: Palette; onOpen: (item: ItemId, part: number) => void;
}) {
  const regions = near.regions.flatMap((n) => { const link = siteHref(regionPath(n)); return link ? [{ n, link }] : []; });
  if (!near.waters.length && !regions.length) return null;
  const words = (t: string) => (
    <>
      <Text style={{ ...TYPE.small, color: palette.accent, flexShrink: 1 }}>{t}</Text>
      <Chevron kind="next" colour={palette.accent} size={16} />
    </>
  );
  return (
    <WaterInset testID="nearby-waters" noSnippet style={{ marginTop: SPACE.s3 }}>
      <View style={{ borderWidth: 1.5, borderColor: palette.ink, paddingHorizontal: SPACE.s3, paddingTop: SPACE.s3 }}>
        <Text accessibilityRole="header" style={{ ...TYPE.bodyStrong, color: palette.ink }}>{NEARBY_WORDS.title}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: SPACE.s4 }}>
          {near.waters.map((w) => (
            <RegsPress key={w.item} testID={`nearby-${w.item}`} accessibilityRole="link" onPress={() => onOpen(w.item, w.part)} box={{ w: MIN_HIT, h: MIN_HIT }} style={ROW}>
              {words(w.name)}
            </RegsPress>
          ))}
          {regions.map(({ n, link }) => (
            <RegsPress key={n} testID={`nearby-region-${n}`} {...link} accessibilityRole="link" box={{ w: MIN_HIT, h: MIN_HIT }} style={ROW}>
              {words(NEARBY_WORDS.region(n))}
            </RegsPress>
          ))}
        </View>
      </View>
    </WaterInset>
  );
}
