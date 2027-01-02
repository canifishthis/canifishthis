# T2197 — The Facts page as cards, and one card with the key on every map

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2197 | The Facts page as cards, and one card with the key on every map | IN PROGRESS | | A look on an iPhone and an Android phone, then the merge |

Release: this release
Affects: both apps

## Owner
- [x] 2027-01-01 — "Need it to be really clean and easy to use work with big text and small phones. Be easy to use and give info with minimal words. Be visual. And able to be expandable."
- [x] 2027-01-01 — "Yes it will go into 1.1.0".
- [x] 2027-01-01 — not everything opens ("The tiles don't need to all open. Only some need it."), and what stands along a river is in sight beside its map.
- [x] 2027-01-01 — the page, look P, a white card a subject with its chart: "p is better but still needs work to make the items actually useful. like need visuals to be better."
- [x] 2027-01-01 — the key was in another place on each tab: "that is bad design". As a small popup over its button: "this is better then wide".
- [x] 2027-01-01 — a lake's and a river's facts two in a row: "i think this is better?? but idk". The river's list: "this looks decent".
- [x] 2027-01-01 — picked on cards from real screenshots: the Facts tab's sign "1: fish"; the run chart "1: a bar a month"; the open key "A: pieces of the
  map"; the Stocked and Depth menus "1: nothing extra"; the map credits' button "1: small circle"; worked-out figures "1: under the number".
- [x] 2027-01-01 — "the tabs on very small screens with big text is bad...", picked "1: small letters"; "otherwise it looks good. as long as it works with google."

## What changed
- Facts: a white card a subject. The figures stand two in a row, with the rest in a fold in the same card. "Along the river" is always open. Runs, stocked fish and insect hatches
  open a page of their own; fish and figures do not. A new subject is one more entry in `topics` (`WaterViews.tsx`).
- Its small map: Map, Satellite and Chart as words on the map, and a corner button that makes it big, with its key and the list of what is on it.
- Rules, Conditions and Facts maps: one card at the foot (`MapCard.tsx`), with the same "Key" button in its bottom right corner. The key opens as a small popup over the button and shows
  each mark on a small piece of map.
- The Facts map's menu: a chart with a bar a month, the fish behind one button, and nothing but the key's bar for Stocked and Depth. The play button and the 5-day steps are gone.
- The "i" of the map credits is a small light circle on every map.
- The bottom tabs on a small phone with large text: the words as they are written ("Conditions"), apart from each other, under larger signs.
- On a desktop the key starts shut, as on a phone.

## Not checked
Seen as the web app only: no iPhone, no Android phone, no screen reader. The iPhone matters most: heights that follow each other have closed the app there before
(`MapCard.tsx` says how this card avoids it).

## Test
`core/src/factsCards.test.ts`, `factsCharts.test.ts`; `ui-native/src/shell/MapCard.test.tsx`, `useMapRoom.test.tsx`, `info/InfoCard.test.tsx`, `info/StreamPinnedMap.test.tsx`,
`T1297.info-tab.test.tsx`, `T200.stocked-fish.test.tsx`; `tools/system-text-labels.test.ts` lays out the three maps' cards, shut and open. On a phone: the steps in
[cloud-mac-checks.md](T1600-files/cloud-mac-checks.md).

## Needed by the pages Google reads (from the Google thread, 2027-01-02)
The website build draws the real Shell on `view: "info"` on the server: effects never run, and component memory is lost
between passes. So the built tab must keep:
- every read through `useAsync` with a text key that is the same each time, never made from an object built while drawing;
- the main facts (size, length, depth, fish, stocking, access) as text in the first drawing, not only in a picture or behind a tap;
- with no feed given (runs, stocking, depth charts): draw nothing or a waiting state, never "not available here".
Tell the Google thread when this is merged, so it runs its check.
