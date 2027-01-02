# Owner rulings: names, units, tributaries (first audit answers)

Part of [the owner's standing rulings](../OWNER-RULINGS.md): his words, verbatim. Moved from that page unchanged,
so "above" may mean an earlier page: names-and-tributaries, audit-batch-2, audit-batch-3, return-batches, in that order.

**Nothing in "Data rulings" is built yet.** The fixes ride ONE future data build, together, and nothing from the
audits is built before the owner's audit review ends. His words, 2026-11-26: "okay perfect we will review in morning
no changes will happen from audit until after that review by me"; and "this will go into the mornign bundle to and
any fixes we end up making including other region issues will go into a future build with tthose other match issues".

## Data rulings

### A river on a unit or region line is in both (Campbell River), 2026-11-25
"campbell river is correct it straddles so is included in mu 1-10 and 1-6 so is in closure". He confirmed ("yes to
this") that this covers unit and region LINES only, not an area rule (a WMA, a park) reaching far outside its area by
a small overlap (T1149). Keep as built. Its channels too (T1240, "yes to all 3", 2026-11-26): RULINGS Z15.
2026-12-13 (T1474), the straddle from a to b: "Cut everywhere? But we just need to make sure straddling is handled
properly. Like when straddling it gets both. A straddle should also have the side channels in the straddling section
considered straddled too (like everything between a and b is straddling)". The straddle is the stretch from where the
line meets the river (a) to where it leaves (b). That stretch is in both regions. A side channel is in both regions
only if it joins the river between a and b; a side channel anywhere else belongs to the one region it is in. The rest
of the river is in its own region. Confirmed on the after-picture: "I think it is right but you worded it weird"
(2026-12-13). It replaces 2026-12-09's "right as built" for the West Road and Wolverine, and narrows Z15 to the
channels of the straddle.

### Rancheria River: tributaries only, by the row's title, 2026-11-26
"rancheria is tribs only..." (with a picture of the row "RANCHERIA RIVER'S TRIBUTARIES 6-25"). The audit's finding
was wrong. Keep as built; an auditor reads a row's title for "'S TRIBUTARIES".

### Name bindings outside the printed unit (T1118), 2026-11-26
All seven overrides date from the first commit of `data/curated/regulations/book_name_links.json` (2026-03-14); nothing recent broke them.
"wait how the fuck did this happen they all used to link properly"; on the build check: "a lot of these ... should
mention it in notes" (each override's note says why).
- **Mosquito Creek = the Arrow Park one:** "miquot creek yes should be the arrow park one." (gnis:7335; BC
  Geographical Names keeps "Arrow Park (Mosquito) Creek" as its rescinded name.)
- **Bear (Mahood) Creek = the Surrey creek only:** "bear mahood creek should only link to the one its splits
  match." (gnis:12114; drop gnis:12117 near Harrison.)
- **Twin Lakes 4-34 = the pair inside MU 4-34 only:** "yes to this (The research recommends the pair in the printed
  unit...) bind to thwe new one only... add as note" (wbk:329094185 + wbk:329094397; drop Yankee and Canuck lakes;
  the note gives the evidence: Botts Lake 4-34 beside them prints the same rule). This replaces his earlier lean, "it
  should match to premier lake".
- **Hall Lake 4-34 = the lakes in the unit:** "twin lakes if there is a set in the unit should match to those. same
  with hall lake."
- **McDonnel Lake = the 6-9 lake only:** "maybe the mcdonnel one was because we couldnt tell if it was right or not?
  is the proper name in the right unit?" (it is: the 6-9 lake near Smithers; drop the 6-4 McDonell Lake).
- **Panther Lake points at Healy Lake:** "fix the pointer for panther lake and make sure it is in name variants."
- **McLennan Creek 2-8: bind both for now, and ask the province:** "should match to both maybe for now then make sure
  it is in gotcha as a question to ask." (McLennan Creek in MU 2-4 and McLean Creek in MU 2-8; the question is in
  `pipeline/docs/BOOK-QUESTIONS.md`.)

