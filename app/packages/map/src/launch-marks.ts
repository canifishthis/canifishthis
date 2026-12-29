/**
 * (T1119) THE BOAT LAUNCHES, MARINAS AND PIERS ON THE BROWSE MAP (`MapProps.launches`): the access marks' own icons (`access-icons.ts`) from
 * `LAUNCH_MARK_Z`, a mark that has no room left out, its name from `LAUNCH_NAME_Z`. Drawn only: no tap asks for this layer.
 * Platform-free: both maps read the data and the layer here.
 */
import { LAUNCH_MARK_Z, LAUNCH_NAME_Z, accessMarkImage, type AccessPoint } from "@app/core";
import { colour } from "./chrome";
import { accessData } from "./info-marks";

export const LAUNCH_SOURCE = "t1119-launches";
export const LAUNCH_LAYER = "t1119-launches";

export const launchData = (points: readonly AccessPoint[] | null | undefined) => accessData(points);

/** The marks' layer in this theme. `images` is the ending a phone's per-theme image names carry (`nativeImageName`). */
export const launchLayers = (theme: string, images = "") => [
  { id: LAUNCH_LAYER, type: "symbol" as const, source: LAUNCH_SOURCE, minzoom: LAUNCH_MARK_Z,
    layout: { "icon-image": accessMarkImage(images), "icon-size": ["interpolate", ["linear"], ["zoom"], 11, 0.62, 14, 0.85], "icon-padding": 1,
              "text-field": ["step", ["zoom"], "", LAUNCH_NAME_Z, ["coalesce", ["get", "name"], ""]], "text-font": ["Noto Sans Regular"],
              "text-size": ["interpolate", ["linear"], ["zoom"], 11, 11.5, 15, 13.5], "text-anchor": "left", "text-justify": "left",
              "text-max-width": 9, "text-offset": [1.35, 0], "text-optional": true },
    paint: { "text-color": colour(theme, "color.ui.ink"), "text-halo-color": colour(theme, "color.outside"), "text-halo-width": 1.6 } },
];
