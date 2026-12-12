# T1505 round 3: does a higher maxZoom save sharper satellite offline?

**Claim checked:** "If you set maxZoom to 18 or ∞ in your TilesetDescriptorOptions, the SDK downloads up to whatever maximum zoom that specific source provides."

**Verdict: partly true, and false for saving offline.**
- True part: mapbox.satellite has imagery past z15. Online, our z16 preview is sharper than Close-up's z15.
- False part: a tile region (the offline save) does not follow the source's max zoom. It stops at the SDK's own tile-batch limit.

## Measured on n1_pixel_mapbox

Setup: Maps SDK 11.33.0, @rnmapbox/maps 10.3.19, 2026-12-10. Same Chehalis whole-river outline as the app saves, style satellite-v9.

| minZoom-maxZoom | state | packs (required = completed) | bytes |
|---|---|---|---|
| 10-15 (baseline) | complete | 16 | 184,213,351 |
| 10-18 | complete | 16 | 184,213,351 |
| 10-255 (the module turns it into Byte -1) | complete | 16 | 184,213,351 |
| 10-127 (the largest value a Byte can hold) | complete | 16 | 184,213,351 |

- "∞" cannot be passed. @rnmapbox reads maxZoom as `getInt(...).toByte()`, and the SDK type is `maxZoom: Byte`.
- All four regions are the same packs, byte for byte, so nothing past the z15 band was downloaded.
- Offline render check: I turned on airplane mode and opened the save window at z17 (river km 30, a spot never viewed online). Both previews show "The picture did not load" (picture: T1505-r3-offline-previews.png).
  - The preview map does not read from saved regions, so it cannot show z16 or z17 offline.
  - The app's map draws saved satellite only through corridors, and caps it at z15.
  - So no app screen could show z16/z17 offline. The identical pack count and bytes are the evidence.

## What the docs say

From Mapbox iOS core API, `MBMTilesetDescriptorOptions` (the same class as Android's `TilesetDescriptorOptions`), [docs](https://docs.mapbox.com/ios/maps/api/11.0.0-beta.5/core/Classes/MBMTilesetDescriptorOptions.html):
- minZoom: "the implementation loads and stores the loaded tiles in batches, each batch has a pre-defined zoom range". The batches are "Global coverage: 0 - 5 / Regional information: 6 - 10 / Local information: 11 - 14 / Streets detail: 15 - 16". Also: "The zoom leveling scheme for the tile batches can be defined in Tile JSON, otherwise the default scheme is used".
- maxZoom: "**maxZoom value cannot exceed the maximum allowed tile batch zoom value**".
- The Android page lists only `val maxZoom: Byte`, with no text.
- StylePackLoadOptions has no zoom setting.
- No doc says "the max zoom of the source".
- Satellite's 512-px tiles land one zoom below the 256-px batch table, so the last batch ends at z15 on our phone.

## Result for the proposal

Sharpest stays "Cannot be saved yet" (T1505 A, picked). I did not rebuild the picture. The only untried routes need new tickets:
- the deprecated legacy offline API
- a custom TileJSON batch scheme for a source we would host, which is not possible for mapbox.satellite.
