# T1746 — A stretch DFO closes to all fishing is not red on the water's own Map

Status: IN PROGRESS — built on its branch, waits for the owner's answer

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1746 | A stretch DFO closes to all fishing is not red on the water's own Map | IN PROGRESS | — | the owner's answer, then the pull request |

Release: this release
Affects: both apps

Source: the second review of T1745, 2026-12-23. By the code it is on the live website (1.0.0) too.

## What is wrong
DFO closes some river stretches to all fishing ("Finfish closure"). The Rules map paints them red and the water's page says Closed. The
water's own Map (the Map tab, or the map beside the card on a computer) paints the everyday colour. Seen on December 22: Nitinat River,
Little Nitinat River confluence to the powerline crossing: closed all year, orange on its own map. The release holds 14 such groups of
stretches over the year (Stamp, Somass, Sproat, Nitinat, Tahltan and others); the book closes some of them on the same days, and those
were red. The book's one-bank closures (one section now) were missing in the same way.

## Cause
The Rules map is handed the salmon answers, which carry DFO's closures, and the one-bank list. The water's own map was handed neither.
On a link straight to a water the website did not read them either (45 seconds watched): the files wait for the browse map's first report.

## Fix
`WaterModeHost` hands both over, without the key's "one class alone". On the website a water's own map now counts as a drawn map, so the
files are read after it is painted. The large ones (about 1 MB in all) only on a day when DFO closes some stretch, as on the Rules map.

## Owner
- [ ] 2026-12-23 — Fix river stretches DFO closed to all fish, not shown red on their own Map? (asked on a card, with a picture).
  2026-12-22 (Vancouver): "Later, with the others". So it waits on the findings page; nothing is merged before a yes there
