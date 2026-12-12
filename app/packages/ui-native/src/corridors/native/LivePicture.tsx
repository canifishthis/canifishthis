/**
 * (T1411, owner 2026-12-06 "A: the chosen river, live", then "A: Side by side") One detail's picture in the save window: a
 * square of the river being saved, live from Mapbox's satellite (`@app/map/corridor-picture`), at the zoom both pictures
 * share (`CORRIDOR_PICTURE_ZOOM`), drawn only from the tiles the detail saves (`corridorPictureTiles`). When the satellite cannot be
 * had, the box says so plainly and the failure is reported (W46), never a blank. (T1531, owner 2026-12-11: "almost seems like it
 * never loads") A picture not drawn within `PICTURE_WAIT_MS` has failed too: the engine says nothing of a tile that never
 * comes. A phone's only.
 */
import { CORRIDOR_PICTURE_ZOOM, CORRIDOR_SAVE_WORDS, PICTURE_WAIT_MS, corridorPictureFailure, corridorPictureTiles } from "@app/core/corridor-save";
import type { CorridorDetail } from "@app/core/corridors";
import { CorridorPicture } from "@app/map/corridor-picture";
import { reportFailure } from "@app/core";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { connectivity } from "../../connectivity";
import { View } from "react-native";
import { Text } from "../../Text";
import { LABEL_SCALE, TYPE } from "../../type";
import { SPACE, type Palette } from "../../theme";
import { onTestbed } from "../../testbedFlag";

export function LivePicture({ at, detail, palette, zoom = CORRIDOR_PICTURE_ZOOM }: {
  at: readonly [number, number]; detail: CorridorDetail; palette: Palette;
  /** (T1531 proposal "fit") the pictures' zoom; today `CORRIDOR_PICTURE_ZOOM` */
  zoom?: number;
}) {
  const [failed, setFailed] = useState(false);
  // (T1531 review) no connection: the live picture cannot come, and on Android the engine says nothing of it, so the box says
  // so at once (the environment's, not the app's: never reported)
  const online = useSyncExternalStore((cb) => connectivity.subscribe(() => cb()), () => connectivity.online());
  const [drawn, setDrawn] = useState(false);
  /** every tile in view is in (map idle): a test bed's shot waits for it (`corridor-picture-<detail>-idle`) */
  const [idle, setIdle] = useState(false);
  const told = useRef(false);
  const fail = (why: "error" | "slow") => {
    if (!told.current) reportFailure(corridorPictureFailure(detail, at, why));
    told.current = true;
    setFailed(true);
  };
  useEffect(() => {
    if (drawn || failed || !online) return;
    const t = setTimeout(() => fail("slow"), PICTURE_WAIT_MS);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawn, failed, online]);
  return (
    <View testID={`corridor-picture-${detail}`}
          style={{ width: "100%", aspectRatio: 1, overflow: "hidden", backgroundColor: palette.line2 }}>
      {failed || !online ? (
        <View testID={`corridor-picture-${detail}-failed`} style={{ flex: 1, justifyContent: "center", padding: SPACE.s2 }}>
          <Text maxFontSizeMultiplier={LABEL_SCALE} style={{ ...TYPE.small, color: palette.ink, textAlign: "center" }}>
            {CORRIDOR_SAVE_WORDS.pictureFailed}
          </Text>
        </View>
      ) : (
        <CorridorPicture at={at} zoom={zoom} tileMax={corridorPictureTiles(detail)}
                         onFailed={() => fail("error")} onDrawn={() => setDrawn(true)}
                         onIdle={() => {
                           if (!idle && onTestbed()) console.log(`[corridor] ${JSON.stringify({ picture: detail, idle: at })}`);
                           setIdle(true);
                         }} />
      )}
      {idle && !failed && online ? <View testID={`corridor-picture-${detail}-idle`} collapsable={false} style={{ position: "absolute", width: 1, height: 1 }} /> : null}
    </View>
  );
}
