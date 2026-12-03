# T1389 — Research: faster ways to paint the map's waters from changing information (web, MapLibre phone, Mapbox phone)

Status: OPEN — information only (owner 2026-12-03); no app change from this ticket

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1389 | Research: faster ways to paint the map's waters from changing information (web, MapLibre phone, Mapbox phone) | OPEN — information only (owner 2026-12-03); no app change from this ticket | — | a research chat collects how others colour many features from changing data on MapLibre and Mapbox, with sources, into the ticket; the owner decides what follows |

Source: owner 2026-12-03, in the T1155 (Mapbox trial) chat, verbatim: "what about painting? for the real time map
colouring? could we make a new ticket and a prompt where we could have a new agent look at the way painting is done
and look at the internet for other ways that this has been done before that might be faster? a way to have a bunch of
features coloured based on updatign info". Related: T1155 (Mapbox has no batched feature-state call, so its colouring
loops single calls), T1154 (the engine seam), T74 / T369 / T451 (the phone's colouring engine and its queue).

## How the map is painted today (read the code; it wins over this summary)
- One colouring engine, `app/packages/map/src/colouring.ts`: every atlas section (its MVT feature id) gets a label per
  channel (status, standing, lake modes, salmon, method, issue, halves, runs) as feature-state, set tile by tile as
  tiles arrive. The labels come from the release and `@app/core`; the map decides nothing (AGENTS 23, 32).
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

## Owner" the same turn.

## Owner

- [ ] 2026-12-03 — After the findings: which way, if any, gets measured or built (its own ticket).
