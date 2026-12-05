# T1428 — The Game fish / Salmon toggle shows a real trout and a real salmon, not one generic fish

Status: OPEN — filed 2026-12-05; for 0.12.0 (T1411); not started

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1428 | The Game fish / Salmon toggle shows a real trout and a real salmon, not one generic fish | OPEN | — | the owner's pick in T1431 (one question for T1431, T1428, T1420), then build on both engines |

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
