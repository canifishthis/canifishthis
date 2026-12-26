# T2015 — The list of fish says "release the fish"

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2015 | The list of fish says "release the fish" | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt round 107, r107-translate-5 (a question, not counted as a bug), q-words-140.

## Why
A visitor lets the browser translate the website. The lone word "release" becomes "publish" in Chinese and "version" in French, so the visitor
does not see that the fish must go back.

## Built
- "Kokanee: release the fish" in "Species and limits", and the same for "Trout and char" where every trout must go back (`WORDS.ROW_RELEASE`).
- The trout word comes from the data ("release"); the app says its own there (`regs/trout.ts`; `docs/design/trout-table-contract.md` 2.12). So the
  next data build changes nothing here.

## Tried on our own page, with Google's page translator
| words | wrong in | right in |
|---|---|---|
| release it | Chinese (both kinds), German | Korean, French, Spanish, Vietnamese, Punjabi |
| release the fish | none | all of them |

The page then ran at 390 px in Chinese and German, and at 320 px in English: a long name ("White sturgeon") takes a second line.

## Not changed
- "Release" over a group of fish, "until Jul 2, then release", and the small "release ⓘ" and "closed ⓘ" under the list. They can still be
  translated wrongly. "Bass", "Gear" and "Open" too: the card said they stay as they are for now.
- Not checked: a real phone, larger text.

## Owner
- [x] 2026-12-26 — q-words-140, on the findings page: a, "release it".
- [x] 2026-12-26 — asked again, because "release it" still became "publish it" in Chinese: "Use “release the fish” instead of the “release it” you
  picked?" He chose "“release the fish”".
