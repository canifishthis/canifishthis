/**
 * THE APP'S ONE ICON SET (ticket N1; owner 2026-10-22, decisions.md, "Map, colour and chrome"): every chrome glyph
 * — the bottom bar, the map rail, search, back, close, the calendar, the Map view's parts list (once the regs header's Parts), a fold's open / closed mark — is drawn HERE and
 * nowhere else (`tools/one-icon-set.test.ts` refuses a hand-drawn one beside it).
 *
 * The drawings are Lucide's, copied verbatim from lucide-static@0.460.0 (`ICON_SET` in `@app/core`, ISC licence; the
 * notice is on the menu's Data sources page and in `app/LICENSES/lucide.txt`). Copied, not installed: a few dozen icons are
 * not worth a runtime dependency (deps.md, "minimal prod packages"). Drawn as Lucide draws them — a 24 px grid, round
 * caps and joins, no fill — at the owner's 1.75 stroke rather than Lucide's 2, which sits with the bar's 9.5 px labels.
 *
 * The app's name for each icon is what it MEANS here; `LUCIDE_NAME` says which Lucide icon draws it, so a re-copy from a
 * newer release knows what to fetch. Conditions is `waves` (the audit: `activity` reads as a heartbeat at 20 px), More
 * is `ellipsis` (a hamburger promises a drawer, and More is a tab), Spots is `map-pin`.
 *
 * react-native-svg draws them on the web and on a phone alike; the colour is always a palette token, passed in.
 */
import { useId } from "react";
import { View, type TextStyle } from "react-native";
import { Text } from "./Text";
import Svg, { Circle, ClipPath, Defs, Ellipse, Path, Polygon, Polyline, Rect } from "react-native-svg";
import { LAKE_RINGS, OBSTACLE_ICON_GRID, OBSTACLE_ICON_HALO, OBSTACLE_ICON_SHAPES, obstacleIconKind, type IconShape, type ObstacleIconKind } from "@app/core";

export type IconName =
  | "bug" | "car" | "tent" | "thermometer" | "ruler" | "sailboat" | "anchor" | "eye" | "depth" | "info" | "satellite"
  | "map" | "conditions" | "spots" | "more" | "layers" | "locate"
  | "search" | "back" | "next" | "close" | "calendar" | "parts" | "expand" | "collapse" | "sync" | "bell" | "check"
  | "runs" | "play" | "pause" | "share"
  // (T284) the sky, for a day of weather
  | "sun" | "moon" | "cloud" | "cloudSun" | "cloudMoon" | "cloudRain" | "cloudDrizzle" | "cloudSnow" | "cloudFog" | "cloudStorm"
  // (T878) the day's sunrise and sunset under the date (the rise / set look)
  | "sunrise" | "sunset"
  // (T982) the photo buttons: the library and the camera
  | "image" | "camera"
  // (T1284) the Change cell's one symbol: Lucide's trending-up-down
  | "change"
  // (T1317) the water's clarity, one drop per step of the rating (lit: `fill`ed)
  | "droplet"
  // (T1334) the Spots list's folder rows and its New folder
  | "folder" | "plus"
  // (T1349) the water map's whole-water button, a zoom-button look: Lucide's maximize-2
  | "whole"
  // (T1299, T1401 "A: arrows") the forecast row's flow move from the day before: an arrow up (more water), an arrow down (less),
  // a flat line (same); "a lot" is two arrows (`MoveMark`, never a chevron: a chevron means a screen, UI-SPEC 6.2)
  | "moveUp" | "moveSame" | "moveDown"
  // (T1401) the external / jump-to-the-map mark: Lucide's arrow-up-right (UI-SPEC 6.2)
  | "external"
  // (T1411) saving satellite for offline: Lucide's download
  | "download"
  // (T1401) a direction (the water map's Upstream / Downstream steps): Lucide's arrow-up / arrow-down, never a chevron
  | "arrowUp" | "arrowDown"
  // (T1910) the scanned depth charts of a lake: Lucide's scroll-text
  | "chart";

