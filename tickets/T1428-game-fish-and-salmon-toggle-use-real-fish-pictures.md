# T1428 — The Game fish / Salmon toggle shows a real trout and a real salmon, not one generic fish

Status: IN PROGRESS — built on the web 2026-12-05, branch feat/T1428-map-bottom-fish, with T1420; Mapbox phone pictures taken 2026-12-05 (T1431-files/mapbox-android-*.png, mapbox-ios-*.png); left (Claude): the PR's gate and the owner's look answers

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1428 | The Game fish / Salmon toggle shows a real trout and a real salmon, not one generic fish | IN PROGRESS | feat/T1428-map-bottom-fish | the PR's gate; the owner's look answers (T1420: the open Key lifts the row above its card) |

Source: owner 2026-12-05: "we want to change symbol for game fish vs salmon toggles need to use real fish images."

## Today
- The map's Game fish | Salmon strip (`app/packages/ui-native/src/shell/RegsLayerStrip.tsx`, words
  `SALMON_WORDS.toggle`, `app/packages/core/src/salmon.ts:759`) draws the same generic `fish` icon on both chips.
  Only the word tells them apart. Other places that name the two modes (help step "Game fish or salmon",
  `help.ts:124`; the glance `game` line) are to be checked too.

## What done looks like
- Each chip shows a recognisable fish: a trout (rainbow trout, the most-fished game fish in BC) for Game fish, and a
  salmon (e.g. a sockeye or coho in its river colours, or a chinook) for Salmon. The two must look different at chip
  size (about 20-24 px), in light and dark, on and off.
- The pictures:
  - drawn or bought with a licence that allows use in the app and the stores;
  - the licence recorded in NOTICE / the source registry;
  - self-hosted (owner rule: nothing loaded from others' servers).
  Options to show: a detailed illustration, a clean two-tone side view, and a silhouette with the species' marks
  (spots, the red band). Each picture must stay readable small.
- A proposal first: 2-4 whole options as pictures of the real strip (phone 360 wide, light and dark, each chip on and
  off), against "Today". The owner picks.
- Built through the `ui` agent (ui-change skill), the same pictures wherever the two modes are named, both engines
  and web (owner rule). Readable at the largest text (T1418), with an a11y label per chip, unchanged.

## Proposal (2026-12-05)
- One proposal for the whole bottom of the map, with T1431 (where the switch sits), T1428 (fish pictures) and T1420
  (credits beside the Mapbox logo): `tickets/T1431-files/bottom-proposal.md`. It asks two questions: the placement
  (`tickets/T1431-files/bottom-proposal.png`: Today, then A (Recommended), B, C) and the fish pictures
  (`tickets/T1431-files/bottom-fish.png`). Web pictures first; the phone (Mapbox) version follows the owner's pick.
- The fish style is its own question (the owner's pick is in T1431's `## Owner`). Candidates with sources and
  licences: painted (USFWS, public domain; recommended), the app's own fish ID photos, outlines (PhyloPic, CC0 /
  PDM); `tickets/T1431-files/bottom-fish.png`, `tickets/T1431-files/fish-candidates.png`, cut-outs in
  `tickets/T1431-files/fish/`.

## Owner
- [x] 2026-12-05 — fish pictures, asked with T1431 (`T1431-files/bottom-fish.png`) → "Painted (Recommended)":
  the USFWS paintings.
- [x] 2026-12-05 — "Make sure web only gets the features it is supposed to get too. Like remove corridors from web and spot stuff etc.
  but testing in maplibre for those first is good before using mapbox engine" → the web gets the painted fish in the switch and
  our © with the Esri badge in the one row with the scale (T1420); no Mapbox logo and no (i). Web first, then Mapbox phones.

## Built (2026-12-05)
- The two painted fish (USFWS, public domain) are `app/packages/ui-native/src/switch-fish/{game,salmon}.png`, printed by
  `app/tools/build-switch-fish.mjs` (`pnpm switch-fish`) into `switch-fish.generated.ts`; drawn by the one `SwitchFish` part, 32 px wide,
  in the map's switch (`RegsLayerStrip` through `CornerStrip`) and before the species list's group labels "Salmon" and "Game fish"
  (`KeepBlocks`). The chips' spoken labels are unchanged (`SALMON_WORDS.said`); the picture is hidden from a screen reader.
- Licences: the source registry (`pipeline/common/sources.py`: publisher `usfws`, licence `PD-USGov`, credit `switch_fish`, NOTICE
  section), emitted into NOTICE and `sources.generated.ts`; the app's Sources page lists it.
- Not changed: the help step's words (the tour highlights the strip, which wears the fish) and the calendar bars' names
  ("Game fish (B.C. rules)").
- Pictures: `tickets/T1431-files/after-web-bottoms-320-360-390-dark.png`, `after-web-360-key-open.png`, `after-web-360-satellite.png`,
  `after-web-1280.png`.

