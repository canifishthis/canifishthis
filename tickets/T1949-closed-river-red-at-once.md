# T1949 — A river DFO closed is red on the map at once, also on a weak signal

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1949 | A river DFO closed is red on the map at once, also on a weak signal | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt rounds 58 and 60, `r58-trip-1` and `r60-weak-1` (2026-12-24), live, seen in a browser on a line that never answers.

## The bug
With one bar the phone says it is online and nothing answers. The Regulations map waited for DFO's live file, which gives up after 30
seconds, before it used the DFO closures saved on the phone. A river DFO closed to all fishing was drawn open all that time.

## Built
- The map asks for the live file and paints from the saved closures at the same time (`WaterSource.salmonSaved`, `useLiveOrSaved` in
  ui `salmonColour.ts`). The live answer takes their place when it comes. With no closures saved, the release's own are used.
- When the live answer says the same as the saved one, the map gets the same object, so it is not painted twice (`sameFeed`).
- The bar over the map ("DFO closures last checked ...", "did not load") keeps its words. It waits 3 seconds for the live answer,
  as the water's page does, and then speaks of the saved closures, so an old list is not drawn with no word about its age.
- After a lost file each new try reads the saved closures again too.
- The search rows read the same answer as the map. No data build is needed.

## The page of a closed river (`r60-weak-1`)
- On the same weak line that page stayed empty for 30 seconds: it waits for its Salmon card, and the card waited for DFO's live file.
- After 3 seconds the card now stands on the saved closures (`useSalmonCard`), as an open page's closure already did (T1747).
  A step to another day while the live file is still out does not wait again.
- The page still waits for the gear file. A phone has it installed; the website on a weak line may wait longer.

## Owner
- [x] 2026-12-25 — isbug-r58-trip-1: yes, it is a bug ("The river is red at once, from the closures saved on the phone.").
- [x] 2026-12-25 — isbug-r60-weak-1: yes, it is a bug ("The page comes after 3 seconds.").
