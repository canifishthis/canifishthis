# T2113 — Side creeks that miss their river's rule, two creeks that only end a rule, fish as bait

Status: IN PROGRESS — built; needs a new atlas and the reach and deliver runs on the Mac before it merges

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2113 | Fleetwood Creek and other side creeks get the right rules; fish as bait stays banned where only the bait ban is lifted | IN PROGRESS | — | the Mac's atlas, reach and deliver runs, Robertson Creek's side channel, then the PR |

Release: next release
Affects: both apps

Source: the rules hunt on 1.1.0 rc 2; findings page `hunt3-fish-bait` ("Yes, fix it"), `hunt3-side-creeks` ("Yes, fix it") and
`hunt3-end-creeks` ("Change both"), Dawson's answers of 2026-12-29.

## What changes
- **Fish as bait (RULINGS G14).** "EXEMPT from bait ban" on six stretches of Region 7A no longer says fish may be used. The province bans
  fin fish as bait everywhere. Worms, roe and insects stay allowed.
- **Fleetwood Creek and two unnamed creeks, Surrey (T29).** They reach the Serpentine only through a ditch, and the walk stops at ditches.
  A short list names the two ditches it may pass. No other ditch moves.
- **East Branch of the Kootenay, bull trout.** "Kootenay Lake's tributaries" no longer includes it: the row says "Does not include the
  Kootenay River upstream from Kootenay Lake to the U.S. border near Creston". The creeks into the branch follow it.
- **Petitot River and Sleigh Creek.** Four short pieces at the border get the Liard watershed's bull trout rules.
- **Bull River (T28).** Galbraith and Van creeks only mark the ends of the release stretch, so "Other parts" speaks for them.
- **Sitkatapa Creek (T28).** It leaves Burnt Bridge Creek's row and joins the Atnarko and Bella Coola rules. Its licence does not move.

## Not built
Robertson Creek's side channel (177 m, line 354088911) stays open January to April while the creek is closed. Naming the creek in the
Stamp River's rule would stop the walk at the lake on top of it and open the creeks above that lake. Why the walk misses the channel can
only be traced on the atlas: line 69d of `T1600-files/cloud-mac-checks.md`.

## Checks
The tests use small made-up graphs. How many stretches move is only known after the Mac's reach run (line 69).
