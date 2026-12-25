/**
 * (T1332 stage C, owner's pick "B+A") "FISH SEEN HERE" (open): a row per species the Known BC Fish Observations hold for the
 * water: its picture (the regulations' own fish art, where the code has one), its name, a SPAWNING tag where spawning was seen,
 * and the last year seen; the caption says it is not a complete list. Core's `fishSeen` gives the rows and every word.
 *
 * (T1557, T1784) A ROW WHOSE FISH THE REGULATIONS PAGE HOLDS A PICTURE FOR OPENS WHAT IT LOOKS LIKE, in the same `regs/SheetHost`
 * (`useFishSheets`): facts alone, never a rule. A fish with none is no press and draws no chevron. Done / back close it, back on Facts.
 */
import { useState } from "react";
import { Image, View } from "react-native";
import { withFishSheets, type FishSeen, type SheetKey } from "@app/core";
import type { ItemId, SectionId, WaterSource } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { Chevron } from "../Chevron";
import { MIN_HIT } from "../regs/hit";
import { SheetHost } from "../regs/SheetHost";
import { useFishSheets } from "./useFishSheets";
import { InfoSection } from "../InfoPanels";
import type { FishImages } from "../regs/types";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { Badge, BadgeRow } from "../Badge";
import { NameValue, useNarrowWindow } from "../NameValue";

export function FishSeenSection({ fish: listed, fishImages, palette, source, item, section, part, loader }: {
  fish: FishSeen; fishImages?: FishImages; palette: Palette;
  /** the water the Facts tab shows: what the regulations page (and so the species sheets) is read for */
  source: WaterSource; item: ItemId | null; section: SectionId | null; part: number | null; loader: ReleaseLoader | null;
}) {
  const [open, setOpen] = useState<SheetKey | null>(null);
  const narrow = useNarrowWindow(); // (T1946) the picture gives way there, so the "spawning" tag keeps clear of the arrow
  const page = useFishSheets({ on: true, source, item, section, part, loader });
  const fish = withFishSheets(listed, page?.sheet ?? null);
  return (
    <InfoSection testID="info-fish" title={fish.title} palette={palette}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{fish.head}</Text>
        <Text style={{ ...TYPE.small, color: palette.sub }}>{fish.lastSeen}</Text>
      </View>
      {fish.rows.map((r) => {
        const art = fishImages?.[r.code]?.[0]?.thumb;
        const body = (
          <>
            {art ? <Image source={art} resizeMode="contain" accessibilityIgnoresInvertColors style={{ width: narrow ? 28 : 44, height: 22 }} /> : null}
            <NameValue name={r.name} fontSize={TYPE.bodyStrong.fontSize} gap={SPACE.s2}
                       value={r.lastYear !== null && <Text style={{ ...TYPE.figure, color: palette.ink }}>{r.lastYear}</Text>}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: SPACE.s2, rowGap: SPACE.s1 }}>
              <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.name}</Text>
              {r.spawning && (
                <BadgeRow>
                  <Badge palette={palette} look="strong" label={fish.spawningTag} textTestID={`info-fish-${r.code}-spawning`} />
                </BadgeRow>
              )}
            </View>
            </NameValue>
            {r.open && <Chevron kind="next" colour={palette.sub} size={16} />}
          </>
        );
        const row = { flexDirection: "row", alignItems: "center", gap: SPACE.s2, paddingVertical: SPACE.s1,
                      borderTopWidth: 1, borderTopColor: palette.line } as const;
        const key = r.open;
        return key ? (
          <Pressable key={r.code} testID={`info-fish-${r.code}`} accessibilityRole="button" accessibilityLabel={r.label}
                     onPress={() => setOpen(key)} style={{ ...row, minHeight: MIN_HIT }}>{body}</Pressable>
        ) : (
          <View key={r.code} testID={`info-fish-${r.code}`} accessible accessibilityLabel={r.label} style={row}>{body}</View>
        );
      })}
      <Text testID="info-fish-caption" style={{ ...TYPE.small, color: palette.sub }}>{fish.caption}</Text>
      {page && <SheetHost page={page} open={open} onOpen={setOpen} onClose={() => setOpen(null)} palette={palette} fish={fishImages} />}
    </InfoSection>
  );
}
