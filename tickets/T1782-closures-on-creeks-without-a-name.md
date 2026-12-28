# T1782 — A creek without a name shows its river's "including tributaries" notice

Status: IN PROGRESS — the first step is merged (df4b9ac32, PR 1206); the creeks it misses are left

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1782 | A creek without a name shows its river's "including tributaries" notice | IN PROGRESS | df4b9ac32 | the creeks this first step misses (below) |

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

## Not covered yet (the second step: publish the list of creeks per notice)
- The other 258 pieces of those three run through a named lake before the river.
- 86 creeks straight into the Granby: that notice is linked to its named tributaries only, never to the Granby itself.

## Mac
- [ ] In the next phone pass, date August 10, 2026: tap a creek without a name that runs into the Similkameen in Region 8. The notice shows.
