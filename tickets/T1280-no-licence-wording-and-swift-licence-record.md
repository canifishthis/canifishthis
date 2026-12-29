# T1280 — "No document listed" where no licence is needed; the Swift River's main line lacks its licence record

Status: OPEN — traced 2026-12-29 (## Trace): the Swift River has its record; the "no licence needed" half waits for the owner's yes

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1280 | "No document listed" where no licence is needed; the Swift River's main line lacks its licence record | OPEN | — | the owner's yes to the fix under ## Trace, then build it with a second review |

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

Depends: none. Size: S. Owner: the yes under ## Owner.

## Trace (2026-12-29, on staging's r-afcbbb3fdac8)
- Item 2 is no longer so: both parts of the Swift River's main line (`gnis:2728`) carry the Yukon licence as an alternative, as its
  tributaries do. Read per part, not section by section.
- Item 1 is real. `documents()` in `pipeline/deliver/answers/licence.py` says a licence is needed as soon as ANY of the ways to be
  licensed needs one, so an angler whom the first way already frees (status First Nations, for one) is not told "No licence needed to
  fish here": the app shows no such line at all. "No document listed" is the audit tool's word (`answers_diff.py`), not the app's.
- 6 of the 60 profiles (1, 6, 21, 26, 41, 46), on the seven border waters with a Yukon licence as an alternative: Swift, Rancheria, Morley,
  Bennett, Laidlaw, Tagish and Teslin. No answer on open, closed or limits reads it.
- The fix: a licence is needed only where no way is already met. Existing words, a data build, a second review.

## Owner
- [ ] 2026-12-29 — Fix it for rc 4: an angler who needs no licence reads "No licence needed to fish here" on the seven border waters too? Default: yes.
