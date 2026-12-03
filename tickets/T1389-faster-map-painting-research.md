# T1389 — Research: faster ways to paint the map's waters from changing information (web, MapLibre phone, Mapbox phone)

Status: DONE — b4e244105, 84e10dbd5 (#557); the owner's pick is T1390

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1389 | Research: faster ways to paint the map's waters from changing information (web, MapLibre phone, Mapbox phone) | DONE | b4e244105, 84e10dbd5 (#557) | — (the owner's pick follows as T1390) |

Source: owner 2026-12-03, in the T1155 (Mapbox trial) chat, verbatim: "what about painting? for the real time map
colouring? could we make a new ticket and a prompt where we could have a new agent look at the way painting is done
and look at the internet for other ways that this has been done before that might be faster? a way to have a bunch of
features coloured based on updatign info". Related: T1155 (Mapbox has no batched feature-state call, so its colouring
loops single calls), T1154 (the engine seam), T74 / T369 / T451 (the phone's colouring engine and its queue).

## How the map is painted today (read the code; it wins over this summary)
- One colouring engine, `app/packages/map/src/colouring.ts`: every atlas section (its MVT feature id) gets a label per
  channel (status, standing, lake modes, salmon, method, issue, halves, runs) as feature-state, set tile by tile as
  tiles arrive. The labels come from the release and `@app/core`; the map decides nothing (AGENTS 23).
- Web (`web/useChannels.ts`, maplibre-gl 6): feature-state per section through the adapter.
- Phone, MapLibre (`native/useColouring.ts`): the patched binding (`app/patches/@maplibre__maplibre-react-native@11.5.0.patch`)
  reports each requested tile's ids, read from the same local PMTiles archive, and takes ONE batched
  `setFeatureStates` call per source-layer per burst (`StateQueue`). A channel's style-borne values (the day's
  profiles, the salmon day, the basins) are written into the style: a whole style swap (about 225 ms, N1), which drops
  every feature-state, so the held tiles are labelled again.
- Phone, Mapbox (T1155, trial): the same engine over `native/mapbox/`; ids come from the app's local tile server, and
  each state is its own bridge call (no batch).

