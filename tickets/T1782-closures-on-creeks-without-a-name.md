# T1782 — A creek without a name shows its river's "including tributaries" notice

Status: IN PROGRESS — the first step is merged (df4b9ac32, PR 1206); the second is in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1782 | A creek without a name shows its river's "including tributaries" notice | IN PROGRESS | df4b9ac32 | a look on a phone; the two cases under Left |

Release: next release
Affects: both apps

Source: the bug hunt of 2026-12-22 (r8-notices-1). Owner 2026-12-22: yes, this is a bug, with no note.

## What was wrong
The Province closed the Similkameen "July 30 to September 15, including tributaries". A creek with a name showed that notice. A creek
without one ("Unnamed stream, Tributary of Similkameen River") said Open and showed nothing.

## What changes
The creek's page shows the notices of the named water it runs into, when the notice says "including tributaries" (or is titled "…’s
Tributaries"), in the notice's own region (T623), where the creek meets the stretch it covers. Streams only (RULINGS T1). The
answer stays the book's (T1167).

Counted on the staging release, pieces of creek the flow lines can trace: Similkameen 2,463 of 2,587, Salmon River 407 of 440,
Bessette Creek 420 of 521.

## Second step (2026-12-29), in the app: no published list needed
- A creek that runs into a named lake first (258 pieces of those three) goes on to the river the lake drains to (`downstreamWaters`; owner
  2026-12-27: "lakes shouldnt block tributaries"). Only for a notice on the whole river: a stretch may end at that very lake ("downstream of
  Y Dam"), and then its creeks are not on it.
- 86 creeks straight into the Granby: its notice is titled "Granby River’s Tributaries" and names the named ones only, so the title
  is read against the river's name (`inSeasonTributariesOf`).

Counted over every piece of staging's release r-a3380d2263b8: 386 more creek pieces have their notice (Similkameen 144, Bessette 114, Granby 93,
Salmon River 35), none lost one.

## Left
- A creek behind a lake on a notice about a stretch of the river (none on staging today).
- A NAMED creek above a river's head lake gets no link from the pipeline (`points.py` walks without `climb_from`), while a nameless one now
  shows the notice.

## Mac
- [ ] In the next phone pass, date August 10, 2026: tap a creek without a name that runs straight into the Granby: its notice shows.
- [ ] In the next phone pass, date August 10, 2026: tap a creek without a name that runs into the Similkameen in Region 8. The notice shows.
