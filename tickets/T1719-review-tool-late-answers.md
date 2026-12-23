# T1719 — The review tool never uses an answer that comes too late

Status: OPEN — built, waiting to merge.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1719 | The review tool never uses an answer that comes too late | OPEN | — | the pull request |

Release: this release
Affects: repo only

Bug hunt round 11, `r11-causes-1` (seven places, one yes for all) and `r11-causes-3`. The owner answered "Yes, a bug" to both on
2026-12-23. One cause: he does something, the server is still answering, and the late answer changed what he chose after it.

| ref | the bug | now |
|---|---|---|
| r11-causes-1 | two cuts moved quickly: the save held only the second | the checks run one after the other and each changes only its own cut |
| r11-causes-2 | a tidal point still being placed replaced "the whole water is tidal" | the later choice stays |
| r11-causes-3 | Cascade: Region 6's map under the name of Region 2 | the map of the region he left is dropped |
| r11-causes-4 | the list of an earlier search under a newer search word | dropped |
| r11-causes-5 | the preview of the extent before the last change | dropped |
| r11-causes-7 | an extent copied for one place opened on the next place | dropped |
| r11-causes-8 | a map click still being looked up named the cut he opened after it | dropped; a click not made yet is called off too |
| r11-causes-x1 | type an offset and press Save at once: saved without the offset | Save waits for the check. If the cut is refused, nothing is saved, it says so, and the box goes back |

`src/latest.ts` holds the rule: an answer counts only while nothing newer was asked or chosen.

The second review found that the first version could still lose a change: edit a cut, then move it or press Save while the edit
was being checked. Every change of a cut now goes through one place, so the next one and the save see it. It also found two older
ones of the same kind, fixed here: Record mark with a tidal point still being placed recorded the cut before it (it now says "Not
saved" and why), and the list after a save could be the one of an earlier search.

## Checked
The bug hunt's own screen tests, with made-up answers that come late, on the old and the new code: each of the eight showed the
bug on the old code and not on the new. Also a refused offset, a new cut with Save pressed at once, an edit followed at once by a
move or an offset, and a mark recorded too early. Not run on screen: the list after a save.
`tests/latest.test.ts` keeps the rule. Not checked: the tool on real data (the built data is on the Mac).
