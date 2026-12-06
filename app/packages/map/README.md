# @app/map: the one map

The ONE `<Map/>` for the whole app and the only package that knows `maplibre-gl` (web) and `@rnmapbox/maps` (phone;
T1433: every phone build) differ (AGENTS 28). The switch is the file pair `src/Map.web.tsx` / `src/Map.native.tsx`
(typed by `src/Map.d.ts`); each map lives in its own folder (T1433): the web map in `src/web/` (`WebMap.tsx`, MapLibre GL
JS), the phone map in `src/native/` (`PhoneMap.tsx`, over the Mapbox SDK in `src/native/mapbox/`). They share only the
root: the style, the one adapter (`src/contract.ts`), the rules and pure helpers. Each renderer (`web/renderer.ts`,
`native/renderer.ts`) is held to the same call sequence by `src/parity.test.ts`.

- Entry: `src/index.ts` (`Map`, `runtimeStyle`, theme and colour helpers; `./colours`). Platform halves: `src/web/`, `src/native/`.
- `style/`: `layers.source.json` (authored) + `tokens.json` + `themes/` build `style.json` and `style.meta.json`
  (`pnpm style:build` in `app/`; `pnpm style` fails on a stale or hand-edited output). Schema: `style/schema/`.
- The phone's map (T1154, T1433): `src/native/PhoneMap.tsx` is the SHELL, its jobs one file each beside it (the style
  `usePhoneStyle.ts`, feature-state `useFeatureState.ts`, what is drawn `useDrawn.ts`, the camera `useFit.ts` /
  `useCameraEvents.ts`, the press `usePress.ts`, the marks `useMapMarks.ts`, the overlays `MapOverlays.tsx` /
  `ScaleBar.tsx`; what they read of one another, `live.ts`). The engine (Mapbox) draws, in `src/native/mapbox/`
  (`View.tsx` the component tree, `handle.ts` the element refs, `types.ts`, `tiles.ts` + `tileServer.ts` the per-tile ids
  from the app's local tile server, `log.ts`, `HeldLabels.tsx`, `setup.ts`). Only `src/native/` reaches that folder and only
  that folder names the SDK; only `src/web/` names `maplibre-gl` (`app/layers.json`, `app/tools/check-boundaries.mjs`).
- `src/colouring.ts` + `native/useColouring.ts` / `web/useChannels.ts`: the one colouring engine (per-tile feature ids to feature-state).
- Reads: `atlas.pmtiles` and `basemap.pmtiles`: the web by byte range (`pmtiles://`, R2 or local files), the phone through
  the app's tile server over the installed files. How a style addresses
  them is `src/tile-access.ts`, apart from the paths (`TileEndpoints`).
- The phone's style: `src/native/style.ts` composes it (`composePhoneStyle`) and spells it for Mapbox (`nativeStyle`);
  `tools/style-golden.test.ts` holds the composed style byte for byte.

## Rules

- Add or recolour a layer only in `layers.source.json` / `tokens.json`, then `pnpm style:build` (AGENTS 28, 29); the app
  addresses groups, never layers.
- `maplibre-gl` 6's worker is its own file (`apps/mobile/gl-worker.js`, `src/web/glWorker.ts`: without it no tile loads).

## Tests

`src/**/*.test.ts(x)` beside the code, plus `style-valid` (the style-spec validator over every theme and mode) in `app/tools/`.