### P1: "includes tributaries" keeps walking through a lake, 2026-11-26
"it will keep walking but somehting like lakes own tributaries will replace it IF IT TARGETS THE SAME ITEM. for
example it wont remove the lower rules unless it is effecting the same thing like if lower one says no fishing for
trout then lake says 2 trout of x size that will replace the no fishing for trout. bvut if it was sayign 2 kokanee
then it wont because they are orthogonal."
- Read as: the 2026-09-24 rule stands (keep walking). A row higher up (the lake's own tributaries row, a water's own
  row) replaces an inherited rule only where both speak to the same thing (species, subject); other rules stack.
- Open (asked): Trout Lake's tributaries row speaks only of bull trout, so the Lardeau and Duncan rainbow exemption
  would still reach Trout Lake's 51 creeks; Cameron River stays closed.

### P2: the Classified Waters licence climbs like the fish rules, 2026-11-26
"this should follow the same rules as other tributary climbs. if a cw doesnt say includes tribs it is only for itself
but only a few streams are like that such as thompson... otherwise the license climbs the same as what we just said
and gets overridden by upstream cw titles the same way too."
- Read as: with the row's tributaries mark, the licence climbs through head lakes like the fish rules; with no mark,
  only the water itself; a Classified row upstream overrides it. Open: Babine's "from the weir downstream".

### P3: a printed unit never limits a row, 2026-11-26
"the listed mu in the book are just for identification not authority so keep as it is now. it is not limited to its
unit ever. (region sometimes is like with the fraser)"
- Read as: keep as now. A region limits a row only sometimes (the Fraser). Open: region BASE rules on a lake across a
  region line (Kinbasket carrying the 7A base).

### P4: tributaries of excepted rivers (the Squamish), 2026-11-26
"Keep it as now".

## From audit batch 2 (2026-11-26)

### The tributary principle and chains (17:10; goes with O2, O7)
"everything in is a tributary and only shouldnt be if an exception is listed saying otherwise." So a lake's tributaries row covers the river entering above the
lake too, even when that river has its own row. Chains: "climb through everything (a stream is not a trib of itself tho so if stream a from x to y includes tribs then
upstream of x is not included. lakes include all. and tribuatries stack so that if many tribuatry rules are on a water the most upstream ones get priority if they
conflict (for example multiple quotas on same species upstream is the one that takes over) if that makes sense". Read as: the walk climbs through every lake; lakes
include all inflows; a stream "from x to y, incl. tributaries" does not include itself above x; tributary rules stack and on a conflict about the same item the MOST UPSTREAM row wins.
A walk change: needs a reach rerun and a rule-bindings diff (T1177 item 10).
- **Merge order, the walk and the gear wording (2026-11-27 ~10:45):** "Wording fix first, then the walk, both in 0.10.0 (Recommended)" (T1249 first, then PR #365, T1177).
- **A lake's printed exception stops the rows of the lakes below it (2026-11-27 ~10:45, Kinbasket and Buttle):** "wait so you mean kibasket lake will stop other tributaries from below the lake from walking up as well as not havign its own walk up columbia? thatr seems like a fair assumption and add to gotcha" (RULINGS T19, GOTCHAS item 6).
- **Kootenay Lake's exception (2026-11-27 ~11:00, with the map):** "the does not include exception really intends to means upstream of lake (all upstream)": all of the Kootenay above the lake stays out, as built (RULINGS T19).
- **Whiteswan's feeders above the lake (2026-11-27 ~11:00):** "Include them: No Fishing all year (Recommended)" (RULINGS T19, E26).
- **Upper Arrow climbs to Kinbasket (2026-11-27):** "it should climb all the way to kinbasket lake i think?"; confirmed: "yes it doesnt matter anyways because lake revelstoke has same regs for its tributaries but yes this is what we do" (RULINGS T19).
- **DFO places walk like the book (2026-11-27):** "Yes, in 0.10.0" (built on branch `fix/T1177-dfo-one-logic`; RULINGS T19).
