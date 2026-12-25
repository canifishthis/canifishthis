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
- Where a release or a closure speaks for the fish that day, a quota beside it keeps none. The page's rows already read it so
  (`rows.eval_sp`), and the licence line now asks the same question.
- A closure of one spot or shore ("within 23 m of any fishway") does not answer for the water. A day with a quota and no release
  keeps the line.
- The words about adult chinook stay: DFO sets chinook.

## Measured on staging release r-82fc4a03690c
The old and the new rule were run on its stored verdicts, and every line was held against the page's own answer for the fish.
- Hatchery steelhead goes from 2,579 of 6,999 parts that name it, and the Shuswap rainbow from Little River.
- No line goes where the page lets anyone keep the fish on any day of the year.
- Shamrock, Kilgard, Marshall and Buckley Creeks keep a line they should not have: there a size limit ("Trout/char 20-30 cm"), not a
  release, lets nobody keep a steelhead. That is T1978.

## Checked
- Tests in `test_answers_ur6.py`. The mini release is cut again.
- Second-agent review, one round. It found two faults in the first version, both mended: any spot closure counted as a release, and
  Little River was missed.
- Not checked: the real build. What to look at after it: `/mnt/project-files/bug-fixes/T1974-mac-check.md`.

## Owner
- [x] 2026-12-25 — isbug-rules-steelhead-1: yes, it is a bug. It comes with the next data build.
