# T1670 — Words that say "today" when another day is picked

Status: IN PROGRESS — built; the new words wait for Dawson's answer

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1670 | Words that say "today" when another day is picked | IN PROGRESS | — | Dawson's answer on the new words |

Release: next release
Affects: both apps

Source: the bug hunt of 2026-12-22, refs r4-appread-2, r5-again-2 and core-regs-5. Dawson answered yes to all three.

## What happened
In December an angler picks August 1. The answer on the page is the August 1 answer, but fixed words still said "today": "Here,
today" on a fish's Sources, "Open today" on the Salmon card, "applies today" on the bait and stamp lines, "Not used today" in How
this was decided. No answer was wrong for the picked day.

## What was built
- One place says the day: `packages/core/src/dayWords.ts`. Words carry a `{day}` slot. `sayDay` fills it once for the whole page
  and its sheets with `dayPhrase`: "today", or "on Aug 1".
- "Today's answer: …" is now "The answer today: …", so the same words work for every day. This changes what today's page says.
- Python's stored tag "Not used today" is turned into the same slot in `regs/flow.ts`; no data build is needed.
- Words about the angler's own day keep "today": "Fished elsewhere today?".
- `tools/page-day.release.test.ts` reads whole pages for picked days: no slot left, and no "today" on a picked day.

## Owner
- [x] 2026-12-22 — Is "Here, today" over another day's answer a bug (r4-appread-2)? → "Should have date be defined one place that
  propogates through all words in all pages like this" (2026-12-22)
- [ ] 2026-12-22 — Are the words "on Aug 1" and "The answer today: …" right? Pictures are on the findings page.
