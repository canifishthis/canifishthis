# Offline satellite corridors: UI ideas (owner, 2026-12-04)

The owner sent this spec on 2026-12-04, verbatim: "the file here has some ui ideas for how to implement the satellite
corridors. this should go into the ticket for switching mapbox engine to use its own satellite". It belongs to T1155
(the Mapbox engine trial). `README.md` and `src/` are his files, kept whole. They are examples: none of them is wired
into the app.

## What it proposes
- **No new tab.** A **Save offline satellite** button sits under "Show regulations for this part" on a river's Map
  tab. It opens a sheet (`OfflineCorridorSheet.tsx`) with three controls:
  - whole river or a section (two handles that snap to the line);
  - detail: z11–14 or z11–16;
  - Download, with a live MB and pack estimate against the device quota (`X / 750 packs`).
- **More → Offline Maps** (`OfflineManagerScreen.tsx`) lists saved corridors (name, km, zoom, MB, packs) with View
  and Delete buttons.
- **Saving:** Mapbox Satellite is saved per corridor with the modern `offlineManager` (TileStore), not the legacy one
  (legacy allows only rectangles, up to 6,000 tiles). To make the corridor shape (`utils/offlineCorridorUtils.ts`),
  turf cuts the river line to the chosen section with `lineSliceAlong`, widens it by 0.4 km each side with `buffer`,
  then thins the outline with `simplify` (0.0005).
- **Zooming:** the raster's `maxZoomLevel` is set to the saved zoom, so zooming in further stretches the saved tiles.
  Below z11 the raster hides and our vector map shows.
- **Readable lines:** a dark outline (`#0B0C0E`) runs under the coloured lines when satellite is on.
- `WaterbodyMapTabIntegration.tsx` shows where the button goes.

## Owner requirements (2026-12-04, on top of the spec)
His words, verbatim: "make sure when selecting zoom the user can see the difference in quality and it will give them
a how much of the totl tiles it will use before they download. etc etc also impossible to download same section
multiple times it will be append oly etc."
- **See the quality.** When picking the detail level, the sheet shows the difference, for example the same spot at
  z14 and at z16 side by side, so the angler can see what the extra space buys.
- **Show the cost first.** Before Download, the sheet says how much of the device's total allowance this takes: the
  tiles and packs it adds against the limit (`X / 750 packs`) and the MB.
- **Append only.** The same section cannot be downloaded twice. A new download fetches only what is not saved yet,
  and the estimate counts only that part. A section that is already fully saved shows as saved, not as a button.

## Check against the repo before building (these are ideas, not decisions)
- Its colours (purple `#A78BFA` and the others) are not the app's tokens. A UI lane runs as the `ui` agent and uses
  the app's own tokens. Its square corners agree with the map UI rule.
- It installs with `npm`; this repo uses `pnpm`. `@turf/turf` is the whole library: take only the parts needed.
- Saving offline tile regions under monthly-user pricing still needs Mapbox's written confirmation (T1155 Work 4).
- On 2026-12-03 the owner said T1155's speed chat should not build the river corridor. Building this is its own lane
  or ticket.
