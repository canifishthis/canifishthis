# T1877 — A limit that ends says its last day

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1877 | A limit that ends says its last day | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: bug hunt round 41, `r41-eyes-3` (2026-12-24), live.

## The bug
On July 1 the Upper West Arm of Kootenay Lake said "Kokanee 5 a day". From July 3 every kokanee must go back, and the page
did not say it. Trout lines do: "until Sep 14, then release". Moyie Lake's burbot (until February 13) and Wood Lake's
kokanee (until August 31, then closed) were the same.

## Built
- `others.ts` `untilOf`: the last day of the limit in the trout lines' words, "until Jul 2, then release". It stands under the
  name in the list and right under the answer at the top of the fish's page. The website prints it too.
- It reads the row's stored year. So it is on every fish of the list, also grayling and walleye with a spring release.
- Not said: a limit that runs all year; a limit that ends only because the whole water closes (the bar at the top says that
  day); a weekday row (its own line tells it).
- No data build is needed.

## Owner
- [x] 2026-12-24 — r41-eyes-3: yes. The words on his card: “until Jul 2, then release”, in the list and at the top of the
  fish page.
