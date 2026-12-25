# T1974 — The paper licence line names steelhead only where one may be kept

Status: IN PROGRESS — built on the data branch, waits for the Mac's data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1974 | The paper licence line names steelhead only where one may be kept | IN PROGRESS | — | the Mac's data build |

Release: this release
Affects: data

Source: findings page, `isbug-rules-steelhead-1`, found with T1970.

## The bug
On the Dean River the Licence tab says "Keep an adult chinook or hatchery steelhead? Carry your paper licence". No steelhead may be kept
there. RULINGS P45 already says the line names only a fish that may be kept on some day. But the province's "10 hatchery steelhead a
licence year" is written for every stream, and it speaks beside "Release all steelhead". That count was read as a limit that keeps a fish.

## Built (`display/builders.py`, `record_kept`)
- A count for a year or for possession, beside a release or a closure of the same fish, is no keeping limit that day. A daily limit is
  read as before. A day with the count and no release keeps the line (Shuswap Lake).
- The words about adult chinook stay: DFO sets chinook.

## Measured on staging release r-82fc4a03690c (20,957 parts, read through the app's data layer)
- 2,506 parts name a hatchery steelhead that no day of the year lets you keep, and Little River names the Shuswap rainbow so.
- On all but three of them an outright release or closure with no condition stands on every such day, so the line loses the fish.
- Shamrock, Kilgard and Marshall Creeks keep the old line: a daily "2 hatchery steelhead" stands there beside "Trout/char 20-30 cm".

## Checked
- Tests in `test_answers_ur6.py`. The mini release is cut again: one part of it changes, and nothing else.
- Not checked: the real build. What to look at after it: `/mnt/project-files/bug-fixes/T1974-mac-check.md`.

## Owner
- [x] 2026-12-25 — isbug-rules-steelhead-1: yes, it is a bug. It comes with the next data build.
