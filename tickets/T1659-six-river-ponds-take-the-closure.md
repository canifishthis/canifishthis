# T1659 — Six small ponds on closed rivers are closed with the river

Status: OPEN — ruled on 2026-11-11 (T679 D1), the build skips these six.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1659 | Six small ponds on closed rivers are closed with the river | OPEN | — | the six polygon ids, the fold, the full atlas and release build, the binding diff, a PR (W69 second review: it changes angler answers) |

Release: next release
Affects: data

Owner 2026-11-11, as T679 records it: "D1 (#5, Q154) - ANSWERED: yes, river for both." Whole-river rules and "in streams" rules both
apply on a river's unnamed widening pond. RULINGS E27 keeps a real lake a lake.
Pulled into the next release's one data build on 2026-12-22. The coordinating chat picked this item, not the owner, and he can take it out.

## Why
The river is closed above and below each pond, but the pond answers as an ordinary lake (release `r-82fc4a03690c`).

| pond | place | river, metres | book (PDF page) | app |
|---|---|---|---|---|
| Bridge River, 0.46 ha | 50.78745, -122.21910 | 77 | 31: "No Fishing from Terzaghi Dam to Yalakom River" | keep 5, all year |
| Mohun Creek, 0.19 ha | 50.12177, -125.46886 | 66 | 19: "No Fishing from Menzies Bay logging mainline bridge crossing to Morton Lake" | keep 4, all year |
| Fergus Creek, 0.03 and 0.09 ha | 49.01481, -122.75524 and 49.01584, -122.75314 | 17 and 49 | 25: "No Fishing" | keep 4, all year |
| Watch Creek, 0.03 and 0.11 ha | 51.47792, -121.01412 and 51.47799, -121.01346 | 22 and 49 | 53: "No Fishing Mar 1-May 31" | keep 5 on April 15 |

Which size goes with which of the two Fergus and Watch places was not checked.

## Cause
T153 lists these waters as ponds "entered by a side channel", which its test never takes. `registry.flowing.fold_widening_ponds` asks
the same kind of question and leaves them too. Nobody asked the owner about that exception.

## The change
Make the fold take these six. Two ways, choose after counting:
1. Let the fold accept a pond on the river's own line that a side channel enters. Count every pond this moves in the province first.
2. If it moves more than ponds like these, list the six by hand: today `waters/pond_calls.json` can only say `lake`; add a `river` call.

## Not the same as the October list
`waters/slough_page_calls.json` holds 135 ponds the owner marked "stream", and no build step reads it. 42 of them still answer as lakes
(PR 1157). None of the six is on a river in that 42, so reading the list would not fix the six, and naming the six does not fix the 42.
Way 2 would give both one place to live. Way 1 may catch some of the 42; that is not measured. The 42 are NOT in this ticket: the owner
is asked about them on his findings page.

## Done when
- A test pins one pond of each river as closed with its river, and a real lake on a river as still a lake.
- The binding diff lists every pond that moved, by river. Any pond beyond the six goes to the owner before it ships.
