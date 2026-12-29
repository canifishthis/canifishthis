# T2095 — Old in-season changes get a warning near the top of the page

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2095 | Old in-season changes get a warning near the top of the page | OPEN | — | pictures of 2-4 options, then the owner picks |

Release: this release
Affects: both apps

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-inseason-old on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).
- [ ] 2026-12-28 — which look and which words? 2 to 4 options as real screenshots come first (AGENTS 34d).

## What was wrong
- Old in-season changes show no warning box on a water’s page. The phone has had no signal for 14 days. A water’s page looks normal, and
  only a small line at the bottom says “in-season 14d ago, likely out of date”. A closure from last week is missing with no clear word.
  DFO’s closures of the same age do get a warning box.

## Work
- Use the box and the limit of 30 hours that DFO’s closures have. You see the new sentence as a picture first.

## Acceptance
- A test that fails today and pins this: The page says near the top that a change or a closure may be missing, with the date the changes
  were last read.

Size: S.
