# T2144 — Small fixes from the UI audit, said yes to and not built

Status: IN PROGRESS — built, in its pull request; line 20 is left

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2144 | Small fixes from the UI audit, said yes to and not built | IN PROGRESS | in its pull request | 20: a tap on a river's blue water (that blue is the base map's, it changes which river opens and needs a phone); 3 needed no change |

Release: this release
Affects: both apps

Source: the UI audit of 1.1.0-rc.2; the owner said yes to each card. The exact words and pictures are on the card with the id given here.

## Owner
- [x] 2026-12-29 — asked if these, and the three looks below, can wait until after 1.1.0: "Want UI fixes in rc4".

## ui-g-seen
1. Search: the distance to a town reads "under 1 km away", not like the river's length.
2. Android's More says "Contact details are coming soon", the iPhone shows them: the email setting is missing in that build.
3. The camera button also asks for the location: find out why, then ask only when it is needed.

## ui-g-words-more
4. Licence: the address for buying one is a link.
5. Report a problem: your words, your email, Send; the seven switches are in one closed row under it.
6. The email box says that no reply comes without the tick.
7. Offline maps says how to save satellite photos.
8. The bell has a way to the alert settings.
9. Light or dark has a third choice, "Same as phone".
10. Settings says where bigger text is set.

## ui-g-words-map
11. The calendar says from the start which day is the last, and where later months are.
12. A search with no result gives a next step.
13. The closed fish list names steelhead where they are known.
14. Closed dates are written out earlier than 21 days before.
15. The Stocked map says when no stocked lake is in view, and offers the nearest.
16. The depth charts' small picture gets its word.
17. The coho months are not called "no season given".
18. A tidal gauge's page says that "high" is about a whole day.
19. A gauge that measures only level opens with its level.

## Cards of their own (medium; each needs one independent review, as it changes an answer or which water opens)
20. `ui-find-9`: zoomed in, a tap on a river's blue water opens the nearest river line. The owner: "might be hard to do ignore if hard".
21. `ui-water-19`: where the top box and the gauge below differ (the Fraser at Hope), one line says why; count only gauges that report now.

## Three looks the owner asked for (built as he picks on each card)
22. `ui-late-top`: a condensed top of the Rules page.
23. `ui-late-tables`: the rule tables on a phone.
24. `ui-late-grey`: grey streams and lakes on the Depth and Stocked maps.

## Acceptance
- A test per item that fails on the old code. Pictures at 320 and 390 wide, light and dark.
