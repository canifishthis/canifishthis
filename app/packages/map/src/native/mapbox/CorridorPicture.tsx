/**
 * (T1411, owner 2026-12-06 "A: the chosen river, live") A PICTURE OF THE RIVER BEING SAVED, in the save window: a small
 * Mapbox map of the satellite, looking at one point at one zoom, that cannot be moved. The window puts two side by side,
 * each at its detail's sharpest zoom (`corridorPictureZoom`), so the reader sees what the choice gives.
 *
 * Live, never kept: it draws the same tileset the download keeps (`MAPBOX.url`), so it needs the connection. It says so
 * when the tiles cannot be had (`onFailed`, for every kind of error, a bad token or style included; the caller words it, W46: never a silent blank). The SDK's own wordmark and
 * (i) stay on it (Mapbox's attribution terms). A phone's only (`@app/map/corridor-picture`, from `native` files alone).
 */
import { MapView, Camera } from "@rnmapbox/maps";
import { MAPBOX } from "@app/core";
import { useMemo } from "react";

/** The satellite alone: the phone's own source (`runtime-style.ts` `imagerySource`: its url, 256 px tiles), one layer. */
const STYLE = JSON.stringify({
  version: 8,
  sources: { imagery: { type: "raster", url: MAPBOX.url, tileSize: 256 } },
  layers: [{ id: "imagery", type: "raster", source: "imagery" }],
});

export function CorridorPicture({ at, zoom, onFailed, testID }: {
  at: readonly [number, number]; zoom: number; onFailed: () => void; testID?: string;
}) {
  const settings = useMemo(() => ({ centerCoordinate: [at[0], at[1]], zoomLevel: zoom }), [at, zoom]);
  return (
    <MapView style={{ flex: 1 }} styleJSON={STYLE} testID={testID}
             scrollEnabled={false} zoomEnabled={false} rotateEnabled={false} pitchEnabled={false} compassEnabled={false}
             scaleBarEnabled={false} logoEnabled attributionEnabled
             onMapLoadingError={() => onFailed()}>
      <Camera defaultSettings={settings} centerCoordinate={[at[0], at[1]]} zoomLevel={zoom} animationDuration={0} />
    </MapView>
  );
}
