# T1279 — The general cross-border tributary rule: check every basin, then decide basin by basin (next release)

Status: OPEN — next release, not 0.10.0; owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1279 | The general cross-border tributary rule: check every basin, then decide basin by basin | OPEN — next release | — | per-basin checks (order below) and the owner's yes per basin; nothing shipped |

Release: future
Affects: data

**Two basins have their yes and are built in T1800 (2026-12-23), for the next data build: the Flathead and the Rancheria.** The rest wait.
The Flathead is on the walk's list (`waters/border_tributary_calls.json`), so the build finds its creeks by their Freshwater Atlas codes. The
Rancheria has no line in B.C. for the walk to start from, so its row binds its basin's streams by code (RULINGS T22, E54).

Source: finish-up chat (T1240 lane), 2026-11-28. Numbers are from `night-notes-2026-11-28-finish-up/T1240/REPORT.md`,
section "Build B", unchanged. Related: T1240, T1199. Evidence in the same notes folder `T1240/`: `B-bc-map.png`,
`B-similkameen-apr1.png`, `B-flathead-sep1.png`, `B-taku-coho-nov1.png`, `B-answers_diff/`, `B-binding_diff.txt`. The rule
was built on the local branch `fix/T1240-snehumption-tributary` (head f2ae673bd, POLICY_VERSION 58, RULINGS T22), on top of
build A; it does not ship.

## Why

In 0.10.0 only the Similkameen's feeders count as its tributaries, by a named list (T1240: `border_mouths` keeps mouths
whose parent is on a curated list, `waters/border_tributary_calls.json` = [Similkameen River]; Similkameen only, 219
sections, 268.7 km). The general rule ("a B.C. stream that leaves B.C. and joins its river outside the province is that
river's tributary") was built and measured on a side build (release r-a28ca912647a vs build A r-8db3c32910b2, same
section handles): **2,002 of 1,952,275 sections change answers**, 22 rules bind more sections, none fewer. Far more than
the scoping estimate: every stream FWA draws only to the border now joins its parent. Owner, 2026-11-28, on being shown
the options, verbatim: "b but then have ticket for next release to check all other examples".

## Per-basin table (Build B, km from FWA route measures of every gained section)

| group | sections, km | rule now binding, in its own words | angler, before -> after | direction | mark |
|---|---|---|---|---|---|
| Similkameen (Snehumption 128.8 km, unnamed ...118009 101.0, Lone Pine 15.8, 4 small) | 219, 268.7 | SIMILKAMEEN RIVER ✱: "Rainbow and cutthroat trout catch and release"; "Bait ban, Apr 1-Oct 31"; "exempt from spring closure" | the spring stream closure (from Apr 1) closed -> open (rainbow/cutthroat release, bait ban) | OPENS | VERIFIED (code: each joins the Similkameen below its lowest B.C. piece, in Washington; ✱ row) |
| Taku (Wilms Creek) | 174, 186.1 | DFO "Taku River (including tributaries ...)" | coho Nov 1-Dec 31 closed -> open 4/day; chinook open -> closed | OPENS + closes | VERIFIED (Wilms joins the Taku below B.C., in Alaska; the place names tributaries) |
| Stikine (Whipple Creek) | 60, 46.3 | DFO "Stikine River (including tributaries ...)" | coho Nov 1-Dec 31 closed -> open 4/day; chinook non-retention | OPENS + closes | PLAUSIBLE (Whipple's code joins the Katete on a B.C. piece, yet FWA draws it only to the border: it leaves and the Katete re-enters; not checked on a map) |
| Flathead (Sage 381, Kishinena 252, Starvation 53, Elder 34, Calder 21) | 451, 740.9 | FLATHEAD RIVER'S TRIBUTARIES: "No Fishing Sept 1-Oct 31"; "Bull trout catch and release"; "Trout daily quota = 1 (none under 30 cm)"; "bait ban, June 15-Aug 31" | Sep 1-Oct 31 open -> closed; trout 1, bull trout release, bait ban | closes | VERIFIED (each joins the Flathead in Montana; the row IS the tributaries) |
| Skagit (Lightning Creek 162, Boundary, Passage ...) | 196, 167.5 | SKAGIT RIVER ✱ "(boundary between Skagit River and Ross Lake is marked by signs)": "No Fishing Nov 1-June 30"; "Kokanee, trout and char catch and release"; "bait ban" | Nov 1-Jun 30 open -> closed; release all | closes | **DOUBTFUL**: Lightning Creek flows into ROSS LAKE (Washington); the row's own words end the Skagit River at the Ross Lake signs, so these are Ross Lake's tributaries, not the Skagit's. The rule arriving looks wrong |
| Rancheria (Big Creek 664 via the Little Rancheria) | 534, 685.4 | RANCHERIA RIVER'S TRIBUTARIES: "Arctic grayling daily quota = 3 (only 1 over 35 cm)"; "whitefish daily quota = 5"; one quota either side of the border | whitefish 15 -> 5, grayling 1 over 35 cm | closes | PLAUSIBLE (Big Creek joins the Little Rancheria in Yukon, a Rancheria tributary; the row covers tributaries' tributaries) |
| Swift (Plate Creek 248 + feeders) | 347, 295.5 | SWIFT RIVER ✱: grayling 3 (1 over 35 cm), whitefish 5; DFO "Swift River including tributaries" | whitefish 15 -> 5, grayling cap, chinook closed; licence line changes (see T1280) | closes | PLAUSIBLE (code says Plate joins the Swift on a B.C. piece, but its line ends at the 60th parallel: the Swift runs along it) |
| Pend d'Oreille (Lomond Creek) | 16, 18.1 | PEND D'OREILLE RIVER'S TRIBUTARIES (except Salmo): "Bull trout catch and release"; "Bait ban, June 15-Oct 31" | bull trout release, bait ban | closes | PLAUSIBLE (code: joins on a B.C. piece; drawn to the border only) |
| Chilliwack (2 streams into Depot Creek, Washington) | 4, 5.8 | CHILLIWACK / VEDDER ✱ r1: "No Fishing upstream from ... signs ... below Slesse Creek" | open -> closed all year | closes | PLAUSIBLE (they join Depot Creek in Washington ABOVE where Depot flows into B.C. and Chilliwack Lake: upstream water of the closed reach) |

