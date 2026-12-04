# Offline Satellite River Corridor Specification & Implementation Guide

## 1. Architecture & Navigation Placement

Do **not** add a new bottom navigation tab or a 5th waterbody sub-tab. The offline satellite workflow lives in two existing locations inside the app:

1. **Contextual Entry Point — Waterbody `Map` Tab (`Rules | Conditions | Info | Map`)**
   - Placed directly below the primary `Show regulations for this part` button on the river detail screen.
   - Single CTA button: **`Save offline satellite`** (or **`Offline saved · z16`** badge if already cached).
   - Opens a modal bottom sheet (`OfflineCorridorSheet`) containing only **3 controls**:
     1. **Corridor Section:** `Whole River` vs `Custom Section` (adjustable via draggable start/end ring handles snapped to the river `LineString` or a range slider).
     2. **Imagery Detail:** `Standard (z11–14)` vs `High Detail (z11–16)`.
     3. **Download CTA:** Displays live MB + TileStore pack estimate and current device pack quota (`X / 750 packs`).

2. **Global Entry Point — `MORE` Bottom Tab (`MORE -> Offline Maps`)**
   - Opens `OfflineManagerScreen` showing total device quota (`X / 750 packs`) and a list of downloaded river corridors.
   - Each card displays river name, km span, zoom badge (`z11-16` or `z11-14`), MB size, pack count, and two actions: **`View`** (navigates to map centered on corridor with Satellite layer toggled on) and **`Delete`** (calls `offlineManager.deletePack`).

---

## 2. Map Rendering & Caching Architecture (Mobile vs. Web)

| Layer / Feature | Mobile (`@rnmapbox/maps` v10/v11) | Web (`maplibre-gl` + `pmtiles`) |
| :--- | :--- | :--- |
| **Vector Basemap (Rivers, Roads, Zones)** | Local/cached PMTiles vector source (available offline at all zoom levels `z0–z22`). | PMTiles vector source (`pmtiles://` protocol). |
| **Satellite Imagery** | Mapbox Satellite raster source cached per river corridor via `offlineManager` (TileStore). | Online raster source (no offline pack manager on web). |
| **Overzooming (`z > maxZoom`)** | Built-in: set `maxZoomLevel={16}` (or `14`) on `<RasterSource>` so pinching closer smoothly scales cached tiles instead of requesting missing network tiles. | Built-in via `maxzoom` on raster source. |
| **Underzooming (`z < minZoom`)** | Raster layer hides below `z11`; local PMTiles vector basemap seamlessly takes over wide-area views. | Handled by vector basemap. |

---

## 3. Mapbox TileStore Constraints & Geometry Pipeline

- **Use Modern `offlineManager` (TileStore), NOT `offlineManagerLegacy`:**
  - `offlineManagerLegacy` restricts downloads to rectangular bounding boxes and a 6,000-tile cap.
  - Modern `offlineManager` supports **750 tile packs per device** (~85 tiles/pack at `z11–14`, ~320 tiles/pack at `z15–16`, totaling ~63,000–240,000 tiles) and GeoJSON corridor geometries so diagonal rivers do not waste tiles on surrounding mountain terrain.
- **Corridor Geometry Construction (`@turf/turf`):**
  1. Slice the river `LineString` between `startKm` and `endKm` using `turf.lineSliceAlong`.
  2. Buffer by `0.4 km` (`800 m` total corridor width covering both banks and parking access) using `turf.buffer`.
  3. Simplify with `turf.simplify(buffered, { tolerance: 0.0005 })` to keep TileStore region metadata lightweight.
  4. Snap draggable map markers back onto the river centerline via `turf.nearestPointOnLine`.

---

## 4. Brutalist UI Design System Rules

Maintain strict visual consistency with the existing dark brutalist interface:

- **Color Tokens:**
  - Base background: `#121316`
  - Card surface: `#181A1F` / Elevated active surface: `#1E2026`
  - Muted border (non-interactive info/cards): `1px solid #2E3138`
  - Crisp border (interactive controls): `1px solid #71717A` (Active: `#FFFFFF` or `#A78BFA`)
  - Primary interactive accent: `#A78BFA` with `#09090B` dark text
  - Destructive action: `#F43F5E`
- **Geometry & Typography:**
  - Sharp `0px` border radius on all cards, buttons, badges, and progress tracks (circular `borderRadius` reserved strictly for map river ring handles).
  - Use `fontVariant: ['tabular-nums']` on all km distances, MB sizes, pack counts, and zoom labels (`z11-16`).
  - All status/zoom badges (`z11-16`, `OFFLINE SAVED`) must enforce `numberOfLines={1}` and `flexShrink: 0` so labels never wrap mid-word.
- **Satellite Overlay Legibility:**
  - Add a dark `lineCasing` (`#0B0C0E`, `1.5px–2px` wider than the colored river/regulation line) underneath colored river overlays so lines remain legible over bright satellite terrain and gravel bars.

---

## 5. Step-by-Step Implementation Checklist for Agent

1. Install dependencies if not already present:
   ```bash
   npm install @rnmapbox/maps @turf/turf
   ```
2. Copy `src/utils/offlineCorridorUtils.ts` into your shared utilities folder and connect your real river GeoJSON `LineString` data source.
3. Mount `OfflineCorridorSheet` as a bottom sheet / modal triggered from the `Save offline satellite` button inside your existing waterbody `Map` tab (`src/components/WaterbodyMapTabIntegration.tsx`).
4. Register `OfflineManagerScreen` (`src/components/OfflineManagerScreen.tsx`) as a route under your existing `MORE` tab (`MORE -> Offline Maps`).
5. On your main `MapView`, dynamically bind `<RasterSource id="satellite-source" maxZoomLevel={activeMaxZoom} />` based on the downloaded pack metadata for the active river so overzooming works offline without network errors.
6. Add a dark `LineLayer` casing underneath regulation and run polylines when the Satellite layer is active.