/** Which Lucide icon (lucide-static@0.460.0, `icons/<name>.svg`) each app icon is a copy of. */
export const LUCIDE_NAME: Readonly<Record<IconName, string>> = {
  map: "map",
  conditions: "waves",
  spots: "map-pin",
  more: "ellipsis",
  layers: "layers",
  locate: "locate-fixed",
  search: "search",
  back: "chevron-left",
  next: "chevron-right",
  close: "x",
  calendar: "calendar",
  parts: "list",
  expand: "chevron-down",
  collapse: "chevron-up",
  sync: "refresh-cw",
  bell: "bell",
  check: "check",
  runs: "fish",
  play: "play",
  share: "share-2",
  pause: "pause",
  sun: "sun", moon: "moon", cloud: "cloud", cloudSun: "cloud-sun", cloudMoon: "cloud-moon", cloudRain: "cloud-rain", cloudDrizzle: "cloud-drizzle",
  cloudSnow: "cloud-snow", cloudFog: "cloud-fog", cloudStorm: "cloud-lightning",
  sunrise: "sunrise", sunset: "sunset",
  image: "image", camera: "camera",
  change: "trending-up-down",
  droplet: "droplet",
  folder: "folder",
  plus: "plus",
  whole: "maximize-2",
  moveUp: "arrow-up", moveSame: "minus", moveDown: "arrow-down",
  external: "arrow-up-right",
  download: "download",
  arrowUp: "arrow-up", arrowDown: "arrow-down", bug: "bug", car: "car", tent: "tent", thermometer: "thermometer", ruler: "move-horizontal", sailboat: "sailboat", anchor: "anchor", eye: "eye", depth: "arrow-down-to-line", info: "info", satellite: "satellite",
  chart: "scroll-text",
};

/** (T1401, owner 2026-12-04) THE DRAWN LINE: 2 px at every icon size. The SVG's own stroke is in 24-grid units, so it is scaled. */
export const DRAWN_STROKE = 2;
/* The only icon sizes (UI-SPEC 6.1; gate U1): 16 inline and in badges, 20 in rails and rows, 24 in the tab bar and large rows. */
/** The stroke in 24-grid units that draws `DRAWN_STROKE` px at `size` px. */
export const gridStroke = (size: number) => (DRAWN_STROKE * 24) / size;
/** (T2196) THE LINES OF THE RIVER CHARTS, by what they draw: rulers, the range's edge, the past year's line, the forecast, and what was measured. */
export const CHART_STROKE = {
  grid: { strokeWidth: 1 }, edge: { strokeWidth: 1.4 }, year: { strokeWidth: 1.8 }, mark: { strokeWidth: DRAWN_STROKE },
  forecast: { strokeWidth: 2.2 }, measured: { strokeWidth: 2.6 },
} as const;

type Shape =
  | { readonly path: string }
  | { readonly circle: readonly [cx: number, cy: number, r: number] }
  | { readonly rect: readonly [x: number, y: number, w: number, h: number, rx: number] }
  | { readonly polygon: string };

