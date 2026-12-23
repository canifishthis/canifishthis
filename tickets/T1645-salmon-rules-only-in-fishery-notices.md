# T1645 — Show the salmon rules DFO prints only in fishery notices

Status: OPEN — approved by the owner; step 1 built

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1645 | Show the salmon rules DFO prints only in fishery notices | OPEN | — | step 1 on staging, then live; steps 2 and 3 |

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

## Step 1: a warning (this pull request)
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

## Step 2: the closed answer (data release)
- The B.C. part of the Yukon River drainage as a place of its own, over the region's rule.
- Silver Salmon River and Kuthai Lake: needs a new boundary at Kuthai Lake's outlet, a proposal for the owner to approve.
- Before any Taku sockeye opening is read, Silver Salmon River must be its own place, or the opening would cover it.
  FN0780 prints that opening's first day as "July 15, 2025" and its last as "September 01, 2026": the year needs a person.

## Step 3: reading the notices every day
The worker reads DFO's notice lists, a free model proposes water, fish, dates and limit, plain code checks every date, number and
quote against the notice, and the owner accepts or rejects on one page. Nothing reaches the app before he accepts. A notice that
needs a new place cannot be accepted there. First test: this year's 36 notices, against the reading made by hand.

## Not found by this
Until step 3, a notice sent after 2026-12-22, or one DFO changes or cancels, is not noticed by anything.

## Tests
`app/workers/feeds/test/dfo.notices.test.ts`, `pipeline/tests/test_dfo_notices.py`.
