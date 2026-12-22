# Answers audit, all regions (2026-12-22)

Last week's audit ([regs-audit](../regs-audit/SUMMARY.md), PR 1068) asked: is each book row bound to the right water,
with the right words? This one asks: **what does an angler read, for each water, fish and day of the year, and is that
what the book says?** App side: staging release `r-82fc4a03690c`. Book side: page pictures of the 2025-2027 Synopsis.
Read only. Nothing was fixed and no ticket was opened.

Owner, 2026-12-22, verbatim: "yes do all 5 starting now." and "do all regions right away too".

- [New problems](new-problems.md): 11 that held after a second reader tried to disprove each.
- [Questions for Dawson](questions.md): 6 where the book or a ruling can be read two ways, plus smaller notes.
- [Known problems still live, and claims that failed](known-and-dropped.md).

## Result

1,270 of 1,393 table rows (91%) give the right answer all year, or one that Dawson has ruled on. The other 123 are
touched by a new problem, a question, a failed claim, or a problem already on record.

Of the 11 new problems, 7 let an angler do something the book forbids, 2 are too strict, and 2 are wording only.

| # | new problem | where | effect | sure |
|---|---|---|---|---|
| 1 | Fish or fish parts shown as allowed bait | 5 waters, Region 7A | too loose | high |
| 2 | Weaver Lake reads fully open; the outlet end is closed all year | Region 2 | too loose | high |
| 3 | Robb Lake keeps a bull trout Aug 15-Oct 15 | Region 7B | too loose | high |
| 4 | 45 marshes and "wetland" lakes never get the lake rules | all but Region 6 | too loose | high |
| 5 | Keep 2 burbot where the book says release | 13 named waters near Creston | too loose | high for one, medium for the rest |
| 6 | Sitkatapa Creek misses the Bella Coola tributary rules | Region 5 | too loose | medium |
| 7 | Set lines allowed on lakes that cross a region line | 6 lakes | too loose | high |
| 8 | Nilkitkwa Lake says no set lines | Region 6 | too strict | high |
| 9 | Short pieces of 2 Liard waters say release all bull trout | Region 7B | too strict | high |
| 10 | "So: Keep up to 5 a day here." on a fish whose limit is 1 | 8,184 named waters | words | high |
| 11 | Possession line lost its size | 8 lakes | words | high |

Three of these go against, or were never built from, an answer Dawson already gave: 3 (O8), 4 (P9), 8 (G4).
A known one is in the same state: the Creston cut he approved on 2026-11-25 is still not built.

## Rows per region

"Ruled" looks odd but follows a ruling. "Known" was already on record. "Touched" means a new claim named the row,
including the questions and the claims that later failed. A few rows hit by a new problem are counted under known,
because another checker had already written that problem up.

| region | rows | right | ruled | known | touched |
|---|---|---|---|---|---|
| 1 Vancouver Island | 214 | 180 | 22 | 8 | 4 |
| 2 Lower Mainland | 186 | 147 | 28 | 8 | 3 |
| 3 Thompson-Nicola | 173 | 144 | 15 | 14 | 0 |
| 4 Kootenay | 224 | 170 | 30 | 15 | 9 |
| 5 Cariboo | 183 | 133 | 35 | 11 | 4 |
| 6 Skeena | 123 | 93 | 12 | 15 | 3 |
| 7A Omineca | 123 | 95 | 11 | 13 | 4 |
| 7B Peace | 58 | 45 | 6 | 4 | 3 |
| 8 Okanagan | 109 | 90 | 14 | 5 | 0 |
| **all** | **1,393** | **1,097** | **173** | **93** | **30** |

## How it was checked

1. The app gives every stream and lake section one of 2,211 sets of answers. All were printed as calendars: every
   fish, wild and hatchery, all 366 days, with gear and bait.
2. One checker per table page (39 pages) wrote down what the book says from the page picture first, then compared it
   with the calendar. Nine more checked the regional rules on waters with no row of their own.
3. Three checkers read all 355 cases where one rule cancels another rule's closure or release. That found one
   problem, Robb Lake, which the page checker had also found on its own.
4. Each problem went to a separate reader told to disprove it from the book, `RULINGS.md`, `OWNER-RULINGS.md`, the
   tickets and the code. Of 23 claims, 11 held, 5 were wrong, 5 became questions and 2 were already known. The 6th
   question (rivers that run through lakes) comes from one of the 5 wrong claims.
5. The answers for problems 2 to 6 were read again by hand at the end. Weaver Lake, Robb Lake, a Region 7A marsh,
   Sitkatapa Creek and the East Branch all still read as described.

## Not checked

- **Where a sign or cut sits on the map.** The cloud has no map of the cut points.
- **Whether each unnamed stream is in the right unit or watershed.**
- **Live screens.** Words were read from the stored answers and the page code, not from a phone.
- **Salmon, licences and boat rules.** Salmon has its own thread.
- **The full year on five Kootenay Lake creeks.** The page 39 checker could not open the calendars of Wilkie, Coffee and
  Woodbury creeks, part of the Lardeau River and one unnamed creek. The named ones were read later for bull trout and
  rainbow on July 15 only, and their own rows were checked on other pages.
- **The August and December 2026 books.** This is the book the app uses today (see T1179).
