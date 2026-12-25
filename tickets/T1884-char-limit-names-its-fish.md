# T1884 — A limit of a water's own names the fish it counts

Status: IN PROGRESS — built; it needs the data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1884 | A limit of a water's own names the fish it counts | IN PROGRESS | — | the data build |

Release: this release
Affects: data

Source: r37-eyes-3 (bug hunt, 2026-12-24): at Mara and Shuswap Lakes a limit on lake trout and bull trout was headed "Char".

## Owner
- [x] 2026-12-24 — r37-eyes-3 → yes

## Built
- In "Fished elsewhere today?" a water's own count of some fish is headed by those fish, not by the family's name
  (`trout/words.py row_subject`). A count of a region keeps its words.
- It also corrects Ross Lake and the St. Mary River's tributaries ("Brown trout, lake trout or rainbow trout").
- Tests: `test_t810_cutover.py`.
