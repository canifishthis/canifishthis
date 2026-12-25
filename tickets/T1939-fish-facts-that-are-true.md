# T1939 — Facts: runs reach the sea, no made-up dates, released fish left out, falls by their name, camping only in the park

Status: IN PROGRESS — built, its pull request is next, then the 1.1.0 data build and one new run feed

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1939 | Facts: runs reach the sea, no made-up dates, released fish left out, falls by their name, camping only in the park | IN PROGRESS | — | the pull request, a new fetch of the fish records, the data build, one new run feed |

Release: this release
Affects: both apps

Source: the bug hunt, round 51 (r51-facts-1 to -5).

## What was wrong, and what changes
1. **No steelhead run at the river's mouth** (r51-facts-3). The run base dropped every section that the map tiles do not draw, and tidal pieces are
   not drawn (T166). So the lowest part of the Fraser, Skeena, Pitt, Somass, Nanaimo and Campbell had no run. `runtiming/feed/base.py`: a tidal
   section takes the place of the nearest drawn section above it, and is marked (`td`). `bind.py`: runs pass it; no run spawns there and no DFO survey binds it. A base from before is made again.
2. **"1995" that is no year** (r51-facts-1). 9,869 records have the date 1995-01-01, the day the old paper files were typed in. 8,771 of them name no
   year; 487 name 1995. The date now says "no year known" (`species.py`, `NO_DATE`). January 1 of 1993 (3,288) and 1994 (3,725) name reports of
   their own time, so they stay. A true report of January 1, 1995 loses its year.
3. **Released fish** (r51-facts-2). A record whose only paper is a list of released fish is not a fish somebody saw. `SOURCE_REF` is now fetched
   and read (`is_release`); a record with one other paper stays. **An older fetch lacks that column, and the build stops and says how to fetch.**
4. **Camping** (r51-facts-4). `park_camping` is now true (in the park), false (only near it) or empty. In = 1 % of a lake, or 100 m of a stream (our
   numbers). Near says "Near a BC Park with camping". Buntzen Lake loses the line: Indian Arm Park's camping is on the sea side.
5. **Falls called rapids** (r51-facts-5). An obstacle is what its own name says (23 named falls were typed "Rapids"; Goat River Rapids and
   White Mud Rapids were typed "Falls", so it works both ways). "Pool, Falls of the" reads "Falls of the Pool".

## Not the same as his card
The card said "Near Indian Arm Park, which has camping". The park's name cannot come in 1.1.0: the live app 1.0.0 refuses a facts file with a new
column. `false` it can read, and it then says nothing. The name can come once 1.0.0 is no longer served.

## Before and after the data build (the Mac)
- Before: `python data/fetch_data.py --layers fish_observations` (the new column).
- After, with the run feed made again (`feeds-runtiming`): line 32 of `tickets/T1600-files/cloud-mac-checks.md`.

## Checked
- `pipeline/tests/test_t1939_runs_reach_the_sea.py`, `test_water_facts_{access,barriers,species}.py`, `infoCard.test.ts`.
- Counts are from the Province's open fish records, December 24. Not checked here: the real build.

## Owner
- [x] 2026-12-25 — The five facts bugs of round 51: "Yes, fix all 5".
- [ ] 2026-12-25 — The words "Near a BC Park with camping" (the card had the park's name).
