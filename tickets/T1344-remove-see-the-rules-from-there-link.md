# T1344 — Remove the "see the rules from there" link: it changes the date silently
Status: IN PROGRESS — wt-safety, PR open, left (Claude): second review, merge
Status: OPEN — not yet reproduced by an agent. Safety: the angler can read rules for a day they did not pick.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1344 | Remove the "see the rules from there" link: it changes the date silently | IN PROGRESS | 2446af438, c40b775be | after merge: check the Rules card on a closed water in the 0.11.0 APK |

Source: owner 2026-11-30: "now on rules there is a link "see the rules from there" that I have no idea what it is for and does crazy stuff. it changes the date without telling the user this is super super dangeours. we should remove this. the user can change the date if they want to see a different time."
Seen: Rules card, https://canifishthis.ca/water/hart-lake-fort-st-james, desktop web.
## Work
1. Reproduce; find every place the link shows (web + app). 2. Remove it; the date changes only when the user changes it. 3. Test that no rules-card action moves the date.
## Acceptance
Link gone everywhere; a test pins that the date is unchanged after any rules-card tap.
Depends: none. Size: S. Owner: no. Later idea: T1346.

Re-filed 2026-11-30: written as T1336 in the 02:45 intake, never committed; that number went to another ticket.

Owner pick 2026-11-30: "Safety + polish" (0.11.0 scope; the 0.11 app fixes chat).
Done: the banner's reopen sentence is words only (no link, `onDay` unreachable from the card); test `ClosedBanner.test.tsx` taps every link/button and asserts the date never moves.
