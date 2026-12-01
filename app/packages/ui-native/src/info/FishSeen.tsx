/**
 * (T1332 stage C, owner's pick "B+A") "FISH SEEN HERE" (open): a row per species the Known BC Fish Observations hold for the
 * water: its picture (the regulations' own fish art, where the code has one), its name, a SPAWNING tag where spawning was seen,
 * and the last year seen; the caption says it is not a complete list. Core's `fishSeen` gives the rows and every word.
 */
import { Image, View } from "react-native";
import type { FishSeen } from "@app/core";
import { Text } from "../Text";
import { InfoSection } from "../InfoPanels";
import type { FishImages } from "../regs/types";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";

export function FishSeenSection({ fish, fishImages, palette }: { fish: FishSeen; fishImages?: FishImages; palette: Palette }) {
  return (
    <InfoSection testID="info-fish" title={fish.title} palette={palette}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{fish.head}</Text>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{fish.lastSeen}</Text>
      </View>
      {fish.rows.map((r) => {
        const art = fishImages?.[r.code]?.[0]?.thumb;
        return (
          <View key={r.code} testID={`info-fish-${r.code}`} accessible accessibilityLabel={r.label}
                style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, paddingVertical: SPACE.s1,
                         borderTopWidth: 1, borderTopColor: palette.line }}>
            {art ? <Image source={art} resizeMode="contain" accessibilityIgnoresInvertColors style={{ width: 44, height: 22 }} /> : null}
            <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s2, rowGap: 2 }}>
              <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.name}</Text>
              {r.spawning && (
                <View style={{ paddingHorizontal: SPACE.s2, borderWidth: 1, borderColor: palette.ink, borderRadius: palette.r.chip }}>
                  <Text testID={`info-fish-${r.code}-spawning`} style={{ ...TYPE.pill, color: palette.ink }}>{fish.spawningTag}</Text>
                </View>
              )}
            </View>
            {r.lastYear !== null && <Text style={{ ...TYPE.figure, color: palette.ink }}>{r.lastYear}</Text>}
          </View>
        );
      })}
      <Text testID="info-fish-caption" style={{ ...TYPE.small, color: palette.sub }}>{fish.caption}</Text>
    </InfoSection>
  );
}
