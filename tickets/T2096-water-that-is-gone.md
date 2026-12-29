# T2096 — A link to a water that is gone says so

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2096 | A link to a water that is gone says so | OPEN | — | pictures of 2-4 options, then the owner picks |

Release: this release
Affects: both apps

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-gone-water on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).
- [ ] 2026-12-28 — which look and which words? 2 to 4 options as real screenshots come first (AGENTS 34d).

## What was wrong
- A link to a water that is gone opens a page that says to try again. If a link names a water that is no longer in the app’s data, the page
  has no name. It says “No such water in this bundle.”, and other tabs offer “Try again”, which can never work.

## Work
- One plain page instead of all the tabs. You see its words first.

## Acceptance
- A test that fails today and pins this: The app says in plain words that it does not have this water, and offers search and the map.

Size: S.
