# T1280 — "No document listed" where no licence is needed; the Swift River's main line lacks its licence record

Status: OPEN — not started; whether it fits 0.10.0 is the open question below

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1280 | "No document listed" where no licence is needed; the Swift River's main line lacks its licence record | OPEN | — | trace the composer wording and the six profiles; decide small fix (0.10.0) or more |

Release: this release
Affects: data, both apps

Source: finish-up chat (T1240 lane), 2026-11-28, found while measuring T1240 build B (`night-notes-2026-11-28-finish-up/T1240/REPORT.md`, item 4). Both are pre-existing; neither is caused by T1240 or T1279.

## What is known

1. For 6 of the 60 licence profiles that need no B.C. licence (e.g. status First Nations, guided), the licence line on
   the Rancheria River's tributaries reads "no document listed" where it should say no licence is needed. It ships
   today. The Rancheria tributaries show 10 none-needed profiles of 60, elsewhere 16. The report reads this as the
   composer's reading of an alternative record (the `yukon_licence` record is an alternative to the basic licence).
2. The Swift River's main line lacks the record "B.C. and Yukon angling licences are valid on all parts of the Swift
   River including tributary streams but not lakes" (`yukon_licence`) that its tributaries carry; its basin extent
   misses it.

## Not yet traced

- Where in the composer the "no document listed" wording comes from.
- Which six profiles, by name (only "e.g. status First Nations, guided" is known).
- Whether fixing it changes any answer (open / closed, limits), or only wording; the licence never affects open /
  closed (licensing-rewrite decision), to be confirmed on the build.
- Whether other waters with an alternative licence record read the same way beyond the Rancheria tributaries.

## Open question

Is it a small wording / record fix with no answer change (then it may go in 0.10.0), or more (a composer change,
or a new extent for the Swift record)? Decide after the trace; default: not in 0.10.0 unless the trace shows no answer
changes.

## Acceptance

An angler who needs no licence reads "no licence needed" on the Rancheria tributaries and wherever the same
alternative record applies; the Swift River main line carries its record; an answers diff shows exactly which lines
changed (none in open / closed or limits).

Depends: none. Size: S. Owner: none.
