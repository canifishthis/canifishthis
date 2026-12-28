# T1717 — Brook trout have no size limit on the stream in Regions 4 and 8

Status: OPEN — built, waits to merge with T1710 and T1716.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1717 | Brook trout have no size limit on the stream in Regions 4 and 8 | OPEN | — | the pull request; the next data build carries it to the app |

Release: this release
Affects: data

Bug fix-tools-1 on the All findings page. The owner answered "Yes, a bug" on 2026-12-22. T1716's wider check found it.

On `gnis:24390` (Lower Arrow Lake's tributaries, in Regions 4 and 8) the stored row said brook trout have "1 over 50 cm". Region 8
(p.68) takes brook trout out of that limit: "And you may retain: 20 brook trout from streams". The row builder left out a fish
that a lift takes out of a size limit, but not where another region's own size limit stands beside it (Region 4's "1 rainbow
or cutthroat over 50 cm"). Now it does in both places. The trout table, which the app shows, was right all along.

T1716's check now proves the size bands of trout and char rows too.

## Checked
- Every card of release r-82fc4a03690c (all 2,211 keys, the check's dates) built again from its own rules with the old and the
  new code: two rows differ, both this stream (July and October), and only for brook trout. Every size band of every kept
  row equals the most the rules let be kept.
- The stream's real catch limits are a fixture, `t1717_regions_4_8.json`.

A second reviewer found no fault. One note, on no card today: a steelhead taken out of a region's limit by a raised limit, on a
stream whose other region has its own limit, would be named in `except` without the shared count line.

## Not checked
A real data build (cloud). The next one runs the card check over all rows.
