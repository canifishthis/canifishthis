# T2148 — Rules that start within 30 days are said in one list at the top

Status: IN PROGRESS — built, in pull request 1515 with T2140

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2148 | Rules that start within 30 days are said in one list at the top | IN PROGRESS | — | the merge |

Release: next release
Affects: both apps

Source: the rules hunt on 1.1.0 rc 2; findings page `hunt3-coming-rules` ("Yes, fix it") and `more-coming-rules`, Dawson's pick of 2026-12-29:
"B: one list at the top".

## What changes
On an open day the Keep tab has a list "Starts soon" above the year bars: "Aug 1–Dec 31: No fishing for any game fish 21:00–05:00", with its book page.
It says rules that begin within 30 days:
- closures for part of the day; boat rules; hook sizes; bait bans (not where bait is banned already);
- the gear rules of a part no map draws, with its place;
- size limits of a fish you may keep today.

The rule's dates and the page's own frames decide (`regs/soon.ts`): the first day's frames must hold it, and that day must be open. The phone
reads what the release already holds, so it needs no data build.

## What it leaves out, on purpose
- A whole-day opening or closing: the year bar and its chip say it.
- A shared limit that has a size in it (Bella Coola, April 1: "2 per day, none under 25 cm"). The same row also allows only 1 rainbow or
  cutthroat, so the line alone would allow too much. The second review found it.
- Closures to some anglers only, quota numbers without a size, and "fly fishing only" or "single barbless" for the whole water.

## Checked
Every rule set of staging's release: 30 different lines, at most 4 on one page (Mahood Lake, June 30).
Pictures of the real web app: Campbell River, Morice River, Mahood Lake (dark, 320 px wide).

## Not verified
The Android and iPhone apps. The list uses the parts the other blocks of the tab use.
