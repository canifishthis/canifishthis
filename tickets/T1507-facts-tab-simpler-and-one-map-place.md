# T1507 — The water's Facts tab: no expand button, no "About this water" links, the map stuck in one place for streams and lakes

Status: IN PROGRESS — left (Claude): device pictures of a river's Facts map pinned at the top, no expand button, on rc.3; merged #802 #814

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1507 | Facts: drop the map's expand button and the "About this water" section; streams keep the map stuck like lakes | IN PROGRESS | PR #814 | Claude: device pictures of a river's Facts map pinned at the top, no expand button, on rc.3 |

Source: owner 2026-12-09 (0.12.0 Play internal, versionCode 52), verbatim: "the expand button in facts can be dropped
we dont need that link to map. also in facts tab the About this water drop section can be removed it is just links to
other tabs... [...] why for streams is the map in a different location in facts? i think the stream map should also
be stickied the same way..."

What to do:
1. Drop the expand button on the Facts map (the link to the Map tab).
2. Drop the "About this water" section (`app/packages/core/src/lakeFacts.ts` `aboutTitle`): it only links to other
   tabs. Check nothing else is reachable only from it before removing.
3. One Facts layout for every water: a stream's Facts map sits in the same place as a lake's and stays stuck at the
   top the same way while the facts scroll (W46: one path, not one layout per water kind). Start: `InfoPanels.tsx`,
   `T1362.facts-map.test.tsx`, `T1297.info-tab.test.tsx`.
4. Pictures before/after for a lake and a stream (phone, then web; the ui-change skill). Rides with T1498 (keys) and
   T1506 (the depth chart's held space): one Facts clean-up.

## Owner
- [x] 2026-12-10 — River Facts map (Q18: A pinned at top like a lake / B pinned short strip / C at top, scrolls away) → "A: pinned at top (Recommended)". A.

## Built (0.12.1 sweep, lane L3)
a river's Facts map is pinned at the top like a lake's (`StreamPinnedMap`, name chip, wide split too); no expand button, no "About this water" block, the stream card keeps its key and list.
