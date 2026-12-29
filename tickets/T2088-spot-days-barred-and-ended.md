# T2088 — A saved spot's days: no "Best" for a barred angler, nothing after the book ends

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2088 | A saved spot's days: no "Best" for a barred angler, nothing after the book ends | OPEN | — | the fix (app) |

Release: this release
Affects: mobile app

Source: the bug hunt on v1.1.0-rc.2 (2026-12-28), hunt-best-barred, hunt-ended-rules on the All findings page.

## Owner
- [x] 2026-12-28 — on the findings page yes to each card below; in the project chat "all can go in" (which fixes go into 1.1.0).
  His note on hunt-ended-rules: "it should use new book rules then?" Yes: a phone uses the new book once it has it. This is for a phone that does not.

## What was wrong
- A saved spot can call a day “Best” when you may not fish that day. With the profile “From outside Canada”, the Rules page of the Zymoetz
  River says on some days that you may not fish without a guide. A spot saved there can still call such a day “Best”. The same holds for an
  adult at about 22 lakes for young and disabled anglers, such as Idlewild Lake.
- A saved spot calls days “Closed” or “Best” from rules that have ended. The book ends on March 31, 2027. A saved spot goes on using it for
  days in April and does not say so. The map and the water page do say that the rules are out of date.

## Work
- Give no “Best” on such a day, and do not write “Closed”.
- For those days show the weather and the flow, without “Closed” or “Best”.

## Acceptance
- A test that fails today and pins this: A day on which the Rules page says you may not fish is not called “Best”.
- A test that fails today and pins this: After the book’s last day, a saved spot does not judge a day by the old book.

Size: S.
