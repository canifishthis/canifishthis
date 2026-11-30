/**
 * (T1317, owner 2026-11-30: "A: spot + visit pages") ONE VISIT'S CARD on the spot page: its day, the day's stars, the water's
 * clarity drops, the flow pill (the visit's flow band word and trend, only when its record holds a flow), the notes' first lines and
 * up to three photo thumbnails. A press opens the visit's own page. Draws `VisitCardVM` (@app/ui) and decides nothing.
 */
import { Image, View } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { SPOT_PAGE_WORDS } from "@app/core";
import type { VisitCardVM } from "@app/ui";
import { usePhotoUris } from "@app/ui";
import type { PhotoStore } from "@app/data/spots";
import { TYPE } from "../type";
import { round, type Palette } from "../theme";
import { Icon } from "../icons";
import { hitProps } from "../regs/hit";
import { Drops, Stars } from "./Rating";

/** the thumbnails drawn on a card; the rest are counted */
const THUMBS = 3;
const THUMB = 52;

export function VisitCard({ card, palette, photoStore, onOpen }: {
  card: VisitCardVM; palette: Palette; photoStore?: Pick<PhotoStore, "uri">; onOpen: () => void;
}) {
  const shown = card.photos.slice(0, THUMBS);
  const uris = usePhotoUris(photoStore, shown);
  const more = card.photos.length - shown.length;
  return (
    <Pressable {...hitProps({ w: 300, h: 88 })} onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${SPOT_PAGE_WORDS.card.open}: ${card.label}`}
               testID={`visit-card-${card.id}`}
               style={{ gap: 8, padding: 14, borderRadius: palette.r.box, borderWidth: 1, borderColor: palette.line2, backgroundColor: palette.card }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink, flex: 1 }}>{card.day}</Text>
        <Icon name="next" colour={palette.faint} size={18} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 14, rowGap: 6 }}>
        <Stars vm={card.stars} palette={palette} testID={`visit-card-stars-${card.id}`} />
        <Drops vm={card.clarity} palette={palette} testID={`visit-card-drops-${card.id}`} />
        {card.pill && (card.pill.word || card.pill.trend) && (
          <View testID={`visit-card-pill-${card.id}`}
                style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: round(12), backgroundColor: palette.tint }}>
            <Text style={{ ...TYPE.caption, color: palette.ink }}>{[card.pill.word, card.pill.trend].filter(Boolean).join(" · ")}</Text>
          </View>
        )}
      </View>
      {card.notes !== "" && (
        <Text numberOfLines={2} testID={`visit-card-notes-${card.id}`} style={{ ...TYPE.small, color: palette.ink }}>{card.notes}</Text>
      )}
      {shown.length > 0 && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {shown.map((r) => {
            const uri = uris.get(r);
            return (
              <View key={r} style={{ width: THUMB, height: THUMB, borderRadius: palette.r.box, overflow: "hidden", backgroundColor: palette.tint }}>
                {uri ? <Image source={{ uri }} style={{ width: THUMB, height: THUMB }} resizeMode="cover" accessibilityLabel="" /> : null}
              </View>
            );
          })}
          {more > 0 && <Text style={{ ...TYPE.caption, color: palette.sub }}>{`+${more}`}</Text>}
        </View>
      )}
    </Pressable>
  );
}
