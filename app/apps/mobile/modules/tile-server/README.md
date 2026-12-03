# tile-server

Local Expo module (Kotlin, Swift), Mapbox trial builds only (T1155): the Mapbox SDK reads no PMTiles, so it serves the
installed archives over http on 127.0.0.1 and reports each tile's feature ids to JS. Parts: `PmTilesReader`, `MvtIds`,
`TileHttpServer`, `TileServerModule` (Kotlin in `android/`, Swift in `ios/`); proofs in `tools/`.
Interface, required app config (cleartext / ATS), how it was proved and what is not: `NOTES.txt`.
