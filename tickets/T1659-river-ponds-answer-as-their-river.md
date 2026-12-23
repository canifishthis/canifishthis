# T1659 — River ponds answer as their river: six on closed rivers, and the 42 he marked

Status: IN PROGRESS — the Terzaghi pool and the 42 are written, in a pull request that waits for the data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1659 | River ponds answer as their river: six on closed rivers, and the 42 he marked | IN PROGRESS | — | the full atlas and release build on the Mac, the binding diff (43 ponds), the merge; his answer on the other five |

Release: this release
Affects: data

Owner 2026-11-11, as T679 records it: "D1 (#5, Q154) - ANSWERED: yes, river for both." Whole-river rules and "in streams" rules both
apply on a river's unnamed widening pond. RULINGS E27 keeps a real lake a lake.
Owner 2026-12-22, a tap on his findings page, q-answers-17, "Build your "stream" marks for these 42 as they are?": **"Yes, build them"**.
The card told him that some marks were about a second apart and that a second look was fair.
Owner 2026-12-22, the pool below Terzaghi Dam (bug hunt r9-unnamed-2): first "not sure", verbatim: "Hard to tell real lake vs pool here"; then, to our
suggestion that it is a bug: "Okay to your decisions on the 2 things I was unsure of". It covers that one pool.
Pulled into the next release's one data build on 2026-12-22. The coordinating chat picked this item, not the owner, and he can take it out.

## Why: the six
The river is closed above and below each pond, but the pond answers as an ordinary lake (release `r-82fc4a03690c`).

| pond | place | river, metres | book (PDF page) | app |
|---|---|---|---|---|
| Bridge River, 0.49 ha | 50.78745, -122.21910 | 77 | 31: "No Fishing from Terzaghi Dam to Yalakom River" | keep 5, all year |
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
`waters/pond_calls.json` takes a `river` call that names the river (`item`). `registry.flowing.fold_river_calls` joins each such pond to its
river after the widening fold, whose own test is unchanged. 43 rows, each with his words: the Terzaghi pool (`329506314`) and the 42.
- The 42 came by rule: of his 135 "stream" marks, 47 still read as lakes on the staging release. Left out: Ewen `329291987` and Seton Canal
  `329506580` (q-answers-18, not answered), `329292125` (part of Hatzic Lake), and Cheewhat `329504783` and Nicola `329316355` (not in the 42 he was asked about).
- All 43 touch the river named. 35 flow straight into it by the release's flow pointers; the other 8 have no pointers there.
- A call that cannot be done stops the build and names every such pond; a small build (`--bbox`, `--gnis`) lists the ones outside its box.
  A pond with a cut on its edge is left and printed. A pond that spans a cut would stop the build later (`straddle_gate`); on the
  staging release each of the 43 touches one part of its river only, so none should.

## Owner
- [ ] 2026-12-22 — The other five of the six (Mohun Creek, two on Fergus Creek, two on Watch Creek): the river too? T679 D1 says "yes, river for
  both" for ponds the main flow runs through; a side channel enters these. Goes to the findings page. Default: leave them as they are.

## Mac
- [ ] In the next data build: `river_call_report.json` says 43 ponds, 0 held. The binding diff lists those 43 and no other pond.
- [ ] The pool below Terzaghi Dam (50.7875, -122.2191) says closed all year, and Carpenter Lake above it does not change.
