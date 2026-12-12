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
import { Platform } from "react-native";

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
  /** (T1531) the picture is drawn: the caller stops waiting for it. At rest with every tile in (`onMapIdle`); on iOS also a
   *  full frame (`onDidFinishRenderingFrameFully`), which Android sends for every frame and so never counts there. The
   *  binding never sends `onDidFinishRenderingMapFully` (`View.tsx`) */
  onDrawn?: () => void;
  /** at rest with every tile in view in (`onMapIdle`): the picture is whole */
  onIdle?: () => void; testID?: string;
}) {
  const style = useMemo(() => pictureStyle(tileMax), [tileMax]);
  // (T1531) a TextureView on Android (`surfaceView={false}`): a GLSurfaceView is not clipped by the window's scroll, so a
  // scrolled picture was drawn over the map above it (phone run r3-2)
  // (T1531) one centre per spot: a new array on every render sets the camera again, and a map whose camera is set again
  // never comes to rest (`onMapIdle`)
  const center = useMemo(() => [at[0], at[1]], [at[0], at[1]]);   // eslint-disable-line react-hooks/exhaustive-deps
  const settings = useMemo(() => ({ centerCoordinate: center, zoomLevel: zoom }), [center, zoom]);
  // (T1531 review) a full frame counts as drawn on iOS only: Android sends it for EVERY frame, tiles in or not (`View.tsx`)
  const frame = useMemo(() => Platform.select({ ios: { onDidFinishRenderingFrameFully: () => onDrawn?.() }, default: {} }), [onDrawn]);
  return (
    <MapView style={{ flex: 1 }} styleJSON={style} testID={testID}
             scrollEnabled={false} zoomEnabled={false} rotateEnabled={false} pitchEnabled={false} compassEnabled={false}
             scaleBarEnabled={false} logoEnabled attributionEnabled surfaceView={false}
             onMapLoadingError={() => onFailed()} onMapIdle={() => { onDrawn?.(); onIdle?.(); }} {...frame}>
      <Camera defaultSettings={settings} centerCoordinate={center} zoomLevel={zoom} animationDuration={0} />
    </MapView>
  );
}
