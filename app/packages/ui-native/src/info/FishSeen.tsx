/**
 * (T1332 stage C; T2197) "FISH HERE": a row a fish that the Known BC Fish Observations hold for the water: its picture (the regulations' own fish art, where the code has one), its
 * name, whether it was seen spawning, and the last year seen; the caption says it is not a complete list. Core's `fishSeen` gives the rows and every word.
 *
 * (T1557, T1784) A ROW WHOSE FISH THE REGULATIONS PAGE HOLDS A PICTURE FOR OPENS WHAT IT LOOKS LIKE, in the same `regs/SheetHost`
 * (`useFishSheets`): facts alone, never a rule. A fish with none is no press and draws no chevron. Done / back close it, back on Facts.
 */
import { useState } from "react";
import { Image, useWindowDimensions, View } from "react-native";
import { FACTS_CARD_WORDS as W, withFishSheets, type FishSeen, type SheetKey } from "@app/core";
import type { ItemId, SectionId, WaterSource } from "@app/data";
import type { ReleaseLoader } from "@app/data/release";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { hitProps } from "../regs/hit";
import { Chevron } from "../Chevron";
import { NameValue } from "../NameValue";
import { SheetHost } from "../regs/SheetHost";
import { useFishSheets } from "./useFishSheets";
import type { FishImages } from "../regs/types";
import { SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { useCappedScale } from "../textScale";
import { ShowAll } from "./FactsCard";

/** up to this many are all shown; of more, the first few */
const ALL = 7, FIRST = 5;

export function FishHere({ fish: listed, fishImages, palette, source, item, section, part, loader }: {
  fish: FishSeen; fishImages?: FishImages; palette: Palette;
  /** the water the Facts tab shows: what the regulations page (and so the species sheets) is read for */
  source: WaterSource; item: ItemId | null; section: SectionId | null; part: number | null; loader: ReleaseLoader | null;
}) {
  const [open, setOpen] = useState<SheetKey | null>(null), [all, setAll] = useState(false);
  const page = useFishSheets({ on: true, source, item, section, part, loader }), fish = withFishSheets(listed, page?.sheet ?? null);
  const shown = all || fish.rows.length <= ALL ? fish.rows : fish.rows.slice(0, FIRST);
  const picture = { width: useWindowDimensions().width / useCappedScale() < 300 ? 44 : 76, height: 36 };   // (T1946) the picture gives way to the name, which is never broken inside a word
  return (
    <View testID="info-fish">
      {shown.map((r) => {
        const art = fishImages?.[r.code]?.[0]?.thumb, key = r.open;
        const row = { flexDirection: "row", alignItems: "center", gap: SPACE.s3, minHeight: 52, paddingVertical: SPACE.s1, borderTopWidth: 1, borderTopColor: palette.line } as const;
        const body = (
          <>
            <View style={picture}>{art && <Image source={art} resizeMode="contain" accessibilityIgnoresInvertColors style={picture} />}</View>
            {/* (T2212) the year goes under the name where the name's longest word has no room beside it */}
            <NameValue name={r.name} fontSize={TYPE.bodyStrong.fontSize} gap={SPACE.s2} value={r.when && <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.when}</Text>}>
              <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{r.name}</Text>
              {r.spawning && <Text testID={`info-fish-${r.code}-spawning`} style={{ ...TYPE.meta, color: palette.sub }}>{W.spawning}</Text>}
            </NameValue>
            {key && <Chevron kind="next" colour={palette.accent} size={16} />}
          </>
        );
        return key ? <Pressable key={r.code} testID={`info-fish-${r.code}`} accessibilityRole="button" accessibilityLabel={r.label} onPress={() => setOpen(key)} {...hitProps({ w: 200, h: 52 })} style={row}>{body}</Pressable>
          : <View key={r.code} testID={`info-fish-${r.code}`} accessible accessibilityLabel={r.label} style={row}>{body}</View>;
      })}
      {shown.length < fish.rows.length && <ShowAll words={W.allKinds(fish.rows.length)} onPress={() => setAll(true)} palette={palette} testID="info-fish-all" />}
      <Text testID="info-fish-caption" style={{ ...TYPE.small, color: palette.sub, paddingTop: SPACE.s2, borderTopWidth: 1, borderTopColor: palette.line }}>{fish.caption}</Text>
      {page && <SheetHost page={page} open={open} onOpen={setOpen} onClose={() => setOpen(null)} palette={palette} fish={fishImages} />}
    </View>
  );
}
