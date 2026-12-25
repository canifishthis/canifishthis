# T1922 — No part outside B.C. in lists, cards, links or taps

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1922 | No part outside B.C. in lists, cards, links or taps | IN PROGRESS | — | the pull request; Conditions and Facts looked at by the map and gauges thread |

Release: this release
Affects: both apps

Source: Dawson's note on card q-words-96 of the All findings page.

## Owner
- [x] 2026-12-24 — "Also why is there an entry for outside bc.. should have no outside bc lines or cards for them or way to select them .. only
  thing allowed would be a connector line on map that is unclcikable". It ends the name "<water> outside B.C." of 2026-11-25 (T1140).

## What it does now
- 156 rivers and creeks have 181 pieces outside B.C. in the release. None is a part any more: not in the list of parts, not in the steps
  (▲ ▼), not counted ("5 parts" is now "4 parts" for the Similkameen). `waterGroup.ts` `outsideBc` is the one rule: no rules key and not tidal.
- The mark at the border stays on the map, with its name, and lists only the part in B.C.
- A river that leaves B.C. below its lowest part has no "Flows into …" line: that happens in another country or province.
- A tap on water outside B.C. opens nothing, on a named river or an unnamed one. The line itself stays on the map.
- An old link, a saved place or a data update that points to such a piece opens the nearest part in B.C. (`partInBc`), the one above it first.
- A gauge that stands on such a piece keeps its own page and opens no water card.
- Nothing in the data changes. The website's pages already left these pieces out.

## Not here
- How the line outside B.C. looks on the Conditions and Facts maps, and the Facts words at the border: the map and gauges thread.
