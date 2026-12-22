# T1716 — The card check proves the fish that stand alone

Status: OPEN — built, waits to merge after T1710.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1716 | The card check proves the fish that stand alone | OPEN | — | the pull request, after T1710's; then the next release's own card check on the Mac |

Release: next release
Affects: repo only

Three bugs the owner answered "Yes, a bug" to on the All findings page (2026-12-22). No answer an angler reads changes.

| ref | what happened | now |
|---|---|---|
| r7-gates-2 | the card check skipped every row without a group: a wrong kokanee, perch, burbot or crayfish number passed with 0 problems | each such row (kept, no limit, released, closed) is asked of the rules: the most of its fish that may be kept is the number the row says, no fish in a kept row must go back, and each size band has its number |
| tests-4 | "Brook trout daily quota = unlimited" on a lake stopped the build with "row 1 has no daily number" | the error names the rule, the fish and each water by its name |
| tests-5 | a plain list could be written over a curated file that holds notes (`_about`), and the notes were lost | refused, like any other text without the notes |

A quota printed "unlimited" for a trout or char still stops the build: the table has no words for it, and no book row says it.

## Checked
- Release r-82fc4a03690c, read back from its own files (its rules, rule sets and answers): all 2,211 keys on the check's
  dates, 48,259 rows without a group, 0 problems. The grouped rows give 0 problems too, as the release's own check did.
- The mini world: kokanee 5 changed to 6, 4, no limit, closed and released, and a closed fish changed to "keep 5", are each
  reported by name.

## Not checked
- The check on a real bundle (cloud). The next release runs it, and it adds about a minute there.
- Seen while testing, for the owner to look at, not fixed: on a stream in Regions 4 and 8 at once (`gnis:24390`), the
  stored row says "1 over 50 cm" for brook trout, though Region 8 leaves brook trout out of that limit. The trout table,
  which is what the app shows, says it right ("not counting brook trout"). So the size bands of trout and char rows are
  left to the trout table's own proof.
- A row whose every kind has a smaller cap of its own is proved by the sum of the caps, not by its larger printed number
  (no such row without a group in this release). A row that is missing is not noticed.
- Each fish's own `decided` number is still not proved by this check; the note in `deliver/__main__.py` says so now.
