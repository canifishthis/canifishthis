# T1709 — A tapped alert or link opens its water while a saved spot is open

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1709 | A tapped alert or link opens its water while a saved spot is open | IN PROGRESS | — | the pull request; one phone check in the release pass |

Release: next release
Affects: both apps

Source: r2-open-5 of the bug hunt of 2026-12-22. Dawson confirmed it on the All findings page (2026-12-22, "yes", no note).

## The bug
With a saved spot open on top of a river, a tapped flow alert or shared river link brought the app to the front and nothing opened. The
route took no other water under a spot, and the opener still answered "opened", so nothing was said.

## Now
- The spot closes and the river opens. Back goes to the river the spot lay over, then to where that was opened from.
- A spot or visit with unsaved changes asks first, with the question a tab already asks: Keep editing drops the tap, Discard or Save and
  close goes on to it. This holds for every spot page, also one opened from the Spots list, where a tap used to drop the changes unasked.
- A shared spot's link is itself a question over the page, so it asks nothing more.
- A lookup begun before the spot was opened still never moves the screen: the opener drops it (`openWater.ts` `settle`). T131's test that
  a water opened under a spot "is not taken" is changed with it.

No new words.

## Not here
A new spot being added, half filled in, when an alert is tapped: not part of this bug, and not looked at.
