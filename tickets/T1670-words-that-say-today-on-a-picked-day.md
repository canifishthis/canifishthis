# T1670 — Words that say "today" when another day is picked

Status: IN PROGRESS — built, and Dawson chose the words; waits to merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1670 | Words that say "today" when another day is picked | IN PROGRESS | — | the merge of PR 1197 |

Release: this release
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
- A stored line's "today" ("Not used today", "after keeping 2, stop fishing this river today") is the page's day too: `sayPageDay`.
  No data build is needed.
- The Salmon card's "Check DFO today" is "Check DFO": "Check DFO on Aug 1" would read as "wait until August 1".
- `tools/page-day.release.test.ts` reads whole pages for picked days: no slot left, and no "today" on a picked day.

## Owner
- [x] 2026-12-22 — Is "Here, today" over another day's answer a bug (r4-appread-2)? → "Should have date be defined one place that
  propogates through all words in all pages like this" (2026-12-22)
- [x] 2026-12-22 — Which words should the page use when another day is picked? → "A: Name the day everywhere: “Here, on Aug 1”,
  “applies on May 15”, “Fished elsewhere on Aug 1?”" (option picked on the findings page, 2026-12-22). The question also named
  the two words that change on today's page: "The answer today" and "Check DFO".
