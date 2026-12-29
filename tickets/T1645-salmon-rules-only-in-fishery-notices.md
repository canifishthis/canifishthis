# T1645 — Show the salmon rules DFO prints only in fishery notices

Status: OPEN — approved by the owner; steps 1 and 2 merged (PR 1132, PR 1247), step 3 is a plan and comes after 1.1.0

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1645 | Show the salmon rules DFO prints only in fishery notices | OPEN | `6573efa28` (step 1) | production's worker, data and sync for steps 1 and 2, with 1.1.0; step 3, after 1.1.0 |

Release: next release
Affects: both apps, data

Source: the owner, 2026-12-22, verbatim: "for 1 we need to do all closure all dates."; then "also for the salmon checker could me
now have an agent look into the source of the bugs and how it would be fixed?". Asked "Start building the salmon fixes, one pull
request per step?", he chose "Yes, all three steps in order". On step 3: "is there a way in the worker to have a free agent
review the otices to try and parse them in a way i could jsut accept or not etc".

## What was wrong
The app copies DFO's nine region pages word for word. DFO also closes salmon by fishery notice, and does not put every notice on
those pages. On 2026-12-22 the app read "Open" for salmon where a notice closes it:
- FN0495: chinook, daily limit 0, in the B.C. part of the Yukon River drainage, April 1, 2026 to March 31, 2027 (288 waters).
- FN0780: all salmon, Silver Salmon River to and including Kuthai Lake, May 15, 2026 to March 31, 2027.
Both were also closed in 2025-26, so new notices are likely every year. The Silver Salmon one comes late: July 30
in 2025, July 24 in 2026.

## Step 1: a warning (PR 1132, merged 2026-12-22)
- `data/curated/dfo_salmon/notices.json` holds the approved notices, in DFO's words, each with the waters it names.
- The feeds worker shows each one as the app's existing banner "A DFO rule to check on this water". No water opens
  or closes by it: the page still reads what the region page says. No new words, no app release, no data release.
- The banner shows from the notice's first day to 150 days after its last, with its own dates printed, because DFO renews late.
- On Lindeman Creek and Homan River the lower part, closed to all fishing by the Synopsis, says so in two blocks (salmon, game
  fish) instead of one line while the notice shows. Still closed; the upper parts need the warning.
- The owner gets a message 30 days before a notice's last day, and one when it is over. If the file goes
  missing, the last banners stay and the owner is told. The 150 and 30 days are proposals.
- The Yukon waters come from the B.C. Freshwater Atlas (watershed code 800-), 17 left out because they already read closed.

Order: the worker first, then the input (`sync-inputs.sh` refuses a format the deployed worker does not list).

Seen on staging, 2026-12-22 (Salmon view, computer): the "Check rule" stripe is on Silver Salmon River and on the creeks beside Atlin Lake. **Lakes
have none:** Kuthai Lake and Atlin Lake are plain "Keep salmon" green until their page is opened, where the banner is. The stripe was built for
streams only (T759). 132 of the 290 waters are lakes. A mark for lakes is a new look: the owner picks from proposals first.

## Step 2: the closed answer (data release, this pull request)
- `data/curated/dfo_salmon/notice_places.json` holds the notices' own places: the B.C. part of the Yukon River drainage
  (Freshwater Atlas code 800), and Silver Salmon River up to Kuthai Lake. The first is a proposal until the owner has seen it. `closes` in `notices.json` says which fish, in which of the
  notice's words. A notice only closes; it never opens.
