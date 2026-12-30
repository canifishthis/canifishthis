# T1280 — "No document listed" where no licence is needed; the Swift River's main line lacks its licence record

Status: PARTIAL (left (Claude): rc 4's data build and its answers diff, under ## Built) — built (688e8b826); the Swift River has its record already

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1280 | "No document listed" where no licence is needed; the Swift River's main line lacks its licence record | PARTIAL | 688e8b826 | left (Claude): rc 4's data build and its answers diff |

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
- [x] 2026-12-29 — Fix it for rc 4: an angler who needs no licence reads "No licence needed to fish here" on the seven border waters too? → "Fix it for rc 4" (2026-12-29)

## Built (2026-12-29, 688e8b826)
- `documents()`: a requirement whose first way holds only documents an exemption frees is met, whatever another way asks for. A way that also asks
  for an adult beside the angler, or for a licence as an adult, is still a need.
- Measured on staging's data (r-afcbbb3fdac8), from the ways each stored answer lists: the old rule gives all 623 stored answers back; the new one changes
  6 of the 60 profiles, all status First Nations and 16 or older, on 27 named waters: the seven border waters and their side creeks
  (Swift, Logjam, Screw, Smart and others). None of them has a document to buy.
- No angler sees it yet: the app asks age and where one lives, never status (`tap.ts`, `profileIndex`), so none of the six profiles is ever drawn.
  Only the stored answers are right now. The card the owner answered said people would see the line; that was wrong, and they were told on 2026-12-29.
  A choice of status in the app is new UI, theirs to ask for.
- Second review 2026-12-29: safe to merge; nobody is newly told "no licence" wrongly. The exemption is the book's (p.6, non-tidal waters).
- On the Mac: the answers diff of rc 4's build shows only these licence lines from this ticket. Nothing to look at in the app.
