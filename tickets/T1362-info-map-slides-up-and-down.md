# T1362 — The map on the Info tab should expand and shrink with a slide up or down

Status: OPEN — owner report 2026-12-02 (staging, 0.11.0 build 47); the phone's layout; the wide window is T1366

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1362 | The Info tab's map expands and shrinks with a slide up or down | OPEN | — | look at the tab on a phone, design the handle, show the owner |

Source: staging report 10ae7ee237f450f6 (2026-12-02 16:20 UTC, Wahleach Lake `wbk:329177886`, Android 37, sent as a "rule" report though it is a
feature): "The map on into should be expandable /shrinkable with a slide up or down". Read: the map on the Info tab ("into" = Info) gets a draggable
edge so the reader makes it taller to look at the water or shorter to read the facts.

## Work
1. Read the Info tab on a phone (map height now, what the facts column does under it) and ask the owner ONE question as whole options if the design
   is not obvious: a drag handle on the map's lower edge (A), the map as a sheet the facts slide over (B), two fixed sizes with a button (C).
2. Build the pick: the drag is a real gesture (no conflict with the map's own pan: the handle sits outside the map), the size is remembered while
   the water is open, large text and the screen reader get a button for the same change (rule: nothing gesture-only).
3. T1366 owns the wide window (a split column); this ticket is the phone and narrow window only.
## Owner
- [x] 2026-12-02 — Pick the design for the Info map's slide up/down: A a drag handle on the map's lower edge, B the map as a sheet the facts slide over, C two fixed sizes with a button (asked after the phone look, as pictures).
  2026-12-04 (T1401, picture), no pick; instead: "maybe the name of the lake could be over the map so we get more room there too? then the map expand could be a icon
  instead? also what are the thoughts on different shaped maps depending on the item in frame? also website we want 2
  column. also like the map tab we want to make the other items aroudn it go away or be much harder to see etc". New options with pictures follow.
  Answered 2026-12-04 (T1401 batch 4, pictures): "A: all four ideas (Recommended)": the name on the map, an expand icon
  that opens the Map tab, a map height that fits the lake (160-320 px on a phone), land and other waters faded (web too).
## Acceptance
(Owner 2026-12-04, replaces the drag) The Facts map: the name over it, an expand icon to the Map tab, its height from the
lake's shape within 160-320 px, everything but the lake faded; the page's text never hides behind it; pan and pinch unchanged.
