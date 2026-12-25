# T1970 — Creeks with no name also say "Carry your paper licence and record it right away"

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1970 | Creeks with no name also say "Carry your paper licence and record it right away" | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: findings page, `isbug-r76-hand-1` (bug hunt round 76).

## The bug
A side creek of the Kispiox River lets you keep a hatchery steelhead, but its Licence tab did not say to carry the paper licence. The
Kispiox itself says it. The line was read from the named part's own facts (`paper_licence`), which a creek with no name does not have.

## Built
- `sectionPaperRules` in core `regs/licence.ts`: for a creek with no name, the record duties of its rule set, kept where the fish may be
  kept on some day of the year (RULINGS P45). Adult chinook has no limit in the book, so its duty stays. No new words, no data build.
- Named waters read the stored fact as before.
- `tools/unnamed-paper-licence.release.test.ts` asks every part of the mini release twice, with and without its name: same line.

## Found while building, not changed here
On 34 of the 214 parts of the older fixture release the named water's stored fact still names a fish nobody may keep there (hatchery
steelhead on the Dean and the Thompson; 1 part a rainbow trout). The province's "10 a year" steelhead limit counts as a keeping rule there
(`record_kept`), though the region releases all steelhead. A creek with no name does not copy this. Sent to the findings page.

## Owner
- [x] 2026-12-25 — isbug-r76-hand-1: yes, it is a bug ("Use the same line for creeks with no name. No new words.").
