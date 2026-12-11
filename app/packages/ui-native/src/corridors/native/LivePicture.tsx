/**
 * (T1411, owner 2026-12-06 "A: the chosen river, live", then "A: Side by side") One detail's picture in the save window: a
 * square of the river being saved, live from Mapbox's satellite (`@app/map/corridor-picture`), at the zoom both pictures
 * share (`CORRIDOR_PICTURE_ZOOM`), drawn only from the tiles the detail saves (`corridorPictureTiles`). When the satellite cannot be
 * had, the box says so plainly (W46), never a blank. A phone's only.
 */
import { CORRIDOR_PICTURE_ZOOM, CORRIDOR_SAVE_WORDS, corridorPictureTiles } from "@app/core/corridor-save";
import type { CorridorDetail } from "@app/core/corridors";
import { CorridorPicture } from "@app/map/corridor-picture";
import { useState } from "react";
import { View } from "react-native";
import { Text } from "../../Text";
import { LABEL_SCALE, TYPE } from "../../type";
import { SPACE, type Palette } from "../../theme";

export function LivePicture({ at, detail, palette, zoom = CORRIDOR_PICTURE_ZOOM, tileMax, name = detail }: {
  at: readonly [number, number]; detail: CorridorDetail; palette: Palette;
  /** (T1505 proposal B, C) the camera zoom and the sharpest tile zoom, when not the detail's own; `name` the testID's */
  zoom?: number; tileMax?: number; name?: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <View testID={`corridor-picture-${name}`}
          style={{ width: "100%", aspectRatio: 1, overflow: "hidden", backgroundColor: palette.line2 }}>
      {failed ? (
        <View testID={`corridor-picture-${name}-failed`} style={{ flex: 1, justifyContent: "center", padding: SPACE.s2 }}>
          <Text maxFontSizeMultiplier={LABEL_SCALE} style={{ ...TYPE.small, color: palette.ink, textAlign: "center" }}>
            {CORRIDOR_SAVE_WORDS.pictureFailed}
          </Text>
        </View>
      ) : (
        <CorridorPicture at={at} zoom={zoom} tileMax={tileMax ?? corridorPictureTiles(detail)} onFailed={() => setFailed(true)} />
      )}
    </View>
  );
}
