# T1784 — A fish on the Facts tab shows what it looks like, and no rule

Status: IN PROGRESS — the pull request below, after PR 1204

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1784 | A fish on the Facts tab shows what it looks like, and no rule | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: read in the code while T1781 was fixed (on the findings page isbug-fix-serious-2).

## What was wrong
A fish opened from the Facts tab showed the Rules tab's whole sheet (T1557): "Hatchery only" under its name, and a Sources tab with the
day's answer. So Facts needed DFO's salmon file, and said "Keep" on a river that DFO closes when that file did not load.

## What changes
- On Facts a fish opens its pictures and "What to look for", on every day and every water. No Sources tab and no label from the rules
  (core `factsPage`), and no link to "How to tell a hatchery fish": that page says what must go back. A salmon too.
- On a desktop a fish sheet with no tabs is the centred dialog of the others (T1613), on Facts and on a day DFO closes.
- Facts does not read the salmon file any more, so nothing there can be out of date or missing.
- The Rules tab's own fish sheet is as it was.
- It also ends isbug-fix-serious-3 on Facts: a tidal part could keep the salmon answer of the part opened before it.
- isbug-fix-serious-4, the same on the Rules tab: T1682 (main, 2026-12-22) had already ended it. `WaterScreen.tidal.test.tsx` now steps from
  a part with a salmon answer to a tidal one, and fails without that fix.

## Checked
In the web app on staging data, Chilliwack River, 390 px wide: rainbow, steelhead, bull trout, chinook and coho.

## Owner
- [x] 2026-12-22 — If the salmon file does not load, the Facts tab can say "Keep" on a closed river: a bug? → "yes", for “Yes, fix it :: Without
  the file, the tab says that DFO’s closures could not be checked, and does not say “Keep”.” (2026-12-22)
- [x] 2026-12-22 — May the Facts tab say "DFO’s closures could not be checked. A fish here shows no rules until they load."? → "no", with
  "facts tab shouldnt need dfo closures??? this is really silly it shouldnt need rules... just does facts???" (2026-12-22)
- [x] 2026-12-22 — A tidal part can keep the salmon rules of another part on Facts: a bug? → "yes", with "we dont do tidal tidal should go?
  how is it possible to get to tidal rules...." (2026-12-22)
- [x] 2026-12-22 — A tidal part can keep the salmon answer of the part opened before it on the Rules tab: a bug? → "yes", for “Yes, fix it: a
  tidal part shows no salmon answer.” (2026-12-22)
