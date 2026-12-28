# T1887 — A possession line only for a fish that may be kept, and one per fish

Status: IN PROGRESS — built; it needs the data build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1887 | A possession line only for a fish that may be kept, and one per fish | IN PROGRESS | — | the data build |

Release: this release
Affects: data

Source: r37-eyes-5 and r34-fish-5 (bug hunt, 2026-12-24).

## Owner
- [x] 2026-12-24 — r37-eyes-5, hide "Possession: the daily quota for Arctic grayling" on the days every grayling goes back → yes
- [x] 2026-12-24 — r34-fish-5, Kinbasket Lake lists both 2 daily quotas (Region 4) and 1 daily quota (Zone A) for lake trout: the
  looser one moves to "Rules that don't apply here" → yes

## Built
- `card.py may_be_held`: a possession line that names its fish is not said when every one of them is release or closed today.
- `rows/evaluate.py _one_possession`: on a water in two regions, the stricter region's possession multiplier replaces the other's for
  that fish (RULINGS Z4). Kinbasket, and the rivers on Region 5, 6 or 7B's line with Zone A.
- There the trout box no longer says "With 5 trout and char a day you may have 10": it was not true for bull trout and lake trout. A
  water wholly in Zone A never said it.
- Tests: `test_t1887_possession_lines.py`.
