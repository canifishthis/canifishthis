/**
 * (T1411, owner 2026-12-06 "A: the chosen river, live", then "A: Side by side") One detail's picture in the save window: a
 * square of the river being saved, live from Mapbox's satellite (`@app/map/corridor-picture`), at the zoom both pictures
 * share (`CORRIDOR_PICTURE_ZOOM`), drawn only from the tiles the detail saves (`corridorPictureTiles`). When the satellite cannot be
 * had, the box says so plainly and the failure is reported (W46), never a blank. (T1531, owner 2026-12-11: "almost seems like it
 * never loads") A picture not drawn within `PICTURE_WAIT_MS` has failed too: the engine says nothing of a tile that never
 * comes. A phone's only.
 */
import { CORRIDOR_PICTURE_ZOOM, CORRIDOR_SAVE_WORDS, corridorPictureTiles } from "@app/core/corridor-save";
import type { CorridorDetail } from "@app/core/corridors";
import { CorridorPicture } from "@app/map/corridor-picture";
import { reportFailure } from "@app/core";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Text } from "../../Text";
import { LABEL_SCALE, TYPE } from "../../type";
import { SPACE, type Palette } from "../../theme";

/** How long a picture may take to draw before it is said to have failed, ms: a few seconds on a slow phone line. */
export const PICTURE_WAIT_MS = 15_000;

export function LivePicture({ at, detail, palette }: { at: readonly [number, number]; detail: CorridorDetail; palette: Palette }) {
  const [failed, setFailed] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const told = useRef(false);
  const fail = (why: string) => {
    if (!told.current) reportFailure(new Error(`corridor picture (${detail}) at ${at.join(",")}: ${why} (corridors/native/LivePicture.tsx)`));
    told.current = true;
    setFailed(true);
  };
  useEffect(() => {
    if (drawn || failed) return;
    const t = setTimeout(() => fail(`not drawn in ${PICTURE_WAIT_MS / 1000} s`), PICTURE_WAIT_MS);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawn, failed]);
  return (
    <View testID={`corridor-picture-${detail}`}
          style={{ width: "100%", aspectRatio: 1, overflow: "hidden", backgroundColor: palette.line2 }}>
      {failed ? (
        <View testID={`corridor-picture-${detail}-failed`} style={{ flex: 1, justifyContent: "center", padding: SPACE.s2 }}>
          <Text maxFontSizeMultiplier={LABEL_SCALE} style={{ ...TYPE.small, color: palette.ink, textAlign: "center" }}>
            {CORRIDOR_SAVE_WORDS.pictureFailed}
          </Text>
        </View>
      ) : (
        <CorridorPicture at={at} zoom={CORRIDOR_PICTURE_ZOOM} tileMax={corridorPictureTiles(detail)}
                         onFailed={() => fail("the engine could not load it")} onDrawn={() => setDrawn(true)} />
      )}
    </View>
  );
}
