# T1659 — River ponds answer as their river: six on closed rivers, and the 42 he marked

Status: IN PROGRESS — 144 waters are written, in a pull request that waits for the data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1659 | River ponds answer as their river: six on closed rivers, and the 42 he marked | IN PROGRESS | — | the full atlas and release build on the Mac, the binding diff (144 waters, the Kootenay Canal shown to him first), the merge; the Seton Canal piece |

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

On the government map: Fergus 0.04 ha (49.0148) and 0.10 ha (49.0158); Watch 0.04 ha (51.4779) and 0.13 ha (51.4780).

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
river after the widening fold, whose own test is unchanged. 144 rows, each with his words: the Terzaghi pool (`329506314`), the 42,
and from the night of 2026-12-22 the other five of the six, the 14 small ponds of q-bugs-5 and "Ewen" (`329291987`, on the line of Ewen Slough),
5 of the 17 big ponds (South Nanaimo, Treaty, Nordic, both on Clode Creek) and the 75 on side channels.
- Ewen Slough is tidal in whole (his ruling, T678), so "Ewen" turns tidal too.
- 8 of the 14 are on creeks known only by a found name (Bevan, Outrigger, Round, Skullhead, Teacher's). Such a creek is an item only after
  `add_mined_names`, so its ponds (`item` `blk:…`) join there, in a second call.
- The 99 new ones were found on the government map (FWA) from their coordinates. Each touches the item named, and one part of it only.
- The Kootenay Canal (`329246329`, 49.9 ha, not a pond: a power canal from Kootenay Lake to the river) is the 144th. On the staging release its outlet
  line lies in the Kootenay River's stretch from Brilliant Dam to Corra Linn Dam, and in no other stretch. Its top end is on Kootenay Lake.
- South Nanaimo and Nordic may be held: a gauge cut may stand on the edge, and joining would drop that cut. The build prints it. Then it needs a fix.
  They were held, and the two cards of January 2 showed them open: fixed in T2216, where such a call stops the build.
- The 42 came by rule: of his 135 "stream" marks, 47 still read as lakes on the staging release. Left out then: Ewen (joined
  now) and Seton Canal `329506580`: a stream by q-answers-18, but it touches no stream line, so a `river` call cannot join it. Also `329292125` (part of Hatzic Lake), and Cheewhat `329504783` and Nicola `329316355` (not in the 42 he was asked about).
- All of the first 43 touch the river named. 35 flow straight into it by the release's flow pointers; the other 8 have no pointers there.
- A call that cannot be done stops the build and names every such pond; a small build (`--bbox`, `--gnis`) lists the ones outside its box.
  A pond with a cut on its edge is left and printed. A pond that spans a cut would stop the build later (`straddle_gate`); on the
  staging release each of the first 43 touches one part of its river only, so none should.

## Owner
- [x] 2026-12-22 — "Do the other five ponds follow the river, as the pool below Terzaghi Dam does?" → "Yes, they follow the river" (2026-12-22)
- [x] 2026-12-22 — "Are these two streams?" (Ewen, the Seton Canal piece) → "Yes, both are streams" (2026-12-22)
- [x] 2026-12-22 — 31 ponds on rivers, "How should these ponds count?" → "Small ones as river, show me the big ones" (2026-12-22)
- [x] 2026-12-22 — ponds on side channels, "Should these small ponds be closed with the river?" → "Yes, if it is only a wide spot" (2026-12-22)
- [x] 2026-12-22 — "Does a river closure from A to B also close the named lakes the river runs through?" → "No, a named lake keeps its own
  rules", his note: "unnamed lakes should keep own rules too" (2026-12-22). Read as: a real lake keeps its own rules, a wide spot is the river.
- [x] 2026-12-22 — the 17 big ponds, one map each: river or real lake? → "It is the river": South Nanaimo, Treaty; "Yes, both follow the
  creek": the two on Clode Creek (a mine; the ponds are gone). "It is a real lake": Jacobsen, both on Nome, Byron, North Klinaklini, Twin,
  Wedeene, Round, Nordschow, Cathedral, Lu and Neff (2026-12-22)
- [x] 2026-12-22 — the 75 side channel ponds → "Yes, all 72"; the three bigger ones (two Horsefly, one Chowade): "It is the river" (2026-12-22)
- [x] 2026-12-22 — Nordic Creek, 2.4 ha, asked again with an air photo ("a real lake" before it) → "It is the river" (2026-12-22)
- [x] 2026-12-24 — the Kootenay Canal, which rules it follows (q-words-72) → "The rules of the Kootenay River" (2026-12-24). The card
  promised that he sees the change before the build is used.

## Mac
- [ ] In the next data build: `river_call_report.json` says 146 ponds (T2216 added two, and none is held any more). The binding diff
  lists those ponds and no other. "Ewen" turns tidal.
- [ ] The pool below Terzaghi Dam (50.7875, -122.2191) says closed all year, and Carpenter Lake above it does not change.
- [ ] The Kootenay Canal (49.4553, -117.4890): show Dawson its lines of the binding diff BEFORE the build is used. List there too
  whether the rules of Rover Creek and Bird Creek change, because both flow into it.
