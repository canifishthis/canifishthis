# T1389 — Research: faster ways to paint the map's waters from changing information (web, MapLibre phone, Mapbox phone)

Status: OPEN — research only (owner 2026-12-03); no app change from this ticket

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1389 | Research: faster ways to paint the map's waters from changing information (web, MapLibre phone, Mapbox phone) | OPEN — research only (owner 2026-12-03); no app change from this ticket | — | a research chat: measure today's painting, survey how others colour many features from changing data, report with a recommendation; the owner decides what gets built |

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

## Work
1. Measure today, with numbers (emulator or device through `scripts/heavy.sh`; the web in a browser): time from a
   tile's arrival to its colour, a whole-province pass, a day change, a tab / mode switch, a theme swap; on the web,
   MapLibre phone and (once T1155 builds) Mapbox phone. Name the slowest step of each.
2. Survey how others colour many features from changing data, with sources (docs, issues, talks, code): feature-state
   (ours), data-driven `match` tables set by `setPaintProperty` or a style swap, MapLibre's `global-state` expressions
   and Mapbox's `config` expressions (a switch without a style swap), values baked into the tiles (per-day arrays read
   by an index), the tiles rewritten at serve time (our local tile server, MapLibre's `addProtocol` on the web),
   GeoJSON sources, GPU / data-texture lookups (deck.gl and the like), upstream batch feature-state work in MapLibre
   Native and Mapbox, and how live maps of this kind do it (traffic, wildfire, avalanche, election maps).
3. For each candidate: expected speed, memory, whether it works on the web, MapLibre phone and Mapbox phone, offline,
   how much of our MapLibre patch it would remove or need, and what it costs to build. Prototype at most the one or
   two most promising as a throwaway bench (scratchpad or a branch, never merged), measured against today.
4. Report in this ticket: a table, the measurements, the sources, and a recommendation. The owner decides.

## Bounds
Research only: no change to the app, the style or the patch on main from this ticket; a build follows as its own
ticket after the owner's pick. The answer stays one function in `core/` whatever the painting method (AGENTS 23).
Heavy jobs only through `scripts/heavy.sh`; no Mapbox token is spent beyond T1155's. Severity: performance research.
Model: Opus. Size: M.

## Prompt for the research chat (the owner pastes it into a new chat)
> You own T1389, research on faster map painting. Read AGENTS.md and CLAUDE.md first, then
> tickets/T1389-faster-map-painting-research.md, app/MAP.md, app/packages/map/README.md, app/packages/map/src/colouring.ts,
> native/useColouring.ts, native/engine.ts and the patch it names. Do the ticket's Work in order: measure today, survey
> with sources, judge each candidate, prototype at most two as throwaway benches, then write the report into the ticket.
> Research only: nothing of yours merges into the app. Heavy jobs only through scripts/heavy.sh; a branch off a fresh
> origin/main for the ticket's report, a PR through before_pr.sh --title and a second-agent review. Questions go to the
> owner as dialogs with a push notification, and his answers go into the ticket's "## Owner" the same turn.

## Owner

- [ ] 2026-12-03 — After the report: which painting method, if any, gets built (its own ticket).
