# T2216 — Two ponds, ten lakes and the lower Kootenay

Status: IN PROGRESS — built, in its pull request; it shows after the Mac's data build (a new atlas, from step 3) and the app that reads it.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2216 | Two ponds, ten lakes and the lower Kootenay | IN PROGRESS | — | the Mac's atlas and data build, the diffs read against the list here, his check cards; merge |

Release: this release
Affects: data, both apps

## The owner's words
2027-01-02, asked whether the serious bugs of the January 2 hunt should be fixed before 1.1.0's last data build: "Yes for fixing them". The cards:
`hunt3-rules-held-ponds`, `hunt3-rules-lakes-as-creek`, `hunt3-screens-below-dams`. The cards named the line to show below a dam: "Below a dam. Flow can jump
without warning." (his since T2196). He gets a map of each pond and lake.

## 1. Ponds open on closed rivers
T1659 joined the ponds the owner called the river, but left and printed a pond with a cut on its edge. A gauge within 400 m of a lake edge takes that edge,
so the South Nanaimo's pond (328966554, gauge 08HB092) and Nordic Creek's (328965778, 08NB020) stayed lakes.
- Now such a pond is known before the cuts are placed: a gauge near it is cut on the river's own line, and one inside it at the pond's nearer edge.
- Two more calls, both on the card: East Canoe Creek (328988943) and the Nicola River (329316355). 146 in all.
- A call that can't be done for a cut on the pond's edge now stops the build; it only printed a line.

## 2. Ten lakes that took a creek's closure
The Freshwater Atlas has no name for them, so each counted as a wide part of its creek. Each has the official name now (BC Geographical Names, its point inside
the polygon), and "a named lake keeps its own rules":

| lake | polygon | was part of |
|---|---|---|
| Cottingham Lake | 329095628 | Red Pillar Creek |
| Owen Lake (Cypress Park) | 329532944 | Dick Creek |
| Jack Shark Lake | 329095651 | Oyster River |
| Ucausley Lake | 329537281 | Ucausley Creek |
| Amy Lake | 329537279 | Ucausley Creek |
| Beaver Dam Lake | 329537414 | Maltby Creek |
| Kangaroo Lake | 329074471 | Kangaroo Creek |
| Lees Lake | 328992189 | Thor Creek |
| Turquoise Lake | 329590055 | Mulvehill Creek |
| Laughlin Lake (Galiano) | 329676517 | Greig Creek |

## 3. Below a big dam no other river speaks
The Slocan and Lemon Creek told the lower Kootenay "Low": they fit it by size, and its own gauge at Corra Linn (08NJ158) sends no readings. T2143 refused other
rivers there only where the old list did not fit.
- A stream part where a dam of 10 m or more holds at least half the land above it (`DAM_MOST`) goes into `flow-near`'s empty list, save where a flow
  gauge transmits (`liveness.speaks_now`) that stands on its own river or below the same dam: the Puntledge's gauges still speak for the Courtenay. Under
  half, a gauge that fits stays (the Squamish 28 %, the Stamp 39 %). T2143's rule for gauges that do not fit keeps its fifth.
- A part with no gauges at all below such a dam now gives the dam as its reason too; it had no estimate before.
- Boundary Dam, in Washington, counts for the Pend-d'Oreille, as Libby does for the Kootenay.
- The app says "NO ESTIMATE", "Below a dam. Flow can jump without warning.", under Flow and under Level, and the map is grey. Under Level the river's own gauge answers while it reads.
- The empty list now means a dam and nothing else: another river with no gauge in reach stops the build.

## What the Mac's diffs should show
- `river_call_report.json`: 146 ponds.
- Bindings and answers: the four ponds, the ten lakes, and gauge cuts moved by up to 400 m beside ponds the owner called the river. A lake with a name can
  bring a short creek piece above it onto the map (T2132).
- Parts that lose an estimate from other rivers, worked out in the cloud with the repo's own code on r-320ad7c78d1a and today's list of dams: Kootenay (mouth to
  Corra Linn), Pend-d'Oreille (all), Bridge (below La Joie Dam, and from Terzaghi Dam to the mouth, which loses the Yalakom's gauge), Goat (3), Columbia (7 parts below the Revelstoke and Arrow dams, whose
  own gauges 08ND025 and 08NE126 are silent), Peachland (4), Skookum (1), Trout (1). Dams were placed by hand there, so a small
  creek may differ. The build prints its own list; a river on it with no dam is wrong.
- Keep theirs: Courtenay, Stamp, Squamish, Somass, Puntledge, Campbell, Whatshan, Vernon, Elk (its own gauge below Elko Dam transmits), Peace, Shuswap, Capilano, Cheakamus.
- More waters that had no estimate now give the dam as the reason (Stave, Powell, Goldstream and Lois among them).

## Left alone
- A second pond of the Nicola (329451884, gauge 08LG028) is a lake like the first was; it is on no card.
- Christina Lake (329351957) and Gladys Lake (329522333) have official names the atlas lacks too; they are on no card.
- "Best gauge to check" on the lower Kootenay is now Fort Steele, above Libby and Kootenay Lake.
- `speaks_now` is the roster's list of the day it was fetched (December 5): an own gauge below a dam that goes silent later lets other rivers speak until the next data build.
- A visit saved for a past day below a dam still keeps the older reason ("No nearby gauge is on a river this size").
