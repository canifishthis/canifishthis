# T1678 — A river DFO closes to all fishing still showed gear; the salmon bar named the wrong end day

Status: IN PROGRESS — merged, in v1.1.0-rc.2; closes when 1.1.0 is out

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1678 | Closed to all fishing: no gear, no methods; the salmon bar's end day | IN PROGRESS — merged, in v1.1.0-rc.2 | 899e8c46d | 1.1.0 in production |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22 (`isbug.json` on the findings page). Dawson answered yes to each.

| ref | what was wrong | now |
|---|---|---|
| r9-agree-1 | the Nitinat said "DFO closes this water to all fishing today", then listed hooks and lines and "Allowed: Angling (rod and line)" (16 waters, on the days DFO closes them), with a Licence tab that led nowhere | no gear, no methods and no Licence tab, as on a day the rule book closes (`closeForFinfish`) |
| r7-overlay-3 | the Thompson on Sep 20: "Open · Closed from Oct 1", though its opening ends Sep 22 and DFO has not decided the days after | "Open until Sep 22": the first day that is not today's answer is the one said. A closure is still said by its first day ("Closed from Aug 24") |
| r3-year-2 | on Dec 22 2026 six salmon waters said "Opens Nov 3" (the Fraser from Mission to Hope) or the like: next year's date, from a DFO notice for 2026 alone | nothing is promised when the date next comes over 180 days after the notice was written, which its number tells (`noticeStarts`); the next opening that stands every year is said instead. The six: the Fraser, Adam and Eve, Kispiox, Fulton, Pinkut Creek, Babine Lake; from January also two parts of the Nanaimo, and the Somass at Somass Park says "Opens Aug 25" |

The same line now also ends an opening that turns into "Release only", and a "Release only" that turns into another answer
("Release only until Oct 15"). The words are the bar's own word and the app's " until ".

The bar no longer names the end of an opening when there is no B.C. bar beside it to say which day today is. It counted
from January 1. (A closed bar with none still counts so; no page draws one.)

## Left as it is
- The bar still draws the whole year as DFO's page prints it, a notice's days included: it is the year's calendar.
- A closed bar still names the next open day, also when undecided days come first ("Opens Oct 1").
- PR 1164 changes the same function (`regs/finfish.ts`). The second one to merge keeps both changes.

## Owner
- [x] 2026-12-22 — Are these bugs? → yes to each on the findings page (2026-12-22)
- [x] 2026-12-22 — "Finfish closure" for "All" closes trout too on the Stamp and Tahltan rows; other DFO closures stay salmon only (L26
  stands) → "Okay to your decisions on the 2 things I was unsure of" (2026-12-22)

## Review
Second agent, 2026-12-22: the notice's year came from the page's date alone, and the bar stopped at the notice's date. Both fixed;
the fix was checked by a scan of every place on every day of a year, not by a second review.
