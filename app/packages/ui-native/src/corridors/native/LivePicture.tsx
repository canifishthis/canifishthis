/**
 * (T1411, owner 2026-12-06 "A: the chosen river, live") One detail's picture in the save window: the river being saved,
 * live from Mapbox's satellite (`@app/map/corridor-picture`), at the detail's sharpest zoom. When the satellite cannot be
 * had, the box says so plainly (W46), never a blank. A phone's only.
 */
import { CORRIDOR_SAVE_WORDS, corridorPictureZoom } from "@app/core/corridor-save";
import type { CorridorDetail } from "@app/core/corridors";
import { CorridorPicture } from "@app/map/corridor-picture";
import { useState } from "react";
import { View } from "react-native";
import { Text } from "../../Text";
import { LABEL_SCALE, TYPE } from "../../type";
import { SPACE, type Palette } from "../../theme";

export function LivePicture({ at, detail, palette }: { at: readonly [number, number]; detail: CorridorDetail; palette: Palette }) {
  const [failed, setFailed] = useState(false);
  return (
    <View testID={`corridor-picture-${detail}`}
          style={{ width: "100%", aspectRatio: 5 / 3, overflow: "hidden", backgroundColor: palette.line2 }}>
      {failed ? (
        <View testID={`corridor-picture-${detail}-failed`} style={{ flex: 1, justifyContent: "center", padding: SPACE.s2 }}>
          <Text maxFontSizeMultiplier={LABEL_SCALE} style={{ ...TYPE.small, color: palette.ink, textAlign: "center" }}>
            {CORRIDOR_SAVE_WORDS.pictureFailed}
          </Text>
        </View>
      ) : (
        <CorridorPicture at={at} zoom={corridorPictureZoom(detail)} onFailed={() => setFailed(true)} />
      )}
    </View>
  );
}
