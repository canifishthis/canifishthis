# T2140 — Side creeks that miss their river's rule, two creeks that only end a rule, fish as bait

Status: IN PROGRESS — built; needs a new atlas and the reach and deliver runs on the Mac before it merges

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2140 | Side creeks get the right rules, fish as bait stays banned, eight lines of the book are said, and the end of keeping trout is dated right | IN PROGRESS | — | the Mac's atlas, reach and deliver runs, then the PR |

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

## Words of the book the app left out (findings page, `hunt3-book-words` and `hunt3-who-words`: "Yes, add them")
- **Peace River; Inga and both Sundance lakes:** the Site C boat warning and the aerator fence, as warnings (`outside_note.TABLE_ROWS`).
- **Bennett, Teslin, Tagish, Morley lakes:** the size part of the pike and grayling possession limits.
- **100 m at hatcheries:** "unless otherwise designated". **Morfee Lakes:** electric motors only "on the south lake".
- **Youth/Disabled Accompanied Waters:** who an authorized angler is. **Licence tab:** a person registered under the Indian Act needs none.
- **Eleven waters in two regions with one limit** (Cottonwood River, Long Lake, Mara Lake): both regions are named.

## The wrong end date for keeping trout (findings page, `more-headline-date`: "Yes, fix it")
The line under "Keep 1 trout and char today" took the date most fish share, released ones too. It is now the kept fish's date
(Stellako until Oct 31, Little River until Dec 31), and is left out where kept fish end on several days (Kitimat and 23 creeks).

## A closure that leaves some trout open names the fish it closes (Dawson, 2026-12-29: "New words are okay yes")
On January 1 the Region 3 spring closure closes only bull trout on the Nicola River, and only brown and cutthroat trout on the Little River:
each river's own row keeps the others open to release. Their line said "until Dec 31, then closed to trout and char". Now: "then closed for
bull trout" and "then closed for brown trout and cutthroat trout", and on the fish's sheet "From Jan 1 it is closed for bull trout." Of the
2,085 rule sets of staging's release only these two change; the Fraser's parts, where all of them close, keep their words.

## Robertson Creek's side channel (177 m, line 354088911; findings page, `hunt3-side-creeks`: "Yes, fix it")
It said open January to April while the creek is closed. The Mac's trace: the channel leaves Boot Lagoon and ends in Great Central Lake, so it
touches no piece of its creek and the side channel rule (T1146) never took it. It is now on the hand list `side_channels` in
`waters/canal_passes.json` (RULINGS T30). Closed is a reading: the channel flows into the lake above the dam where the Stamp's closure ends, and
its end is about 240 m from the Ash Main Bridge, past the part of the lake that page 16 closes (to 50 m past the bridge). Dawson sees this on
the check card; if he says no, the row comes out and nothing else changes.

## The release check crashed on a size clause (the Mac's trial build, 2026-12-29)
`trout.check.page_possession_expected` read the four lakes' new possession lines with a stand-in rule that had no `x`, and stopped the build.
Only real data has such a count. Now one helper makes the stand-in, and a test runs the four lakes' curated rows through the check.

## Checks
The tests use small made-up graphs. How many stretches move is only known after the Mac's reach run (line 71).
