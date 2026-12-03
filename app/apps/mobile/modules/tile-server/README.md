# tile-server (T1155)

A local Expo module (Kotlin, Swift) for the **Mapbox build only**. The Mapbox map SDK cannot read PMTiles, so this serves
the installed PMTiles v3 archives over plain http on `127.0.0.1` and tells JS which feature ids each served tile holds (the
colouring paints sections by MVT feature id). MapLibre builds do not use it. JS caller: `packages/map/src/native/mapbox/`.

## Interface (Expo module `TileServer`, every function synchronous)

- `archive(path): { url, tag }` starts the server on the first call (127.0.0.1 only, an OS-chosen port, a random 128-bit hex
  secret per process), opens the PMTiles file at `path` (`file://` URI or absolute path) and returns its TileJSON url
  `http://127.0.0.1:<port>/<secret>/<tag>.json` and a small positive `tag`. The same path again gives the same answer (a
  file whose size or mtime changed is re-opened under the same tag). A missing, unreadable, non-v3, non-MVT or
  unsupported-compression file **throws**, naming the path and the reason (AGENTS W46).
- `watch(tag, sourceLayers)` from then on every tile of that archive served sends one `onTileIds` event (every request, no
  memory of repeats; a later call replaces the list; an unknown tag throws).
- `stats(): { requests, bytes, servedMs, errors }` totals since start.
- event `onTileIds { tag, z, x, y, layers: { name: number[] } }`: each watched layer present with features, its feature ids.
  An id above 2^53 is counted in `errors`, logged and left out; the tile is still served. A tile whose ids cannot be read
  (malformed protobuf) is counted, logged and still served; the event is not sent for it.

HTTP: GET only. `/<secret>/<tag>.json` TileJSON 3.0.0 (header bounds/center/zooms, `vector_layers` from the archive
metadata). `/<secret>/<tag>/{z}/{x}/{y}.mvt` the tile **decompressed**, `application/x-protobuf`, `Cache-Control: no-store`;
204 and no body when the archive has no such tile (or the zoom is outside its range); 404 for a wrong secret, unknown tag or
bad path; 405 for other methods; 500 (counted, logged) when a read fails. One request per connection (`Connection: close`),
a pool of 4. Offline: only loopback is used.

Files: `PmTilesReader` and `MvtIds` (`.kt` / `.swift`) hold the format code with no Android / iOS imports; `TileHttpServer`
(plain `java.net` / BSD sockets) is the HTTP side; `TileServerModule` is the only file that touches Expo.
Directories (root + leaf) are cached in a 64-entry LRU per archive; tiles are read by byte range (pread / RandomAccessFile).

Socket loss: the accept loop rebinds the **same port** (retrying for 10 s) when the listening socket dies; `revive()` (run on
app foreground: iOS `OnAppEntersForeground`, Android `OnActivityEntersForeground`) probes the port and rebinds if nothing
answers. The style holds the url, so the port number must not change.

## What the app build must add (not done here: Mapbox lane owns app.config.js / the manifest)

- **Android**: cleartext http is blocked by default (targetSdk 28+). Add `res/xml/network_security_config.xml` with
  `<network-security-config><domain-config cleartextTrafficPermitted="true"><domain includeSubdomains="false">127.0.0.1</domain></domain-config></network-security-config>`
  and `android:networkSecurityConfig="@xml/network_security_config"` on `<application>`, in the Mapbox build only
  (an Expo config plugin gated on the Mapbox flag). The app needs `android.permission.INTERNET` (opening a server socket
  needs it too; the app already has it).
- **iOS**: Apple documents ATS as not applying to connections made to an IP address, so `http://127.0.0.1:<port>` needs no
  key. Belt and braces, for the Mapbox build only: `NSAppTransportSecurity > NSAllowsLocalNetworking = true` (loopback and
  local-network http, no internet exception). Never `NSAllowsArbitraryLoads`. Unverified on a device.

## How it was proved (on the Mac, `tools/`)

`tools/reference.mjs` (node, `app/node_modules/pmtiles`, an independent BigInt MVT walk) `sample` writes a seeded list of
tiles across zooms 4..13 plus misses; `ids` prints, per tile, the sha256 of the decompressed MVT and, per layer, the id count
and a hash of the id list. `tools/build-harnesses.sh <outdir>` compiles the real source files with `swiftc` and `kotlinc`
(the Kotlin one runs on the JBR in Android Studio) into `harness-swift` / `harness-kotlin`; each prints the same lines for the
same list, and the three outputs are diffed byte for byte. `tools/swift-http-check.sh <harness> <archive> <reference output>`
starts the real server of either harness and curls it (TileJSON, a tile checked against the reference sha, 204, 404s, 405, a
listener closed and brought back on the same port, stats). Run by hand against
`data/generated/tiles/atlas.pmtiles` (read only); none of it runs in CI because it needs `data/`.

```
cd app/apps/mobile/modules/tile-server/tools
node reference.mjs sample $ATLAS > /tmp/list.txt && node reference.mjs ids $ATLAS /tmp/list.txt > /tmp/ref.txt
./build-harnesses.sh /tmp/h
/tmp/h/harness-swift ids $ATLAS /tmp/list.txt | diff /tmp/ref.txt -  &&  /tmp/h/harness-kotlin ids $ATLAS /tmp/list.txt | diff /tmp/ref.txt -
./swift-http-check.sh /tmp/h/harness-swift $ATLAS /tmp/ref.txt   # and /tmp/h/harness-kotlin
```

Mutation check: with the `run_length`/offset-0 rule broken (`v == 0 && i > 0` made false) both harnesses fail on every line.

## Not proved

- `TileServerModule.kt` / `.swift` (the Expo glue) are not compiled here: they need the app build (autolinking, ExpoModulesCore).
- No run on a device or emulator: the SDK's real request pattern, the iOS background/foreground socket loss (the Mac only
  simulates a closed listener), `OnActivityEntersForeground`, the cleartext config above.
- Gzip on Swift is Apple's `Compression` raw-deflate behind a hand-walked gzip header; one gzip member only (PMTiles writers
  emit that). brotli / zstd archives throw at open.
