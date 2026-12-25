# T1979 — "B.C. Synopsis" is the book's one name

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1979 | "B.C. Synopsis" is the book's one name | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: findings page, `isbug-r85-ruled-4` (bug hunt round 85). The ruling: "'B.C. Synopsis' everywhere" (2026-11-23, T1031).

## The bug
A water's page says "B.C. Synopsis p.36". About, More, the glossary's page line, the loading lines, the first-run notice and the foot of the website
said "Synopsis", "the synopsis" or "the official synopsis".

## Built
- Those lines read the one name (`RULE_BOOK`, `sourceNames.ts`). `source-names.test.ts` refuses it typed anywhere else.
- The book's full printed name stays where it stands ("B.C. Freshwater Fishing Regulations Synopsis").
- The first-run notice is not shown again to a reader who accepted it: only the name in it changed (`FIRST_RUN_VERSION` stays).
- The store picture script and the iPhone test script look for the new words.

## Owner
- [x] 2026-12-25 — isbug-r85-ruled-4: yes, "B.C. Synopsis" in About, More and the loading lines. The full printed name stays.
