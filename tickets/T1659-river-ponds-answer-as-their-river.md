# T1659 — River ponds answer as their river: six on closed rivers, and the 42 he marked

Status: OPEN — the six ruled on 2026-11-11 (T679 D1), the 42 on 2026-12-22; the build skips them all.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1659 | River ponds answer as their river: six on closed rivers, and the 42 he marked | OPEN | — | the polygon ids, the fold, the full atlas and release build, the binding diff, a PR (W69 second review: it changes angler answers) |

Release: this release
Affects: data

Owner 2026-11-11, as T679 records it: "D1 (#5, Q154) - ANSWERED: yes, river for both." Whole-river rules and "in streams" rules both
apply on a river's unnamed widening pond. RULINGS E27 keeps a real lake a lake.
Owner 2026-12-22, a tap on his findings page, q-answers-17, "Build your "stream" marks for these 42 as they are?": **"Yes, build them"**.
The card told him that some marks were about a second apart and that a second look was fair.
Pulled into the next release's one data build on 2026-12-22. The coordinating chat picked this item, not the owner, and he can take it out.

## Why: the six
The river is closed above and below each pond, but the pond answers as an ordinary lake (release `r-82fc4a03690c`).

| pond | place | river, metres | book (PDF page) | app |
|---|---|---|---|---|
| Bridge River, 0.46 ha | 50.78745, -122.21910 | 77 | 31: "No Fishing from Terzaghi Dam to Yalakom River" | keep 5, all year |
| Mohun Creek, 0.19 ha | 50.12177, -125.46886 | 66 | 19: "No Fishing from Menzies Bay logging mainline bridge crossing to Morton Lake" | keep 4, all year |
| Fergus Creek, 0.03 and 0.09 ha | 49.01481, -122.75524 and 49.01584, -122.75314 | 17 and 49 | 25: "No Fishing" | keep 4, all year |
| Watch Creek, 0.03 and 0.11 ha | 51.47792, -121.01412 and 51.47799, -121.01346 | 22 and 49 | 53: "No Fishing Mar 1-May 31" | keep 5 on April 15 |

Which size goes with which of the two Fergus and Watch places was not checked.

## Why: the 42
`waters/slough_page_calls.json` holds 135 ponds he marked "stream" on October 23 and 24, and no build step reads it. 42 still answer as
lakes, and 12 of those read open while their river is closed: `329292019` Serpentine, `329463503` Chuckwalla, `329591533` Bell-Irving,
`329066828` Bulkley, `329411266` Nakina, `329218090` West Kettle, `329124013` Elk, `329183728` Heakamie, `329461544` Mission Slough,
`329652477` Raft, `329576082` Eve, `329187283` Moffat Creek. The other 30 are too loose (PR 1157, third-round.md).

## Cause
The six: T153 lists these waters as ponds "entered by a side channel", which its test never takes, and
`registry.flowing.fold_widening_ponds` leaves them too. Nobody asked the owner about that exception. The 42: his marks are never read.
None of the six is on a river in the 42, so neither list covers the other.

## The change
One place for both. `waters/pond_calls.json` can only say `lake` today: add a `river` call that names the water the pond belongs to, and
let the fold take those ponds. Write the six and the 42 there, each with the owner's words.
- Get the 42 by rule, not by hand: every "stream" mark whose polygon is still a lake in the build, less the two below.
- Leave out the Seton Canal piece (`329506580`) and "Ewen" (5.2 ha). They are about 150 m from any stream line and he has not answered
  q-answers-18 yet. The eleven "not a stream" marks (q-answers-19) are also still a question.
- Do not widen the fold's own test to ponds that a side channel enters: that would move ponds nobody has looked at.

## Done when
- A test pins one pond of each of the four rivers, and the Serpentine's, as closed with its river, and a real lake as still a lake.
- A "river" call whose pond or water is missing stops the build.
- The binding diff lists every pond that moved: 48 and no other. This needs the full atlas build.