## Work (collect information only; owner 2026-12-03: "cant we just have a prompt that looks at ways this has been done
before for maplibre AND mapbox? just collects info for ticket?")
1. Find how others have coloured many map features from changing data, on MapLibre (GL JS and Native) and on Mapbox
   (GL JS and the Maps SDKs v10/v11), with a source for each (docs, GitHub issues and PRs, blog posts, talks, code).
   Look at least at: feature-state and any batch call for it (upstream work in MapLibre Native and Mapbox); data-driven
   `match` tables set by `setPaintProperty` or a style swap; MapLibre's `global-state` and Mapbox's `config`
   expressions (a switch without a style swap); values baked into the tiles and read by an index; tiles rewritten as
   they are served (a local tile server; MapLibre's `addProtocol`); GeoJSON sources; GPU / data-texture overlays
   (deck.gl and the like); and how live maps of this kind do it (traffic, wildfire, avalanche, election maps).
2. For each way: what it is, who uses it, whether it works on the web, MapLibre Native and Mapbox's phone SDK, offline,
   and any speed numbers its sources give (quoted, with the link). Say where a source is old or unsure.
3. Write it into this ticket under "## Findings": a table and a short list of the ways that look worth measuring here.
   Nothing is measured or built in this ticket; the owner picks what, if anything, follows as its own ticket.

## Bounds
Information only: no change to the app, the style or the patch; no builds, no emulator, no token. The answer stays
one function in `core/` whatever painting method is picked later (AGENTS 23). Severity: research. Model: Sonnet.
Size: S.

## Prompt for the research chat (the owner pastes it into a new chat)
> You own T1389, collecting how others have painted many map features from changing data on MapLibre and Mapbox.
> Read AGENTS.md and CLAUDE.md first, then tickets/T1389-faster-map-painting-research.md (its "How the map is painted
> today" says what we do now; app/packages/map/src/colouring.ts and native/useColouring.ts if you need more). Do the
> ticket's Work: search the web, collect each way with its sources, and write "## Findings" into the ticket. Collect
> only: no code, no builds, no measurements. A branch off a fresh origin/main, a PR through before_pr.sh --title and a
> second-agent review. Questions go to the owner as dialogs with a push notification, and his answers go into the
> ticket's "## Owner" the same turn.

## Findings (research chat, 2026-12-03)

Web research only: nothing was built or measured here. The items marked **(checked)** were read on GitHub by the
chat itself (`gh pr view`, the release notes, `gh api compare`). The rest came from research agents. "Snippet" means the
claim came from a search summary and the page itself was not read, so re-read the source before relying on it.
Columns: "web" is maplibre-gl JS; Mapbox GL JS (v3) behaves the same as maplibre-gl for every way below except
`global-state` (it has `config` instead), and Mapbox SDK v10 has the same per-feature APIs as v11 (no batch in
either). No source anywhere compared feature-state with the other ways at 100k features: every number below is someone's
issue or README, not a benchmark.

### The ways

| way | what it is | who uses it | web (maplibre-gl 6) | MapLibre Native (phone) | Mapbox phone (SDK v11) | offline | numbers its sources give |
|---|---|---|---|---|---|---|---|
| **feature-state, one call per feature** (what the web and the Mapbox trial do) | the paint reads `["feature-state", k]`, and the app sets each feature's state by id | the Washington Post's 2018 election maps ([Mapbox blog, 2018-11-27](https://mapbox.com/blog/washington-post-s-electoral-maps-how-we-built-it)); Mapbox's election guides ([2018](https://blog.mapbox.com/going-live-with-electoral-maps-a-guide-to-feature-state-b520e91a22d), [2020](https://mapbox.com/blog/mapping-the-us-elections-the-2020-edition-guide-to-feature-state), snippet); the [Boundaries data-join tutorial](https://docs.mapbox.com/help/tutorials/data-joins-with-mapbox-boundaries) | yes | yes | yes: per-feature `setFeatureState` only, applied asynchronously, paint only ([Android API](https://docs.mapbox.com/android/maps/api/latest/mapbox-maps-android/com.mapbox.maps/-mapbox-map/set-feature-state.html)); no batch call found | yes | election maps cover about 3,100 counties, far below our count. maplibre-gl-js [#6633](https://github.com/maplibre/maplibre-gl-js/issues/6633) (2025-10, GL JS with GeoJSON features, fixed by #7590 2026-05-07 **(checked)**, so the figures predate maplibre-gl 6): "20k is noticeable", up to "10 frames per zoom level change" when cached tiles return; a maintainer: feature state is "half baked … don't use it if you can". One old Mapbox report of ~500K features getting "very slow" (unconfirmed link) |
| **feature-state, batched across the bridge** (what our MapLibre phone patch does) | one native call carries many ids and states | us (the patch); flutter-maplibre-gl asks for the same ([#1154](https://github.com/maplibre/flutter-maplibre-gl/issues/1154), open request 2026-10-29) | n/a (no bridge) | only through our patch: upstream has no batch API (found none in maplibre-native or maplibre-gl-js) | none: no batch in the SDK, and found no rnmapbox issue on it (rnmapbox not searched deeply) | yes | flutter #1154 on Android: a viewport pass "averaged about 1.27s … about 62ms spent inside the native setters … most of the time is the per-feature hop, not native code itself". That is the Mapbox trial's case (T1155) |
| **feature-state applied to a tile once, then only changes** (renderer side) | the renderer stops re-applying every state to every tile every frame | maplibre-native [#4919](https://github.com/maplibre/maplibre-native/pull/4919), ours (T420), merged 2026-11-20 **(checked)** | GL JS already batches per tile between `coalesce()` calls (source_state.ts, 5.24.0) | in the build we ship (pinned main 3a6b955, after the merge). **Now in a release: android-v13.8.0 (2026-11-26) and ios-v7.1.0 (2026-11-25), both list it (checked); 13.8.0 contains 9cf8446d (`gh api compare`, checked)**. `app/tools/maplibre-android/pin.env` says to move to the first such tag | not known: Mapbox's renderer is closed | yes | PR #4919: 10,000 states on a low-end Android "116 ms (8.5 fps) → 1.1 ms (60 fps)"; on an M1 Pro "17.6 → 0.65 ms" |
| **`global-state` / `setGlobalStateProperty`** (MapLibre); **`config` / `setConfigProperty`** (Mapbox) | a style-wide value that expressions read (`["global-state","day"]`), changed without a style swap | MapLibre ([spec](https://maplibre.org/maplibre-style-spec/state/), [GL JS example](https://maplibre.org/maplibre-gl-js/docs/examples/filter-layer-symbols-using-global-state/)) | yes (GL JS 5.6+, snippet for the exact version) | yes in core: [#4516](https://github.com/maplibre/maplibre-native/pull/4516) merged 2026-09-29, in android-v13.7.1 and ios-v7.0.0, **and in our pinned commit (112 commits after it; checked)**. **Our React Native binding (11.5.0) and the patch do not expose it** (grep, checked) | no equivalent for our own layers: Mapbox's `config` / `setConfigProperty` works on style *imports*, whose layers runtime APIs cannot touch ([imports spec](https://docs.mapbox.com/style-spec/reference/imports/)) | yes | none given. #4516's own text: "a change only re-evaluates and relayouts the layers and sources referencing a changed key". So it is no free repaint: layers that read it are laid out again, though without a style swap and without dropping feature-state. Its cost against our ~225 ms swap (N1) is unknown |
| **big `match` table set by `setPaintProperty`, or a style swap** (what the phone's style-borne values do) | id → value baked into the paint expression | Mapbox's [data-join example](https://docs.mapbox.com/mapbox-gl-js/example/data-join) (country codes, snippet) | yes | yes; on the phone today a swap drops every feature-state | yes | yes | mapbox-gl-js [#6082](https://github.com/mapbox/mapbox-gl-js/issues/6082) (2018, old, snippet): a ~31k-entry `match` rendered slower after an upgrade, and each tile keeps the expression it was built with. No `setStyle`-diff costs found. One unverified report: in MapLibre, `fill-color-transition` stopped after `setPaintProperty` changed a `match` |
| **values baked into the tiles, picked by an index** | each feature carries its values (e.g. one per day band) and an expression picks one, e.g. `["get", ["concat","d", ["global-state","day"]]]` or `["at", i, ["get","days"]]` | found no one doing this for a schedule | yes (with global-state) | yes (with global-state; array support in Native not checked) | only by a style swap or `setPaintProperty` per change (no global-state) | yes: the values live in the PMTiles archive | none found. Costs tile size, and a day change relayouts the layers that read it (above) |
| **tiles rewritten as they are served** | a protocol handler or local server decodes each tile, adds properties, re-encodes it | MapLibre's [addProtocol transform example](https://maplibre.org/maplibre-gl-js/docs/examples/use-addprotocol-to-transform-feature-properties/); [maplibre-merge-protocol](https://awesome.ecosyste.ms/projects/github.com%2Findus%2Fmaplibre-merge-protocol) (unverified); the Mapbox trial's own local tile server (T1155) | yes (`addProtocol`, JS only; must return uncompressed pbf) | only through a local tile server; found no custom FileSource docs | through a local server (as the trial does); Mapbox custom sources not researched | yes | none. A data change means reloading the tiles (`reload` / `refreshTiles` in the tile manager, source-level, may not be public); [mapbox-gl-js #8048](https://github.com/mapbox/mapbox-gl-js/issues/8048) reports flicker after `setTiles` |
| **re-served tiles with the values baked in** (live data) | the server bakes current values into the tiles, and clients re-fetch | [Mapbox Traffic v1](https://docs.mapbox.com/data/tilesets/reference/mapbox-traffic-v1/) (`congestion` per segment, refreshed "approximately every 8 minutes", snippet) | yes | yes | yes | only as old as the last fetch | none |
| **GeoJSON source with partial updates** | features live in a GeoJSON source, and only the changed ones are sent | MapLibre `updateData` ([GeoJSONSourceDiff](https://maplibre.org/maplibre-gl-js/docs/API/type-aliases/GeoJSONSourceDiff)); Mapbox v11 [`updateGeoJSONSourceFeatures`](https://docs.mapbox.com/android/maps/api/11.11.0/mapbox-maps-android/com.mapbox.maps/-mapbox-style-manager/update-geo-j-s-o-n-source-features.html) (queued and applied in batches on a worker) | yes | `setData` only found; partial updates not found | yes (Android; iOS not checked) | yes | none. Mapbox: "Use vector tileset sources over GeoJSON data sources when possible" ([guide](https://docs.mapbox.com/help/troubleshooting/working-with-large-geojson-data/)); MapLibre Flutter: a re-fed collection "is re-encoded and rebuilt for the GPU" |
| **one layer per colour, filtered by `in` lists** | each colour is a layer whose filter lists its ids | found no write-up | yes | yes | yes | yes | none. Mapbox's general advice is to merge similar layers ([performance guide](https://docs.mapbox.com/help/troubleshooting/mapbox-gl-js-performance/)) |
| **GPU overlay with a colour-lookup texture** | the app's own layer draws the features and reads each one's colour from a texture indexed by id | deck.gl ([performance guide](https://deck.gl/docs/developer-guide/performance): recolour by `updateTriggers` with stable `data`; "changing `data` will update _all_ buffers"); CARTO VL ([blog](https://carto.com/blog/state-of-the-art-styling-in-carto-vl/), properties in float textures indexed by an id buffer; deprecated, snippet) | yes (deck.gl, custom WebGL layer) | only as a raw custom layer that draws its own geometry: it cannot read the map's tile features, and Android calls it "Experimental … Do not use" ([CustomLayerHost](https://maplibre.org/maplibre-native/cpp/api/classmbgl_1_1style_1_1CustomLayerHost.html)) | same: `CustomLayerHost`, `@_spi(Experimental)` ([iOS example](https://docs.mapbox.com/ios/maps/examples/custom-layer/)) | yes | deck.gl: points at "60 FPS … up to about 1M" items (points, not tile lines). Found no feature-id lookup-texture write-up from Felt, Kepler.gl or Uber |

Live maps with no public write-up found on how they colour: Watch Duty, CAL FIRE, BC Wildfire Service, NYT, Reuters,
BBC election maps, USGS WaterWatch / NWS, fishing-regulation apps. avalanche.ca serves forecast regions as GeoJSON
with a colour field ([API docs](https://avalanche.ca/api-docs), snippet; about 100 regions). How it draws them was not found.

### Worth measuring here (the owner picks; each would be its own ticket)

1. **`global-state` for the style-borne values** (the day's profiles, the salmon day, the basins), in place of the
   style swap. Web GL JS already has it. MapLibre Native has it in the commit we ship, and the binding needs a call
   added. It keeps feature-state across a day change, so the relabel after a swap goes away. Measure the relayout it
   triggers against the ~225 ms swap (N1). Mapbox has no counterpart for our own layers.
2. **Move the Android pin to android-v13.8.0** (it carries #4919; pin.env's own "when to move"). The build we ship
   already has the fix through its pinned main commit, so this only swaps a main commit for a release tag. It is not a
   new way to paint, just upkeep that the research turned up (T978's step, not this ticket's).
3. **Mapbox: batch on the native side of the binding**, as the MapLibre patch does. The SDK has no batch, and the
   Flutter numbers say the cost is the per-feature hop (1.27 s against 62 ms native). This is the T1155 trial's cost.
4. **Values baked into the tiles and picked by global-state**, for channels that depend only on the day: no
   per-feature state at all, at the price of tile size and a relayout per change. It moves the label into the tile
   build, so AGENTS 23 (one function in `core/`) would need the Python side to stay the single writer, as rule 29a
   does for trout. That is the owner's call.

Ways that look poor here: GeoJSON sources (Mapbox itself says vector tiles for large data; no partial update found on
MapLibre Native), GPU overlays (web only, or experimental raw custom layers on phones), and per-colour filtered layers
and big `match` tables (no evidence they beat feature-state, and an old report says a 31k `match` is slow).

## Owner

- [x] 2026-12-03 — After the findings: which way, if any, gets measured or built (its own ticket). Answered 2026-12-03,
  verbatim: "Can't bake them in because it can change daily etc and we don't want to regen the tiles...  We need to
  make  sure the colors won't flash their base color before rendering the new color.  We will want to create a ticket
  to just run some basic tests on a simple throw away app to see how they behave. Especially maplibre one. But that
  could be a ticket profiling the options with checks that panning etc won't flash wrong color". So the values-in-tiles
  way is out, and the profiling is T1390.
