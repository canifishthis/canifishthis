# Restart: the phone map's engine (T1154's seam, the T1155 Mapbox trial, T1433's one engine)

Where the phone map's engine stands and how to work on it. State is the T1154, T1155 and T1433 tickets and their
ledger rows; this page says what holds now and what is next.

## What holds (T1433, owner 2026-12-05: "for mobile not web")
- The phone app has one map engine, Mapbox (`@rnmapbox/maps`, `app/packages/map/src/native/mapbox/`), in every phone
  build: dev, test bed, CI, store. MapLibre Native, its patch, the engine switch (`EXPO_PUBLIC_MAP_ENGINE`) and the
  local MapLibre Android build are gone. Switching back is reverting T1433's PR and proving it again, not one value.
- The web stays MapLibre GL JS over PMTiles. Both read the one style (`layers.source.json`, `pnpm style:build`).
- (T1433 step 2) Each map in its own folder of `app/packages/map/src/`: the web's `web/` (`WebMap.tsx`), the phone's
  `native/` (`PhoneMap.tsx` and a hook per job); only `native/` reaches the engine (check-boundaries' engine rule).
- Mapbox reads no PMTiles: the app's local tile server (127.0.0.1, `modules/tile-server`) serves the installed
  archives and reports each tile's ids. Satellite on the phone is Mapbox Satellite, on the web Esri
  (`core/src/engine-imagery/index.native.ts` / `index.web.ts`).
- Every phone prebuild needs the public token (`app/apps/mobile/mapbox-token.js`: `MAPBOX_PUBLIC_TOKEN`, else
  `~/.canifishthis/mapbox-token`). It is never printed, logged or committed. A JS bundle needs none.

## Devices (owner 12-05: "testing while spending users is okay")
- Monthly users are no longer a limit; T1386's usage warnings are the guard.
- The kept devices `n1_pixel_mapbox` (AVD) and `n1_iphone_mapbox` (iOS sim) stay reinstall only: never uninstall,
  `pm clear` or `simctl erase`. They are the test bed's defaults (T1433 step 2); `--fresh` is refused on them. Device runs go through `scripts/heavy.sh` on HEAVY_LOCK `$HOME/.claude/heavy-job-3.lock`.

## Next
- The licences table still holds Esri's name and wording as its own literal (`app/packages/core/src/menu/licences.ts`).
- The golden style file is re-recorded on any intended look change (`STYLE_GOLDEN=write`).
