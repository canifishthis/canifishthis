/**
 * (T1411, owner 2026-12-06 "A: the chosen river, live") A PICTURE OF THE RIVER BEING SAVED, in the save window: a small
 * Mapbox map of the satellite, looking at one point at one zoom, that cannot be moved. The window puts two side by side
 * (the owner's pick A, 2026-12-06 "Side by side"): the same spot at the same zoom (`CORRIDOR_PICTURE_ZOOM`), each drawn
 * only from the tiles its detail saves (`tileMax`, `corridorPictureTiles`): past them the engine stretches the last
 * tiles, as the saved satellite looks offline, so the reader sees what the choice gives.
 *
 * Live, never kept: it draws the same tileset the download keeps (`MAPBOX.url`), so it needs the connection. It says so
 * when the tiles cannot be had (`onFailed`, for every kind of error, a bad token or style included; the caller words it, W46: never a silent blank). The SDK's own wordmark and
 * (i) stay on it (Mapbox's attribution terms). A phone's only (`@app/map/corridor-picture`, from `native` files alone).
 */
import { MapView, Camera } from "@rnmapbox/maps";
import { MAPBOX } from "@app/core";
import { useMemo } from "react";

/** The satellite alone, cut off at tile zoom `tileMax`: the phone's own tileset (`MAPBOX.url`) by its tiles' address, 256 px
 *  tiles, one layer. (A source by its TileJSON `url` takes the TileJSON's own maxzoom, so the cut needs the tiles' address.) */
const SATELLITE = MAPBOX.url ?? (() => { throw new Error("corridor picture: the Mapbox satellite has no url (core MAPBOX)"); })();
export const pictureStyle = (tileMax: number) => JSON.stringify({
  version: 8,
  sources: { imagery: { type: "raster", tiles: [`${SATELLITE.replace("mapbox://", "mapbox://tiles/")}/{z}/{x}/{y}.webp`],
                        tileSize: 256, maxzoom: tileMax } },
  layers: [{ id: "imagery", type: "raster", source: "imagery" }],
});

export function CorridorPicture({ at, zoom, tileMax, onFailed, onDrawn, onIdle, testID }: {
  at: readonly [number, number]; zoom: number; tileMax: number; onFailed: () => void;
  /** (T1531) the picture is drawn: the caller stops waiting for it. At rest with every tile in (`onMapIdle`), or a full
   *  frame drawn (`onDidFinishRenderingFrameFully`: run 7 on the phone, a close-up was on screen but not idle in 15 s). The
   *  binding never sends `onDidFinishRenderingMapFully` (`View.tsx`). Android sends the frame event for every frame, so
   *  there a slow picture is not caught by the wait, only an engine error (`onMapLoadingError`) */
  onDrawn?: () => void;
  /** at rest with every tile in view in (`onMapIdle`): the picture is whole */
  onIdle?: () => void; testID?: string;
}) {
  const style = useMemo(() => pictureStyle(tileMax), [tileMax]);
  const settings = useMemo(() => ({ centerCoordinate: [at[0], at[1]], zoomLevel: zoom }), [at, zoom]);
  return (
    <MapView style={{ flex: 1 }} styleJSON={style} testID={testID}
             scrollEnabled={false} zoomEnabled={false} rotateEnabled={false} pitchEnabled={false} compassEnabled={false}
             scaleBarEnabled={false} logoEnabled attributionEnabled
             onMapLoadingError={() => onFailed()} onMapIdle={() => { onDrawn?.(); onIdle?.(); }}
             onDidFinishRenderingFrameFully={() => onDrawn?.()}>
      <Camera defaultSettings={settings} centerCoordinate={[at[0], at[1]]} zoomLevel={zoom} animationDuration={0} />
    </MapView>
  );
}
