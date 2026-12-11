/**
 * (0.12.1 proposals, lane P4: AGENTS 34d; T1482) THE POINT A SEARCH TEXT READS AS, first in the results, in the look the
 * owner is shown (A-C; `today`: no point row, search reads no coordinates). "Add a spot here" is a phone's only (spots never
 * ship on the web): a one-value difference, `Platform.select`. The words are core's (`POINT_WORDS`, `pointResult`). Moving
 * the map to the point and opening the add flow are the build's, not drawn here. Removed with the looks not picked.
 *
 *   A  a row like a place's: a pin, the coordinates, the town it is near; on a phone "Add a spot here" in the row.
 *   B  a card: "This looks like a point on the map.", the coordinates and the town, then "Show on map" and (phone) "Add a
 *      spot here" side by side.
 *   C  a row like a water's, its map jump at the right; on a phone "Add a spot here" as its own row under it.
 */
import { POINT_WORDS, type PointResult, type ProposalLook } from "@app/core";
import { Platform, View } from "react-native";
import { Button } from "../Button";
import { Icon } from "../icons";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { hitProps, MIN_HIT } from "../regs/hit";
import { GUTTER, SPACE, type Palette } from "../theme";
import { TYPE } from "../type";

/** spots are a phone's only (owner 2026-12-05: the web gets only web features) */
const SPOTS = Platform.select({ web: false, default: true });
/** (proposal) the presses are the build's: drawn live (not greyed) so the picture shows the real button */
const later = () => {};

export function PointRow({ look, point, palette }: { look: ProposalLook; point: PointResult; palette: Palette }) {
  if (look === "today") return null;
  const words = (strong: boolean) => (
    <View style={{ flex: 1, gap: SPACE.s1 }}>
      <Text selectable style={{ ...(strong ? TYPE.lead : TYPE.bodyStrong), color: palette.ink }}>{point.text}</Text>
      <Text style={{ ...TYPE.small, color: palette.sub }}>{point.sub}</Text>
    </View>
  );
  const add = (grow: boolean) => SPOTS && (
    <Button palette={palette} kind={grow ? "solid" : "small"} grow={grow} icon="plus" label={POINT_WORDS.addSpot} testID="point-add-spot" onPress={later} />
  );
  if (look === "B")
    return (
      <View testID="search-point" style={{ marginHorizontal: SPACE.s3, marginBottom: SPACE.s2, padding: SPACE.s3, gap: SPACE.s2,
                                           borderLeftWidth: 3, borderLeftColor: palette.accent, backgroundColor: palette.tint }}>
        <Text style={{ ...TYPE.small, color: palette.ink }}>{POINT_WORDS.readAs}</Text>
        {words(true)}
        <View style={{ flexDirection: "row", gap: SPACE.s2 }}>
          <View style={{ flex: 1 }}>
            <Button palette={palette} kind="ghost" icon="map" label={POINT_WORDS.show} testID="point-show" onPress={later} />
          </View>
          {SPOTS && <View style={{ flex: 1 }}>{add(true)}</View>}
        </View>
      </View>
    );
  if (look === "C")
    return (
      <View testID="search-point">
        <Pressable accessibilityRole="button" accessibilityLabel={point.label} {...hitProps({ w: 300, h: MIN_HIT })}
                   style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s3, minHeight: 56, paddingHorizontal: GUTTER,
                            paddingVertical: SPACE.s2 }}>
          {words(false)}
          <Icon name="external" colour={palette.accent} size={20} />
        </Pressable>
        {SPOTS && (
          <Pressable accessibilityRole="button" accessibilityLabel={POINT_WORDS.addSpot} testID="point-add-spot"
                     {...hitProps({ w: 300, h: MIN_HIT })}
                     style={{ flexDirection: "row", alignItems: "center", gap: SPACE.s2, minHeight: MIN_HIT, paddingHorizontal: GUTTER,
                              borderTopWidth: 1, borderTopColor: palette.line }}>
            <Icon name="plus" colour={palette.accent} size={20} />
            <Text style={{ ...TYPE.body, color: palette.accent }}>{POINT_WORDS.addSpot}</Text>
          </Pressable>
        )}
      </View>
    );
  return (
    <View testID="search-point" accessible={!SPOTS} accessibilityLabel={point.label}
          style={{ flexDirection: "row", alignItems: "flex-start", gap: SPACE.s3, paddingHorizontal: GUTTER, paddingVertical: SPACE.s2,
                   minHeight: 56 }}>
      <View style={{ paddingTop: 0 }}><Icon name="spots" colour={palette.accent} size={20} /></View>
      <View style={{ flex: 1, gap: SPACE.s2 }}>
        {words(false)}
        {SPOTS && <View style={{ alignSelf: "flex-start" }}>{add(false)}</View>}
      </View>
    </View>
  );
}
