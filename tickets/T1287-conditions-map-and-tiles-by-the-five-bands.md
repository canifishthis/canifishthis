# T1287 — The Conditions map and forecast tiles are coloured by the five bands
Status: OPEN — tier 3, only on the owner's word on credits

Holds the Conditions colours and gauge words family since 2026-12-04 (T1412).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1287 | The Conditions map and forecast tiles are coloured by the five bands | OPEN — tier 3, only on the owner's word on credits | — | options with pictures (three themes, colour-blind review), then the build; plus T1312, T1044 (merged) |

Release: future
Affects: both apps

Owner 2026-11-28: "Tile uses the band color but also change the map colors too". Flat steps at the band edges.

## Merged in 2026-12-04 (T1412)

### T1312 — Conditions Temp colours the gauge's own stream, at least near the gauge (from T1312-temperature-highlights-the-gauges-stream.md)
Status was OPEN (next release: the distance rule to the owner, then build); no commits. Depends: none (goes with this
ticket's colours). Size M. Owner picks the distance rule.
Owner 2026-11-29 (Play Internal build 45), verbatim: "we need to make temperature highlight stream it is on at least or within a distance of gauge."
Today, as he reports it (not yet checked by an agent): on Conditions > Temp a gauge with a water temperature colours no
stream, so the reading is a dot only.
Left: 1. a temperature gauge colours the stream it sits on (the frozen gauge match gives the water), for a set distance up
and down from the gauge; the owner picks the rule from 2 to 4 options with pictures (whole water, N km each way, to the
next confluence). 2. one water with two gauges, a lake gauge, and a gauge with no matched water are each decided and
pinned. 3. the key says what the coloured length means; an old reading is shown as old, as Level and Flow do.
Acceptance: a temperature gauge's stream is coloured by the picked rule on web and native; no stream is coloured from a
gauge on another water. Owner lines: none open (the pick is made when the options come).

### T1044 — Plain words on some gauges: how to read the level (after 0.9.0) (from T1044-gauge-reading-words.md)
Status was OPEN, after 0.9.0 (ticket only; no build); no commits. Related to the gauge words of this family (Conditions
colours and gauge words).
Source: owner 2026-11-23: "we could add words to some gauges too in a future (after 9.0.0 ticket) for example this has a
breakdown of how to read the gauge level https://www.chilliwack.com/main/page.cfm?id=346".
What that page gives (read 2026-11-23): City of Chilliwack, one gauge, the Fraser River at Mission (WSC 08MH024): level
BANDS, each a number in metres and what the City does: below 5.5 m under bankfull; 5.5 m bankfull (regular dyke patrols);
6.0 m water spills onto unprotected floodplain; 7.0 m extensive flooding outside the dykes, patrols round the clock; 8.0 m
and over, water within about 0.6 m of some dyke crests. It lists upstream gauges (Prince George, Marguerite, Hope) with
readings but no bands. It is FLOOD guidance (dykes, patrols), not fishing or wading guidance; text last updated May 2008,
sends readers to the Provincial River Forecast Centre. So the kind of guidance is named level bands per gauge, the number
at each edge and what each means; for us what the level means for an angler (wading, boating, bank access), which this
page does not say.
Left (later): a short "How to read this gauge" block on a gauge's page and in the Conditions tab, for a handful of gauges:
the bands, each edge, one sentence. OUR OWN WORDS, the source cited on the block (the agency or authority the bands come
from), never copied; each band checked against its source. Never an unsourced band: a gauge with no authority's bands gets
no block (never a made-up threshold).
Gauges to take first (verify against the release's gauge list and each source): Fraser at Hope (08MF005) and at Mission
(08MH024); Chilliwack/Vedder River at Vedder Crossing (08MH001); Cowichan River at Duncan (08HA011); Thompson River at
Spences Bridge (08LF051); Skeena River at Usk (08EF001). Pick by page views of their gauge pages once T1045 has been live
a while. Not decided: who writes and checks each gauge's bands (owner review: they affect safety).
Owner lines: none open.
