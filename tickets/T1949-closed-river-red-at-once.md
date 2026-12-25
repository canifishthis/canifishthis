# T1949 — A river DFO closed is red on the map at once, also on a weak signal

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1949 | A river DFO closed is red on the map at once, also on a weak signal | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt round 58, `r58-trip-1` (2026-12-24), live, seen in a browser on a line that never answers.

## The bug
With one bar the phone says it is online and nothing answers. The Regulations map waited for DFO's live file, which gives up after 30
seconds, before it used the DFO closures saved on the phone. A river DFO closed to all fishing was drawn open all that time.

## Built
- The map asks for the live file and paints from the saved closures at the same time (`WaterSource.salmonSaved`, `useLiveOrSaved` in
  ui `salmonColour.ts`). The live answer takes their place when it comes. With no closures saved, the release's own are used.
- When the live answer says the same as the saved one, the map gets the same object, so it is not painted twice (`sameFeed`).
- The bar over the map ("DFO closures last checked ...", "did not load") still speaks of the live answer only, so its words
  and its time have not changed.
- The search rows read the same answer as the map. No data build is needed.

## Not here
- The page of a closed river that stays empty for 30 seconds (`r60-weak-1`) waits for the owner's answer.

## Owner
- [x] 2026-12-25 — isbug-r58-trip-1: yes, it is a bug ("The river is red at once, from the closures saved on the phone.").
