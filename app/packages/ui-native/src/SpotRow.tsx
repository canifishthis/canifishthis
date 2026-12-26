/**
 * (T48) ONE SPOT'S ROW: the list's and a folder's page's alike. A tap opens the spot; "Show" sends the map to it; a long press
 * (T1334) asks where to move it (the spot page's ⋯ Move to folder is the same picker), and a screen reader gets the same as an action.
 */
import { Image, View } from "react-native";
import { Text } from "./Text";
import { Pressable } from "./Pressable";
import { SPOTS_LIST_WORDS, SPOTS_MENU, SPOT_FOLDER_WORDS } from "@app/core";
import type { PhotoStore } from "@app/data/spots";
import { usePhotoUris, type SpotsMenuRow } from "@app/ui";
import { Icon } from "./icons";
import { LABEL_PROPS, LABEL_SCALE, TYPE } from "./type";
import { useScaleUpTo } from "./textScale";
import type { Palette } from "./theme";
import { hitProps } from "./regs/hit";

export function SpotRow({ row, palette, onOpen, onShow, onMove, photoStore }: {
  row: SpotsMenuRow; palette: Palette; onOpen: () => void; onShow: () => void;
  /** (T1334) long press: the folder picker for this spot; absent: none */
  onMove?: () => void;
  photoStore?: Pick<PhotoStore, "uri">;
}) {
  // (T2033) with large text a name takes a second line, as a folder's does, so two names that start alike are told apart
  const large = useScaleUpTo(LABEL_SCALE) > 1;
  const first = row.photo === null ? [] : [row.photo];
  const thumb = usePhotoUris(photoStore, first).get(row.photo ?? "") ?? null;
  return (
    <View style={{ flexDirection: "row", alignItems: "stretch", borderTopWidth: 1, borderTopColor: palette.line }}>
      <Pressable {...hitProps({ w: 200, h: 46 })} onPress={onOpen} accessibilityRole="button" accessibilityLabel={row.title}
                 {...(onMove ? { onLongPress: onMove, accessibilityActions: [{ name: "move", label: SPOT_FOLDER_WORDS.moveLabel(row.title) }],
                                 onAccessibilityAction: (e: { nativeEvent: { actionName: string } }) => { if (e.nativeEvent.actionName === "move") onMove(); } } : {})}
                 style={({ pressed }) => ({
                   flex: 1, flexDirection: "row", gap: 13, paddingVertical: 13, paddingLeft: 20, paddingRight: 8,
                   alignItems: "flex-start", backgroundColor: pressed ? palette.wash : palette.card,
                 })}>
        <View style={{ width: 48, height: 48, borderRadius: palette.r.box, backgroundColor: palette.tint,
                       overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
          {thumb ? (
            <Image source={{ uri: thumb }} style={{ width: "100%", height: "100%" }}
                   resizeMode="cover" accessibilityLabel="" />
          ) : (
            <Text maxFontSizeMultiplier={LABEL_SCALE}
                  style={{ ...TYPE.micro, fontWeight: "700", letterSpacing: 0, width: "100%", textAlign: "center",
                           color: palette.faint }}>{SPOTS_LIST_WORDS.noPhoto}</Text>
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ ...TYPE.name, fontSize: 17, color: palette.ink }} numberOfLines={large ? 2 : 1}>{row.title}</Text>
          {/* The reading is what it WAS, not what it is. A spot is a record of a day. */}
          <Text testID={`spot-row-${row.id}`}
                style={{ ...TYPE.caption, lineHeight: 17, color: palette.sub, marginTop: 3 }}>
            {row.lines}
          </Text>
        </View>
      </Pressable>
      <Pressable {...hitProps({ w: 64, h: 46 })} onPress={onShow} accessibilityRole="button" accessibilityLabel={row.showLabel}
                 style={({ pressed }) => ({
                   width: 64, alignItems: "center", justifyContent: "center", gap: 3,
                   borderLeftWidth: 1, borderLeftColor: palette.line,
                   backgroundColor: pressed ? palette.wash : palette.card,
                 })}>
        <Icon name="map" colour={palette.accent} size={20} />
        <Text {...LABEL_PROPS} style={{ ...TYPE.micro, fontWeight: "600", color: palette.accent }}>
          {SPOTS_MENU.show}
        </Text>
      </Pressable>
    </View>
  );
}
