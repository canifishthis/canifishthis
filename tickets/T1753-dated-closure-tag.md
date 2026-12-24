# T1753 — A closure with dates put a red "Closed: Hamber Park" on a river that is open

Status: IN PROGRESS — built; waits for review and the Mac's data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1753 | A red "Closed: Hamber Park" on open days | IN PROGRESS | — | review, the Mac's data build, merge |

Release: this release
Affects: data

Source: bug hunt, ref `r12-contradict-5`. Wood River in Hamber Park: "No Fishing within Hamber Provincial Park, Sept 1-Nov 30" (Region 4). On
July 18 the page says "Open" and the part has a red tag "Closed: Hamber Park".

## Cause
`answers/place/facts.py` gave an area `binds: "closes"` for any full closure on the part, also one with dates. The app draws `closes` as the red
tag and never looks at the day.

## Fix
`closes` only for a full closure of the whole year (`rule.when_` empty). One with dates, weekdays or hours is `rules`, which the app already
says as "Hamber Park rules". No app change. On the staging release of December, 1 of the 368 "Closed" tags changes, the Wood River's.

## Mac check
The answers diff: `binds` changes on the Wood River in Hamber Park alone. On its page on July 18 the tag reads "Hamber Park rules".

## Owner
- [x] 2026-12-23 — Is this a bug (`isbug-r12-contradict-5`; suggested: the tag "Hamber Park rules")? → yes, with the note "not sure what is
  happening here" (findings page, 2026-12-23). Explained to him in the thread.
