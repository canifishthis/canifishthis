/**
 * (T1482; owner 2026-12-10: "A: row like a place") THE POINT A SEARCH TEXT READS AS, first in the results: a pin, the
 * coordinates, the town it is near. A tap on the row selects it (the map flies there and drops a mark: `searchStep`, `focusFor`).
 * "Add a spot here" is a phone's only (spots never ship on the web): a one-value difference, `Platform.select`, and the Shell
 * gives `onAddSpot` only where adding exists. The words are core's (`POINT_WORDS`, `pointResult`).
 */
import { POINT_WORDS, type LatLon, type PointResult } from "@app/core";
import { Platform, View } from "react-native";
import { Button } from "../Button";
import { Icon } from "../icons";
import { Pressable } from "../Pressable";
import { Text } from "../Text";
import { hitProps, MIN_HIT } from "../regs/hit";
import { GUTTER, SPACE, type Palette } from "../theme";
import { TYPE } from "../type";
import { stopProps } from "./listKeys";

/** spots are a phone's only (owner 2026-12-05: the web gets only web features) */
const SPOTS = Platform.select({ web: false, default: true });

export function PointRow({ point, palette, selected, onSelect, onAddSpot, stop, highlighted }: {
  point: PointResult; palette: Palette; selected: boolean; onSelect: () => void;
  onAddSpot?: (at: LatLon) => void;
  /** (T858) the row's stop for the web's keyboard, and whether the keyboard is on it */
  stop: string; highlighted: boolean;
}) {
  const add = SPOTS && onAddSpot;
  return (
    <View testID="search-point" style={{ borderTopWidth: 1, borderTopColor: palette.line, backgroundColor: selected ? palette.wash : palette.card,
                                         paddingHorizontal: GUTTER, paddingVertical: SPACE.s2, gap: SPACE.s2 }}>
      <Pressable {...hitProps({ w: 300, h: MIN_HIT })} onPress={onSelect} accessibilityRole="button" accessibilityLabel={point.label}
                 aria-pressed={selected} {...stopProps(stop)}
                 style={{ flexDirection: "row", alignItems: "flex-start", gap: SPACE.s3, minHeight: MIN_HIT,
                          ...(highlighted ? { outlineWidth: 2, outlineStyle: "solid" as const, outlineColor: palette.accent, outlineOffset: -2 } : null) }}>
        <Icon name="spots" colour={palette.accent} size={20} />
        <View style={{ flex: 1, gap: SPACE.s1 }}>
          <Text selectable style={{ ...TYPE.bodyStrong, color: palette.ink }}>{point.text}</Text>
          <Text style={{ ...TYPE.small, color: palette.sub }}>{point.sub}</Text>
        </View>
      </Pressable>
      {add && (
        <View style={{ alignSelf: "flex-start", paddingLeft: 20 + SPACE.s3 }}>
          <Button palette={palette} kind="small" grow={false} icon="plus" label={POINT_WORDS.addSpot} testID="point-add-spot"
                  onPress={() => onAddSpot(point.at)} />
        </View>
      )}
    </View>
  );
}
