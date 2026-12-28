# T1976 — "Access information could not load" has a Try again and asks again by itself

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1976 | "Access information could not load" has a Try again and asks again by itself | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: findings page, `isbug-r81-twin-5` (bug hunt round 81).

## The bug
On a weak line the land file is lost once. The page says "Access information could not load." for good, with "Open" and a trout limit under it, also on
Coquitlam Lake, where the public may not go. The rules, the facts and the runs beside it all ask again.

## Built
- `useAccessNotices` (`packages/ui/src/regs.ts`) asks again by itself after 15 seconds, then less often (`useRetried`, T1748), and when the device comes
  back online. The line stays until the answer is in.
- "Try again" stands beside the line, on the Rules page and on the other views of the water. Same words and look as the page's other parts.
- A file that is here but holds no row for the water is a fault of the release. Asking again would say the same, so that line has no "Try again".

## Owner
- [x] 2026-12-25 — isbug-r81-twin-5: yes to "the same “Try again” as the other parts of the page, and asks again by itself".
