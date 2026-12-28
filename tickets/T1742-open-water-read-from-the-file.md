# T1742 — An open river or lake always shows on its map

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1742 | An open river or lake always shows on its map | IN PROGRESS | — | the pull request, then the phone check in the release pass |

Release: this release
Affects: both apps

Source: Dawson's own report of 2026-12-20 (Brydges Creek, Android).

## Fixed here
| what was wrong | why |
|---|---|
| a small creek opened on its map with no line | the map framed the whole creek further out than the zoom small creeks start at, and the kept copy of its line (T175) was only made from pieces the map had already loaded |

The copy is now read from the map file itself, by the water's own section ids inside the water's own box (both from the release), so
it does not depend on what the map has loaded or where it looks. A read that fails is asked again after a growing wait and, on the
website, when the connection is back. It holds for the Map, Facts and Conditions maps, the searched water, and lakes.

Not covered: a creek with no name has no box in the release, so its map still steps in about the tapped place until the line shows. The same if no part of the map file it may read has the water.

## Owner
- [x] 2026-12-22 — "also there was a differnet report by me where when you clicked on it in facts it opened but no stream was visible on facts map decause it was too zoomed out and got removed by zoom. so the focused stream or lake must be copied when open to avoid this. find report"
- [x] 2026-12-22 — "this might cause issues with loading off a link or something when it isnt off maop so not loaded.."
