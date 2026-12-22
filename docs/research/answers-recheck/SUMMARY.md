# Second blind check of the answers anglers read (2026-12-22)

The [first check](../answers-audit/SUMMARY.md) (PR 1129) compared every water's answers with the book. This is a second
check of the same thing by fresh readers who were not shown the first one. They wrote down what each book row means from the
page picture before they saw the app. Then three things were compared: this reading, the first check, and the app.

App: staging release `r-82fc4a03690c`. Book: the 2025-2027 Synopsis the app was built from. Both are the same as in the
first check. Read only: nothing was fixed and no ticket was opened.

- [New problems](new-problems.md), worst first.
- [Where each round was wrong or missed something](two-rounds.md), and how the error rates were counted.
- [Questions for Dawson](questions.md).
- [Third round](third-round.md), the same day: three kinds of mistake checked across every water, 5 more problems.
- [The December 2, 2026 book](december-book.md), kept apart from the errors.

## Result

Both rounds call the same 1,249 of 1,393 table rows (90%) right, or right by one of Dawson's rulings. All 11 problems the
first check published still stand. The second check adds these:

| # | new problem | where | effect | sure |
|---|---|---|---|---|
| 1 | "Morgan" Lake's rules sit on the wrong lake, 58 km away | Region 3 | too loose at the real lake | high |
| 2 | Fleetwood Creek reads open all year; the book closes it in spring and at night | Region 2, 2 km | too loose | high |
| 3 | A wide spot of the Nicola River is answered as a lake in the winter closure | Region 3, 519 m | too loose | high |
| 4 | No Classified Waters licence shown on streams above four head lakes | Yakoun, Lakelse, Elk, Stellako | licence missing | high |
| 5 | Warnings printed in the book never reach the screen | 20 lakes with thin ice, 1 landslide area, 1 mercury note | safety words | high |
| 6 | Dawson's answer about side creeks at a boundary (P5) was never built | 17 rows, such as Weaver Creek | mostly too strict | medium |
| 7 | Dead fish not allowed as sturgeon bait on three Fraser side channels | Region 2 | too strict | medium |
| 8 | Electric-only rule on both Morfee lakes; the book names the south one | Region 7A | too strict, boats | medium |
| 9 | Seven small ones: sizes, 47 m of river, names, words | several | small | see page |

Numbers 3, 4 and 6 go against an answer Dawson already gave.

## How often was each round wrong?

| | first check | second check |
|---|---|---|
| rows it called right or ruled | 1,270 | 1,330 |
| of those, rows now known to have a wrong fish, date, gear or bait answer | 33 (2.6%) | 36 (2.7%) |
| the same, without the P5 side creeks | 19 (1.5%) | 23 (1.7%) |
| claims thrown out when a separate reader tried to disprove them | 5 of 23 (22%) | 14 of 45 (31%) |

**Problems both rounds missed.** Two more readers took 80 random rows that both rounds had called right. They found 2
wrong (2.5%), both small. For the 928 agreed rows about fish or gear that means roughly 20 more small mistakes. With a
sample of 80 the true number could be anywhere from about 3 to 80. If 20 is right, each round passed about 4 wrong rows
in every 100.

**What this means.** The two rounds are about equally good, and they miss different things. The first check missed wrong
lakes and creeks that got no rules at all. The second missed waters that are only for youth and disabled anglers. A third full
round would mostly find small things. Checks that look for one kind of mistake across every water should find more.

## How it was checked

1. 23 readers wrote down all 1,393 rows and the regional rules from page pictures, not from the PDF's hidden text.
2. A program compared their words with the book text the app stores. All 1,393 rows match, with one real difference: the
   raw text of the Coquihalla River lost a date, and the reviewed rule already has it right.
3. A program tested 983 rules for a whole water on every day of the year. All 76 differences are explained or listed.
4. 40 comparers set the readings beside the app's calendars for all 2,211 sets of answers and the regional rules. Ordinary
   streams and lakes with no row of their own came out right, apart from the questions listed.
5. Six readers tried to disprove the new claims. A seventh judged each place where the two rounds disagreed.
6. New problems 1 to 4 were read again by hand at the end, and still read as described.

## Not checked

- **Live phone screens.** Words were read from the web pages, the stored answers and the page code.
- **What the real Morgan Lake shows.** Its answer is worked out from the fact that no row reaches it.
- **Salmon,** which has its own check. **Boat rules** were read but not tested as hard as fish and gear.
- **Every sign position.** Only stretches with a printed distance were measured. The closure check covers the rest.
- **Each unnamed stream one by one.**
- **The August 2026 book.** December was compared with the app's book directly.

A few comparers came across stray lines of older audits while searching, so two findings are not fully independent. The
rows themselves were read blind.

## Where the working files are

In the project files under `answers-recheck/`: the blind readings, comparisons, disprovers' notes, the third look and the tools.
