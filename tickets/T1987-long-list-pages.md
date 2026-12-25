# T1987 — The website can be built again: a very long list has a page per letter

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1987 | A very long list on the website has a page per letter | IN PROGRESS | — | the pull request |

Release: this release
Affects: web app

Source: bug hunt round 87, findings r87-outside-1 and r87-outside-4. Both came with T1920 (#1320), which gave the lists every name.

## What was wrong
- The website could not be built from main with the real data: "/region/7/trout is 35704 B gzip, over 30720". The build stops on any such
  problem. Region 7 has 3,176 names, Region 6 has 3,086 and was over the limit too. The tests use few waters and could not see it.
- Region 4 has no water with a steelhead rule, so its steelhead page is gone. Google knows the address, and it would have said "Page not found".

## Owner
- [x] 2026-12-24 — "yes" on r45-website-2 (T1920): a list holds every name. That stays.

## What it does now
- A topic's list with more than 2,000 names (`LIST_SPLIT_AT`) shows only its letters, and each opens a page of its own
  (`/region/7/trout/waters-a`), as a region's own waters already do. A shorter list is as it was.
- The page limit (30 KB) is not changed.
- A region's list with no water sends its address to the region's page.
- A test holds 2,000 names of the usual length under the limit.

## Checked
The whole site's pages but the water panes, built with the real data of staging (r-82fc4a03690c, 20,672 pages): no problem, where main had
one. The largest list is 21,972 B gzip. `/region/4/steelhead` goes to `/region/4`. The site tests pass.
