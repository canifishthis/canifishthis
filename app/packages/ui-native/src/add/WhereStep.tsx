/** (T1315) Step 1, Where: three ways to say where (my location, pick on the map, enter coordinates), then another visit to a saved spot. */
import { View } from "react-native";
import { ADD_SPOT_WORDS as W } from "@app/core";
import type { PhotoStore } from "@app/data/spots";
import { usePhotoUris, type AddSpotApi, type SavedSpotRow } from "@app/ui";
import { Image } from "react-native";
import { Text } from "../Text";
import { Pressable } from "../Pressable";
import { Button } from "../Button";
import { ErrorState } from "../ErrorState";
import { Icon, type IconName } from "../icons";
import { OpenSettings } from "../OpenSettings";
import { TYPE } from "../type";
import { hitProps } from "../regs/hit";
import type { Palette } from "../theme";

function WayRow({ palette, icon, title, detail, onPress, busy, testID }: {
  palette: Palette; icon: IconName; title: string; detail: string; onPress: () => void; busy?: boolean; testID: string;
}) {
  return (
    <Pressable {...hitProps({ w: 300, h: 60 })} onPress={busy ? undefined : onPress} accessibilityRole="button"
               accessibilityLabel={title} aria-disabled={!!busy} testID={testID}
               style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, padding: 14, minHeight: 60,
                                          borderWidth: 1, borderColor: palette.line2, borderRadius: palette.r.box,
                                          backgroundColor: pressed ? palette.wash : palette.card })}>
      <Icon name={icon} colour={palette.accent} size={22} />
      <View style={{ flex: 1 }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{title}</Text>
        <Text style={{ ...TYPE.caption, color: palette.sub }}>{detail}</Text>
      </View>
      <Icon name="next" colour={palette.faint} size={18} />
    </Pressable>
  );
}

function SavedRow({ palette, row, photoStore, onVisit }: {
  palette: Palette; row: SavedSpotRow; photoStore?: Pick<PhotoStore, "uri">; onVisit: () => void;
}) {
  const thumb = usePhotoUris(photoStore, row.photo === null ? [] : [row.photo]).get(row.photo ?? "") ?? null;
  return (
    <View testID={`add-saved-${row.id}`} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8,
                                                   borderTopWidth: 1, borderTopColor: palette.line }}>
      <View style={{ width: 44, height: 44, borderRadius: palette.r.box, backgroundColor: palette.tint, overflow: "hidden" }}>
        {thumb ? <Image source={{ uri: thumb }} style={{ width: "100%", height: "100%" }} resizeMode="cover" accessibilityLabel="" /> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ ...TYPE.bodyStrong, color: palette.ink }}>{row.title}</Text>
        {row.line !== "" ? <Text style={{ ...TYPE.caption, color: palette.sub }}>{row.line}</Text> : null}
      </View>
      <Button palette={palette} kind="link" label={W.visit} a11yLabel={row.label} onPress={onVisit} testID={`add-visit-${row.id}`} />
    </View>
  );
}

export function WhereStep({ palette, add, photoStore }: { palette: Palette; add: AddSpotApi; photoStore?: Pick<PhotoStore, "uri"> }) {
  const offered = add.permission === "granted" || add.permission === "prompt";
  return (
    <View style={{ gap: 14 }}>
      <Text accessibilityRole="header" style={{ ...TYPE.name, color: palette.ink }}>{W.where}</Text>
      {offered && (
        <WayRow palette={palette} icon="locate" title={W.mine} testID="add-mine"
                detail={add.mineBusy ? W.mineBusy : W.mineDetail} busy={add.mineBusy} onPress={() => void add.atMine()} />
      )}
      {add.mineNote !== null && (
        <View>
          <ErrorState palette={palette} message={add.mineNote} />
          <OpenSettings palette={palette} line={add.mineNote} inset={0} />
        </View>
      )}
      <WayRow palette={palette} icon="map" title={W.pick} detail={W.pickDetail} testID="add-pick"
              onPress={() => add.setView({ kind: "pick", only: "both" })} />
      <WayRow palette={palette} icon="spots" title={W.coords} detail={W.coordsDetail} testID="add-coords"
              onPress={() => add.setView({ kind: "coords" })} />
      {add.rows.length > 0 && (
        <View style={{ gap: 4, paddingTop: 8 }}>
          <Text accessibilityRole="header" style={{ ...TYPE.section, fontSize: 10.5, letterSpacing: 1.5, color: palette.faint }}>
            {W.another.toUpperCase()}</Text>
          {add.rows.map((r) => (
            <SavedRow key={r.id} palette={palette} row={r} photoStore={photoStore} onVisit={() => add.visitTo(r.id)} />
          ))}
          <Pressable {...hitProps({ w: 160, h: 44 })} onPress={add.allSpots} accessibilityRole="button"
                     accessibilityLabel={W.allSpotsLabel} testID="add-all-spots"
                     style={{ minHeight: 44, justifyContent: "center", flexDirection: "row", alignItems: "center", gap: 2,
                              alignSelf: "flex-start" }}>
            <Text style={{ ...TYPE.bodyStrong, color: palette.accent }}>{W.allSpots}</Text>
            <Icon name="next" colour={palette.accent} size={16} />
          </Pressable>
        </View>
      )}
    </View>
  );
}