- The place stands before every DFO place of its waters, for the fish it names. Other fish read the region page as before.
- The build stops when a notice's place binds no water, has no notice, or a notice names no place.
- The live feed says closed while the notice is in force. Once it is over and no new one is approved it says "check DFO" for
  150 days, but only where no page row names the water: Swift River keeps its own closure. The banner comes back too, for the
  waters a page names (the Taku's row covers Silver Salmon River). The words of that line are a
  proposal. A phone with no feed keeps the closure, with its dates.
- Order: the worker (it reads the old and the new file), then the data release, then the day it went live in `live` (top of
  `notices.json`, by place) and a sync. Until that sync the waters read as today, with the banner. After it the banner stays beside
  the closed answer: the release needs app 1.1.0, and a phone still on 1.0.0 reads "Open" there and has no other warning (bug hunt
  r105-switch-1; it was to end after 30 days). An up-to-date app then says closed, and that the rule is "not placed on the map yet":
  safe, not tidy; ending it there is an app change for later. Phones on the older release also read "DFO lists 1 place in Region 6 that are not in this app yet" until they update.
- `live` holds 2026-12-28 for both places: that day (B.C. time) the data with them, r-a3380d2263b8, went live on staging, behind a
  worker that holds 5cfe4ceed. In production the same file waits: sync it only after the 1.1.0 feeds worker, then the data, are live there.
- `live` stands beside the notices, one day a place, so a renewal never loses it; both checkers refuse a closing notice whose place
  it does not name. A place that names a water the atlas has not stops the reach run.
- Known and left: the creek's cut is on no registry item, so no promote guard says when an atlas build moves it (382 m of creek).
- Known and left: a notice approved before its first day shows in the feed only from that day. While the feed does not speak for a
  place (before its `live` day, or once a notice is removed), the card's Source still prints the notice's words under the page's answer.
- **Silver Salmon River ends at Kuthai Lake.** Asked "Close all of Silver Salmon River to salmon, or only below Kuthai Lake?" the
  owner chose "Close only up to Kuthai Lake" and wrote "No use the actual location dfo said" (2026-12-22, RULINGS E91). Closed:
  the river from the Nakina to the creek that drains the lake (25.1 of its 44.0 km), that creek (382 m), and the lake. The 18.9
  km above, and the creeks into the lake, keep the Taku page's rules. The creek has no
  name, so the reach run gives it an item of its own, that no screen sees. Two new cuts in `waters/cuts.json`: this step needs an atlas
  build before its reach run (PR 1141 needs one too). Until the release, the banner shows on the whole river, in DFO's words.
- Before any Taku sockeye opening is read, Silver Salmon River must be its own place, or the opening would cover it.
  FN0780 prints that opening's first day as "July 15, 2025" and its last as "September 01, 2026": the year needs a person.

## Step 3: reading the notices every day (a plan, not built)
The owner, on the findings page: "We need to make notices handled by feed too". Shown this plan and asked if it may come after 1.1.0,
he answered "Yes this is okay after 1.1.0" (2026-12-29). Nothing of it is on main.

1. **Where from.** The feeds worker reads DFO's notice list (notices.dfo-mpo.gc.ca, by year and number) every day and keeps the
   notices on sport salmon fishing in B.C.'s fresh water.
2. **Which water.** The names in a notice are matched to the app's DFO places. A name that fits several places, or none, is never
   guessed.
3. **Reading.** A free model proposes the fish, the dates and the limit. Plain code checks each date, number and quote against the
   notice's own words.
4. **A notice it can't read.** The waters it could match show the banner "A DFO rule to check on this water" with a link to the
   notice. Nothing opens because of it. The owner gets a message.
5. **By hand.** The owner accepts or rejects each reading with one tap, and nothing closes or opens before that. A notice that needs
   a new place, or whose year looks wrong (DFO misprints them), can't be accepted there and stays work by hand.

First test: this year's 36 notices, against the reading made by hand. Not looked at yet: a real notice list (only the site's front
page was seen), and which free model is good enough.

**Owed, a notice that says catch and release.** FN1167, chum on the Squamish, Ashlu, Cheakamus and Mamquam, October 30 to December
31, 2026: the notice says catch and release, DFO's page says non-retention, and the app reads closed. Asked "When the notice says
“catch and release only”, what should the app say?" the owner picked, on the findings page (q-salmon-1, 2026-12-23): "Catch and
release :: Once the app can read the notices. Until then it stays closed, the safe side." So step 3 must
be able to do it: an accepted notice can then open a water for catch and release, also where DFO's page links the notice.

## Not found by this
Until step 3, a notice sent after 2026-12-22, or one DFO changes or cancels, is not noticed by anything.

## Tests
`app/workers/feeds/test/dfo.notices.test.ts`, `pipeline/tests/test_dfo_notices.py`,
`pipeline/tests/test_dfo_notice_places.py`.