Binding gains (sections): Rancheria tributaries r1-r4 +534; Flathead tributaries r1-r4 +451; Swift River r1-r4 +347 (and
its Yukon licence +347); Similkameen r1-r3 +220; Skagit r1-r3 +196; Pend d'Oreille tributaries +16; Chilliwack-Vedder r1
+4; DFO: Swift River places +347, Taku +174, Stikine +60. The Moyie / Kootenay burbot change the scoping predicted did
not appear, and rightly: the Moyie joins the Kootenay in Idaho, outside B.C. above its re-entry, and that rule starts at
the re-entry (Kootenay River downstream of the Idaho border).

What opens, from the report's own "opens" table: Similkameen feeders 218 sections, 78.5 km (named lengths only; unnamed
partly unmeasured), Taku 174 / 56.2 km, Stikine 60 / 6.9 km. Flathead closes: the report's "closes" paragraph says 451
sections, "about 209 km".

## Work, in this order

1. **Flathead first: DONE (T1800).** 740.9 km of tributaries (Sage, Kishinena, Starvation, Elder, Calder) read too loose today: no
   fishing Sep 1-Oct 31, trout 1, bull trout release, bait ban. VERIFIED, so the mark is not the blocker; the owner's yes
   is.
2. **Taku** (Wilms Creek), 3. **Stikine** (Whipple Creek), 4. **Rancheria** (DONE, T1800), 5. **Swift** (Plate Creek), 6. **Pend
   d'Oreille** (Lomond Creek), 7. **Chilliwack** (the two streams above Chilliwack Lake): each PLAUSIBLE one needs a map
   check first (where the line is drawn, where the stream really joins).
8. **Skagit / Ross Lake** last: the Skagit row's own words end the river at the Ross Lake signs, so Lightning Creek and the
   others are Ross Lake's tributaries and the Skagit rule arriving there looks wrong. Likely the rule must not apply here
   (or the row needs its Ross Lake side).

## Open items

- Unexplained count mismatches between the map picture and the table (`B-bc-map.png` vs the per-basin sections).
- Two counts in the report that are not reconciled: Similkameen is 219 sections / 268.7 km in the table, 218 / 78.5 km
  (named lengths) in the opens table, +220 in the binding diff; Flathead is 740.9 km in the table, "about 209 km" in the
  closes paragraph; the table's sections sum to 2,001 against 2,002 changed.
- The day-by-day size-cap check (`S/rev2/py/caps2.py`, A vs B) finished for only 3 of 7 groups (those covered by a
  fish-level closing group); the other 4 were checked by the water's closure dates, not day by day. Queued on lock 3
  (`S/T1240/B-caps.txt`), result not recorded.
- Each PLAUSIBLE basin needs a map check; the Skagit doubt needs the owner and the check.
- Every opening and every closing needs the owner's yes per basin.
- The licence wording on the Rancheria / Swift feeders is T1280.
- Cut ends: in a baseline bundle 433 of 965 cut ends show a harmless one-metre difference between the cut's metre (floored) and the section's end (rounded); about 13 differ by more because the cut sits on another line row or a lake edge (e.g. Duncan Dam 122 m, Kootenay at the Idaho border 2 m): not traced one by one, no answer checked (found with the T1177 Goat pin, 2026-11-28).

## Acceptance

Per basin: map-checked, a rule-bindings diff and an answers diff against the release then live, the owner's yes recorded in
this file, and the basin added by a named curated entry or the general rule gated so only yes'd basins take it. No basin
changes an answer without his yes.

Depends: T1240. Size: L. Owner: yes (per basin). Default: ship nothing beyond the Similkameen list.

## Owner

- [x] 2026-12-23 — The Rancheria (findings page, r6-rancheria): **yes**. "there is a big issue here. RANCHERIA river is not represented properly so not
  all its tributaries are here it was only matched to little RANCHERIA river.... this needs fixing and this is one of the items that needs
  this fix too. "
- [x] 2026-12-23 — The Flathead (findings page, q-closures-flathead): **yes**. "make sure these are handled using proper tributary methods. make sure
  this is robust using the fwa directly in build (gets built into graph and then we create the reaches properly "
- [ ] 2026-11-28 — When this ticket is picked up: a yes or no per basin (Taku, Stikine,
  Swift, Pend d'Oreille, Chilliwack, Skagit), each with its before -> after, after its map check. Default we build with:
  none (the Similkameen list only).