/** THE TABLE: the only path data for a chrome glyph in the app. Each entry is its Lucide file's elements, in order. */
export const ICONS: Readonly<Record<IconName, readonly Shape[]>> = {
  map: [
    { path: "M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z" },
    { path: "M15 5.764v15" },
    { path: "M9 3.236v15" },
  ],
  conditions: [
    { path: "M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" },
    { path: "M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" },
    { path: "M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" },
  ],
  spots: [
    { path: "M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" },
    { circle: [12, 10, 3] },
  ],
  more: [
    { circle: [12, 12, 1] },
    { circle: [19, 12, 1] },
    { circle: [5, 12, 1] },
  ],
  chart: [{ path: "M15 12h-5" }, { path: "M15 8h-5" }, { path: "M19 17V5a2 2 0 0 0-2-2H4" },
          { path: "M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3" }],
  layers: [
    { path: "m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" },
    { path: "m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65" },
    { path: "m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" },
  ],
  locate: [
    { path: "M2 12h3" }, { path: "M19 12h3" }, { path: "M12 2v3" }, { path: "M12 19v3" },
    { circle: [12, 12, 7] },
    { circle: [12, 12, 3] },
  ],
  search: [
    { circle: [11, 11, 8] },
    { path: "m21 21-4.3-4.3" },
  ],
  back: [{ path: "m15 18-6-6 6-6" }],
  next: [{ path: "m9 18 6-6-6-6" }],
  close: [
    { path: "M18 6 6 18" },
    { path: "m6 6 12 12" },
  ],
  sync: [
    { path: "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" },
    { path: "M21 3v5h-5" },
    { path: "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" },
    { path: "M8 16H3v5" },
  ],
  calendar: [
    { path: "M8 2v4" },
    { path: "M16 2v4" },
    { rect: [3, 4, 18, 18, 2] },
    { path: "M3 10h18" },
  ],
  parts: [
    { path: "M3 12h.01" },
    { path: "M3 18h.01" },
    { path: "M3 6h.01" },
    { path: "M8 12h13" },
    { path: "M8 18h13" },
    { path: "M8 6h13" },
  ],
  expand: [{ path: "m6 9 6 6 6-6" }],
  collapse: [{ path: "m18 15-6-6-6 6" }],
  // (T230) the in-season changes' notice
  bell: [
    { path: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" },
    { path: "M10.3 21a1.94 1.94 0 0 0 3.4 0" },
  ],
  // (T231) the sync icon's brief "done" after a check the reader asked for
  check: [{ path: "M20 6 9 17l-5-5" }],
  // (T261) the Runs tab: a fish's outline, apart from the Salmon mode's fish
  // (T2197, jasij 2027-01-02 "1: fish") the Facts tab
  runs: [{ path: "M6.5 12c.94-3.46 4.94-6 8.5-6 3.56 0 6.06 2.54 7 6-.94 3.47-3.44 6-7 6s-7.56-2.53-8.5-6Z" }, { path: "M18 12v.5" }, { path: "M16 17.93a9.77 9.77 0 0 1 0-11.86" }, { path: "M7 10.67C7 8 5.58 5.97 2.73 5.5c-1 1.5-1 5 .23 6.5-1.24 1.5-1.24 5-.23 6.5C5.58 18.03 7 16 7 13.33" }],
  // (T261) the Runs date slider's play / pause
  play: [{ polygon: "6 3 20 12 6 21 6 3" }],
  share: [
    { circle: [18, 5, 3] },
    { circle: [6, 12, 3] },
    { circle: [18, 19, 3] },
    { path: "M8.59 13.51 15.42 17.49" },
    { path: "M15.41 6.51 8.59 10.49" },
  ],
  // (Facts) Lucide: car, tent, thermometer, move-horizontal, sailboat, anchor, eye, arrow-down-to-line, info
  bug: [{ path: "m8 2 1.88 1.88" }, { path: "M14.12 3.88 16 2" }, { path: "M9 7.13v-1a3.003 3.003 0 1 1 6 0v1" }, { path: "M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6" }, { path: "M12 20v-9" }, { path: "M6.53 9C4.6 8.8 3 7.1 3 5" }, { path: "M6 13H2" }, { path: "M3 21c0-2.1 1.7-3.9 3.8-4" }, { path: "M20.97 5c0 2.1-1.6 3.8-3.5 4" }, { path: "M22 13h-4" }, { path: "M17.2 17c2.1.1 3.8 1.9 3.8 4" }],
  car: [{ path: "M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" }, { circle: [7, 17, 2] }, { path: "M9 17h6" }, { circle: [17, 17, 2] }],
  tent: [{ path: "M3.5 21 14 3" }, { path: "M20.5 21 10 3" }, { path: "M15.5 21 12 15l-3.5 6" }, { path: "M2 21h20" }],
  thermometer: [{ path: "M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z" }],
  ruler: [{ path: "m18 8 4 4-4 4" }, { path: "M2 12h20" }, { path: "m6 8-4 4 4 4" }],
  sailboat: [{ path: "M22 18H2a4 4 0 0 0 4 4h12a4 4 0 0 0 4-4Z" }, { path: "M21 14 10 2 3 14h18Z" }, { path: "M10 2v16" }],
  anchor: [{ path: "M12 22V8" }, { path: "M5 12H2a10 10 0 0 0 20 0h-3" }, { circle: [12, 5, 3] }],
  eye: [{ path: "M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" }, { circle: [12, 12, 3] }],
  depth: [{ path: "M12 17V3" }, { path: "m6 11 6 6 6-6" }, { path: "M19 21H5" }],
  info: [{ circle: [12, 12, 10] }, { path: "M12 16v-4" }, { path: "M12 8h.01" }],
  satellite: [{ rect: [3, 3, 18, 18, 0] }, { path: "m3 16 5-5 4 4 3-3 6 6" }, { circle: [16, 8, 1.5] }],
  pause: [
    { rect: [14, 4, 4, 16, 1] },
    { rect: [6, 4, 4, 16, 1] },
  ],
  // (T284) the sky: Lucide's sun, cloud-sun, cloud, cloud-rain, cloud-drizzle, cloud-snow, cloud-fog, cloud-lightning
  sun: [
    { circle: [12, 12, 4] },
    { path: "M12 2v2" }, { path: "M12 20v2" }, { path: "m4.93 4.93 1.41 1.41" }, { path: "m17.66 17.66 1.41 1.41" },
    { path: "M2 12h2" }, { path: "M20 12h2" }, { path: "m6.34 17.66-1.41 1.41" }, { path: "m19.07 4.93-1.41 1.41" },
  ],
  // (T2037) a visit's clear sky after sunset
  moon: [{ path: "M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" }],
  cloudMoon: [
    { path: "M13 16a3 3 0 0 1 0 6H7a5 5 0 1 1 4.9-6z" },
    { path: "M18.376 14.512a6 6 0 0 0 3.461-4.127c.148-.625-.659-.97-1.248-.714a4 4 0 0 1-5.259-5.26c.255-.589-.09-1.395-.716-1.248a6 6 0 0 0-4.594 5.36" },
  ],
  cloud: [{ path: "M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" }],
  cloudSun: [
    { path: "M12 2v2" }, { path: "m4.93 4.93 1.41 1.41" }, { path: "M20 12h2" }, { path: "m19.07 4.93-1.41 1.41" },
    { path: "M15.947 12.65a4 4 0 0 0-5.925-4.128" }, { path: "M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z" },
  ],
  cloudRain: [{ path: "M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" }, { path: "M16 14v6" }, { path: "M8 14v6" }, { path: "M12 16v6" }],
  cloudDrizzle: [{ path: "M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" }, { path: "M8 19v1" }, { path: "M8 14v1" }, { path: "M16 19v1" }, { path: "M16 14v1" },
                 { path: "M12 21v1" }, { path: "M12 16v1" }],
  cloudSnow: [{ path: "M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" }, { path: "M8 15h.01" }, { path: "M8 19h.01" }, { path: "M12 17h.01" }, { path: "M12 21h.01" },
              { path: "M16 15h.01" }, { path: "M16 19h.01" }],
  cloudFog: [{ path: "M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" }, { path: "M16 17H7" }, { path: "M17 21H9" }],
  cloudStorm: [{ path: "M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973" }, { path: "m13 12-3 5h4l-3 5" }],
  // (T878) Lucide's sunrise and sunset: the half sun on the horizon, the arrow up / down
  sunrise: [
    { path: "M12 2v8" }, { path: "m4.93 10.93 1.41 1.41" }, { path: "M2 18h2" }, { path: "M20 18h2" },
    { path: "m19.07 10.93-1.41 1.41" }, { path: "M22 22H2" }, { path: "m8 6 4-4 4 4" }, { path: "M16 18a4 4 0 0 0-8 0" },
  ],
  sunset: [
    { path: "M12 10V2" }, { path: "m4.93 10.93 1.41 1.41" }, { path: "M2 18h2" }, { path: "M20 18h2" },
    { path: "m19.07 10.93-1.41 1.41" }, { path: "M22 22H2" }, { path: "m16 6-4 4-4-4" }, { path: "M16 18a4 4 0 0 0-8 0" },
  ],
  image: [
    { rect: [3, 3, 18, 18, 2] }, { circle: [9, 9, 2] }, { path: "m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" },
  ],
  camera: [
    { path: "M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" },
    { circle: [12, 13, 3] },
  ],
  // (T1284) Lucide's trending-up-down: the Change cell's symbol (a line that rises and falls)
  change: [{ path: "M14.828 14.828 21 21" }, { path: "M21 16v5h-5" }, { path: "m21 3-9 9-4-4-6 6" }, { path: "M21 8V3h-5" }],
  // (T1317) Lucide's droplet: the clarity rating's drop
  droplet: [{ path: "M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z" }],
  // (T1334) Lucide's folder and plus
  folder: [{ path: "M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" }],
  plus: [{ path: "M5 12h14" }, { path: "M12 5v14" }],
  whole: [{ path: "M15 3h6v6" }, { path: "m21 3-7 7" }, { path: "m3 21 7-7" }, { path: "M9 21H3v-6" }],
  // (T1411) Lucide's download: "Save satellite for offline" and its Download
  download: [{ path: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" }, { path: "m7 10 5 5 5-5" }, { path: "M12 15V3" }],
  // (T1299, T1401) Lucide's arrow-up, minus, arrow-down: the forecast row's flow move
  moveUp: [{ path: "m5 12 7-7 7 7" }, { path: "M12 19V5" }],
  moveSame: [{ path: "M5 12h14" }],
  moveDown: [{ path: "M12 5v14" }, { path: "m19 12-7 7-7-7" }],
  // (T1401) Lucide's arrow-up-right
  external: [{ path: "M7 7h10v10" }, { path: "M7 17 17 7" }],
  // (T1401) Lucide's arrow-up and arrow-down
  arrowUp: [{ path: "m5 12 7-7 7 7" }, { path: "M12 19V5" }],
  arrowDown: [{ path: "M12 5v14" }, { path: "m19 12-7 7-7-7" }],
};

/** One icon from the table, `size` px square, stroked in `colour` (a palette token). Decorative: its button speaks. */
export function Icon({ name, colour, size = 24, fill }: { name: IconName; colour: string; size?: number;
  /** (T1317) a lit drop: the shapes are filled in this colour (default: unfilled, as every icon is) */
  fill?: string }) {
  const line = { stroke: colour, strokeWidth: gridStroke(size), strokeLinecap: "round", strokeLinejoin: "round", fill: fill ?? "none" } as const;
  return (
    <View testID={`icon-${name}`} aria-hidden importantForAccessibility="no-hide-descendants"
          style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        {ICONS[name].map((s, i) =>
          "path" in s ? <Path key={i} d={s.path} {...line} />
          : "circle" in s ? <Circle key={i} cx={s.circle[0]} cy={s.circle[1]} r={s.circle[2]} {...line} />
          : "polygon" in s ? <Polygon key={i} points={s.polygon} {...line} />
          : <Rect key={i} x={s.rect[0]} y={s.rect[1]} width={s.rect[2]} height={s.rect[3]} rx={s.rect[4]} {...line} />)}
      </Svg>
    </View>
  );
}

/**
 * An icon before its words, on one line — the way back ("‹ Map"), "‹ All results": the chevron is the set's, not a
 * typed "‹". `text` is drawn in `style`; the icon takes the text's colour and sits a hair under its line height.
 */
export function IconText({ name, text, style, size = 16, gap = 4, oneLine = false }: {
  name: IconName; text: string; style: TextStyle & { color: string }; size?: number; gap?: number;
  /** (T2033) one line that gives way to what stands beside it: a text too long for its room ends in "…" */
  oneLine?: boolean;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap, ...(oneLine ? { maxWidth: "100%" } : {}) }}>
      <View style={{ marginLeft: -3 }}><Icon name={name} colour={style.color} size={size} /></View>
      <Text {...(oneLine ? { numberOfLines: 1 } : {})} style={oneLine ? { ...style, flexShrink: 1 } : style}>{text}</Text>
    </View>
  );
}

/**
 * (T173) A FISH OBSTACLE's icon — the map's own drawing (`@app/core` `OBSTACLE_ICON_SHAPES`, the table the map rasterises),
 * for the tap sheet's header and the Layers sheet's key. `ink` is the palette's ink; `halo` (optional) is the paper under
 * it, as on the map. Decorative: the words beside it name the type.
 */
export function ObstacleIcon({ type, ink, halo, size = 16 }: { type: unknown; ink: string; halo?: string; size?: number }) {
  const kind: ObstacleIconKind = obstacleIconKind(type);
  const draw = (s: IconShape, colour: string, grow: number, key: string) => {
    const d = (p: readonly (readonly [number, number])[]) => p.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
    const line = { stroke: colour, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;
    if ("stroke" in s) return <Path key={key} d={d(s.stroke)} {...line} strokeWidth={s.w + grow} />;
    if ("fill" in s) return <Path key={key} d={`${d(s.fill)} Z`} {...line} fill={colour} strokeWidth={grow} />;
    if ("ring" in s) return <Ellipse key={key} cx={s.ring[0]} cy={s.ring[1]} rx={s.ring[2]} ry={s.ring[3]} {...line} strokeWidth={s.w + grow} />;
    return <Circle key={key} cx={s.disc[0]} cy={s.disc[1]} r={s.disc[2] + grow / 2} fill={colour} />;
  };
  const shapes = OBSTACLE_ICON_SHAPES[kind];
  return (
    <View testID={`obstacle-icon-${kind}`} aria-hidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${OBSTACLE_ICON_GRID} ${OBSTACLE_ICON_GRID}`}>
        {halo ? shapes.map((s, i) => draw(s, halo, OBSTACLE_ICON_HALO * 2, `h${i}`)) : null}
        {shapes.map((s, i) => draw(s, ink, 0, `i${i}`))}
      </Svg>
    </View>
  );
}

/** (T2125) A lake's depth lines, as the mark on the Depth map draws them (`@app/map` `chart-marks.ts`: the same rings and line). */
export function LakeRings({ colour, size }: { colour: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {LAKE_RINGS.map((l, i) => <Polyline key={i} points={l.map((p) => p.join(",")).join(" ")} stroke={colour} strokeWidth={2.2} fill="none" />)}
    </Svg>
  );
}

/** where the water stands in the drop, in its picture's own units */
const WATER_TOP = { clear: 22, stained: 12, dirty: 0 } as const;
/** (T2198) How clear a river is, as the Conditions map draws it (`@app/map` `conditions-marks.ts`): an empty drop is clear, half full stained, full dirty. */
export function WaterDrop({ step, water, edge, paper }: { step: keyof typeof WATER_TOP; water: string; edge: string; paper: string }) {
  const id = `drop${useId().replace(/\W/g, "")}`, d = "M9 2C6.2 6.5 3 9.8 3 14a6 6 0 0 0 12 0C15 9.8 11.8 6.5 9 2z";
  return (
    <Svg aria-hidden width={14} height={17} viewBox="2 1 14 20">
      <Defs><ClipPath id={id}><Path d={d} /></ClipPath></Defs>
      <Path d={d} fill={paper} />
      <Rect x={2} y={WATER_TOP[step]} width={14} height={22} fill={water} clipPath={`url(#${id})`} />
      <Path d={d} fill="none" stroke={edge} strokeWidth={1.8} />
    </Svg>
  );
}

/** (T2198) A stretch of river as the Conditions map draws it: `width` thick, dashed where its clarity is not known. */
export function RiverLine({ colour, width, dashed = false, w = 32 }: { colour: string; width: number; dashed?: boolean; w?: number }) {
  return <Svg aria-hidden width={w} height={12}><Path d={`M1 6H${w - 1}`} stroke={colour} strokeWidth={width} {...(dashed ? { strokeDasharray: "4,3" } : {})} /></Svg>;
}

/** (T2172) the line of a drawing that is no icon, on a 48 grid (the insects, `info/BugArt.tsx`) */
export const DRAWN_LINE = { strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** a river or an area on a piece of the map */
export type MapPieceMark =
  | { readonly line: string; readonly w?: number; readonly dash?: string; /** dashes of this colour down it */ readonly on?: string; /** a line along both its sides */ readonly edge?: string; readonly edgeDash?: string;
      /** (T940) a thin outline on it, for a colour too pale for the ground */ readonly outline?: string }
  | { readonly area: string; readonly soft?: number; readonly rim?: string; readonly rimDash?: string; readonly hatch?: string; readonly cross?: boolean;
      /** (T2211) the thin lines round its lots (private land) */ readonly lots?: { readonly width: number; readonly opacity: number } };

export const MAP_PIECE = { w: 44, h: 28 } as const;
const { w: PW, h: PH } = MAP_PIECE, PIECE_RIVER = `M-4 ${PH - 6} C8 ${PH - 3} 12 8 22 ${PH / 2} S36 ${PH - 4} ${PW + 4} 5`, HATCH_STEP = 8,
  PIECE_LOTS = `M0 9 L${PW} 6 M0 20 L${PW} 18 M12 0 L13 8 M26 0 L27 7 M9 9 L11 19 M21 8 L22 19 M34 7 L35 18 M16 19 L17 ${PH} M30 19 L31 ${PH}`;
const pieceHatch = (turn: 1 | -1, colour: string) => Array.from({ length: 14 }, (_, i) => {
  const x = -PH + i * HATCH_STEP;
  return <Path key={`${turn}${i}`} d={turn > 0 ? `M${x} ${PH} L${x + PH} 0` : `M${x} 0 L${x + PH} ${PH}`} stroke={colour} strokeWidth={1.8} />;
});

/** (T2197, jasij 2027-01-02 "A: pieces of the map") THE KEY'S SAMPLE: a small piece of the map with a river through it or an area over it, as the map draws them. */
export function MapPiece({ mark, ground }: { mark: MapPieceMark; ground: string }) {
  const width = "line" in mark ? mark.w ?? 4 : 0;
  return (
    <View style={{ width: PW, height: PH, overflow: "hidden", backgroundColor: ground }}>
      <Svg width={PW} height={PH}>
        {"area" in mark ? <>
          <Rect x={0} y={0} width={PW} height={PH} fill={mark.area} fillOpacity={mark.soft ?? 1} />
          {mark.hatch && pieceHatch(1, mark.hatch)}{mark.hatch && mark.cross && pieceHatch(-1, mark.hatch)}
          {mark.lots && <Path testID="legend-lots" d={PIECE_LOTS} fill="none" stroke={mark.area} strokeWidth={mark.lots.width} strokeOpacity={mark.lots.opacity} />}
          {mark.rim && <Rect x={1} y={1} width={PW - 2} height={PH - 2} fill="none" stroke={mark.rim} strokeWidth={2} strokeDasharray={mark.rimDash} />}
        </> : <>
          {mark.edge && <Path d={PIECE_RIVER} fill="none" stroke={mark.edge} strokeWidth={width + 5} strokeDasharray={mark.edgeDash} />}
          {mark.edge && <Path d={PIECE_RIVER} fill="none" stroke={ground} strokeWidth={width + 2} />}
          {mark.outline && <Path testID="legend-outline" d={PIECE_RIVER} fill="none" stroke={mark.outline} strokeWidth={width + 2} strokeDasharray={mark.dash} />}
          <Path d={PIECE_RIVER} fill="none" stroke={mark.line} strokeWidth={width} strokeDasharray={mark.dash} />
          {mark.on && <Path d={PIECE_RIVER} fill="none" stroke={mark.on} strokeWidth={1.5} strokeDasharray="4 4" />}
        </>}
      </Svg>
    </View>
  );
}
