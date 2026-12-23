# T1701 — A visit's flow, weather and panel are of the visit's own day

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1701 | A visit's flow, weather and panel are of the visit's own day | IN PROGRESS | — | the pull request; the phone look at the release pass |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22. Dawson confirmed each one on the All findings page (2026-12-22, "yes" to every row below; he wrote no
notes on them).

## Fixed here
| hunt ref | what was wrong |
|---|---|
| data-spots-1 | a visit moved to another day kept the old day's hourly flow |
| r2-spot-3 | the spot page and the coming days still used the old day's record; the refresh never read the new day |
| r5-visits-1 | the old day's gauge panel was said to be of the new day |
| data-spots-3 | on a bad line, the phone's kept part of a week settled the week's flows for good |
| data-spots-4 | visits from a share link said "No gauge speaks for this water" |
| gauges-1 | a day HYDAT has not published yet was settled as "no flow" for good (matters from January) |
| r6-long-2 | a spot left open past midnight still called yesterday "Today" |
| core-b-4 | an evening visit's own weather was called the next day's |
| data-spots-5 | the list said "No gauge" on a visit whose page shows its flow |
| hooks-3 | one visit's "Flow that day" message showed on the spot's other visits |
| r2-time-2 | a visit from 3:31 to 3:59 pm never got its hour after |
| r2-time-4 | near Golden and Cranbrook the coming days were compared one hour off |
| r2-fuzz-3 | a shared visit of an old winter's late evening showed the next day |
| r2-spot-6 | a slow refresh could put back a water's old id |

## How saved spots heal
No saved file is converted. A refresh when online fills or clears what an older app stored wrong: hourly flows of another day, a week settled
with no station on a shared spot, a "no record" day (asked once more), and a visit whose day was changed offline (read again whole, never one
whose reading was taken on its day). Notes, photos and ratings are not touched. Weeks already settled wrongly by the kept rows (data-spots-3)
cannot be told from true gaps, so they stay as saved.
