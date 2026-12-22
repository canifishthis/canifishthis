# T1658 — The serious bugs Dawson confirmed (bug hunt of 2026-12-22)

Status: IN PROGRESS — one small pull request per fix

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1658 | The serious bugs Dawson confirmed (bug hunt of 2026-12-22) | IN PROGRESS | — | the pull requests of the table below; the data build for items 5-8 |

Release: next release
Affects: both apps, data

Source: the bug hunt's page of findings. Owner 2026-12-22, verbatim: "Can we confirm they are bugs like ask me with questions split into
obvious bug to not obvious and the seriousness and we can go through whether they are bugs?" / "Before fixing them" / "Okay I marked the
major bugs". He marked the 13 below as real bugs. Other finds of the hunt are not in this ticket.

## The fixes
| # | hunt ref | what is wrong | shows in |
|---|---|---|---|
| 1 | r3-diff-a-1 | "Closed to all fishing until May 1, salmon included" where salmon stays closed (new in 1.1.0) | app |
| 2 | core-regs-1 | "Closed Nov 1–Dec 31" where the closure runs to Apr 30 | app |
| 3 | r2-net-1 | one lost file hides every in-season change on the water pages for an hour | app |
| 4 | r2-spot-1 | "Read the day again" writes an old copy over new notes and photos | app |
| 5 | answers-7 | "Open Apr 1–Jun 14" on a creek closed on those days | data build |
| 6 | answers-6 | worms and roe ticked as allowed on fly-fishing-only water | data build |
| 7 | core-regs-3 | a visiting child near Creston is told only "permit" | app and data build |
| 8 | facts-3 | the Kitsumkalum River shown as 1.6 km long | atlas build |
| 9 | facts-4 | lakes cut into parts show no fish, launch or depth | app |
| 10 | data-release-1 | a damaged saved file stops the phone app from ever opening | app |
| 11 | worker-1 | one failed DFO page removes other regions' "A DFO rule to check" | feeds worker |
| 12 | r2-dfo-2 | a Province change typed into a short table row is skipped, and nobody is told | feeds worker |
| 13 | common-1 | the yearly update keeps last year's "Incl. Tribs" mark | tools |

## Owner
- [x] 2026-12-22 — Is the bait on fly-fishing-only water a bug (item 6)? → "Flyfishing implies artificial lure" (2026-12-22)
- [x] 2026-12-22 — Are the open dates on a closed creek a bug (item 5)? → "Need to figure out is those dates or the bar calendar is
  correct." (2026-12-22)
