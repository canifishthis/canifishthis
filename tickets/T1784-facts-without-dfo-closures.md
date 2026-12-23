# T1784 — Facts never says "Keep" while DFO's closures could not be checked

Status: IN PROGRESS — the pull request below, after PR 1204

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1784 | Facts never says "Keep" while DFO's closures could not be checked | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: read in the code while T1781 was fixed (on the findings page isbug-fix-serious-2).

## What was wrong
A fish opened from the Facts tab answers from the page's rules. When DFO's salmon file did not load and no copy was saved, the app did not
know that DFO closes the water to all fishing, and trout could still say "Keep".

## What changes
- Then a fish opens what it looks like: no Sources tab, and no "Hatchery only" under its name (T1781's closed day drops that label too).
- "Fish seen here" says: "DFO’s closures could not be checked. A fish here shows no rules until they load.", with Try again. It also asks
  again by itself when the line comes back.
- With a saved copy, of any age, nothing changes: no line, and the fish answer as before. The Rules tab and the map are r2-net-2's.

## Checked
In the web app on staging data, Chilliwack River, 390 px wide, with the salmon file blocked and with it.

## Owner
- [x] 2026-12-22 — If the salmon file does not load, the Facts tab can say "Keep" on a closed river: a bug? → "yes", for “Yes, fix it :: Without
  the file, the tab says that DFO’s closures could not be checked, and does not say “Keep”.” (2026-12-22). On r2-net-2 he wrote: "if you are
  offline with fresh data we dont want the notice..."
- [ ] 2026-12-22 — The line's exact words above. Shown to him with a picture. Default: as above.
