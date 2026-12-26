# T1658 — The serious bugs Dawson confirmed (bug hunt of 2026-12-22)

Status: IN PROGRESS — all 16 are merged; five wait for the data build and one for the atlas build

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1658 | The serious bugs Dawson confirmed (bug hunt of 2026-12-22) | IN PROGRESS | fd6151ce1 | the data build for items 5-8, 14 and 16; the feeds worker deploy for 11 and 12; the yearly update for 13 |

Release: this release
Affects: both apps, data

Source: the bug hunt's page of findings. Owner 2026-12-22, verbatim: "Can we confirm they are bugs like ask me with questions split into
obvious bug to not obvious and the seriousness and we can go through whether they are bugs?" / "Before fixing them" / "Okay I marked the
major bugs" / "I just did all the big items". He marked the 16 below as real bugs. Other finds of the hunt are not in this ticket.

## The fixes
| # | hunt ref | what is wrong | PR | shows after |
|---|---|---|---|---|
| 1 | r3-diff-a-1 | "Closed to all fishing until May 1, salmon included" where salmon stays closed (new in 1.1.0) | 1164, merged | app release |
| 2 | core-regs-1 | "Closed Nov 1–Dec 31" where the closure runs to Apr 30 | 1160, merged | app release |
| 3 | r2-net-1 | one lost file hides every in-season change on the water pages for an hour | 1163, merged | app release |
| 4 | r2-spot-1 (and r8-serious-2, -3) | a slow read writes an old copy over new notes and photos | 1162, merged | app release |
| 5 | answers-7 | "Open Apr 1–Jun 14" on a creek closed on those days | 1175, merged | data build |
| 6 | answers-6 | worms and roe ticked as allowed on fly-fishing-only water | 1176, merged | data build |
| 7 | core-regs-3 | a visiting child near Creston is told only "permit" | 1178, merged | data build and app release |
| 8 | facts-3 | the Kitsumkalum River shown as 1.6 km long | 1179, merged | atlas build |
| 9 | facts-4 | lakes cut into parts show no fish, launch or depth | 1185, merged | app release |
| 10 | data-release-1 | a damaged saved file stops the phone app from ever opening | 1167, merged | app release (Mac test first) |
| 11 | worker-1 | one failed DFO page removes other regions' "A DFO rule to check" | 1165, merged | feeds worker deploy |
| 12 | r2-dfo-2 | a Province change typed into a short table row is skipped, and nobody is told | 1166, merged | feeds worker deploy |
| 13 | common-1 | the yearly update keeps last year's "Incl. Tribs" mark | 1161, merged | next yearly update |
| 14 | r6-ask-1 | searching for a dam opens open water 230 km away | 1177, merged | app release; side channels: data build |
| 15 | r6-combos-1 | "Opens Jul 1" where DFO closes the water to all fishing to Aug 31 (Tahltan River) | 1164, merged | app release |
| 16 | r3-gear-1 | "2 days' quota" over a fish whose possession limit is 1 day (Liard River Watershed bull trout) | 1187, merged | data build |

Merged = in main; the last ones on 2026-12-24. A user sees the fix only after the step in the last column.

## Second review (W69), 2026-12-22
Two reviewers read all the pull requests. Found and fixed: the retry of 1163 when the other file is lost, the per-region words of 1166,
the adult's permit in 1178, a missing test in 1176, and the honesty of RULINGS P12, T15 and P58 (1175, 1187).

## Owner
- [x] 2026-12-22 — The headline where salmon stays closed (1164, q-words-2)? → A, “Closed to all fishing until May 1. Salmon stays closed.”
  (2026-12-22). The DFO line on the Tahltan River (q-words-3) is answered A too, so 1164 waits for no words.
- [x] 2026-12-22 — Is the bait on fly-fishing-only water a bug (item 6)? → "Flyfishing implies artificial lure" (2026-12-22)
- [x] 2026-12-22 — Are the open dates on a closed creek a bug (item 5)? → "Need to figure out is those dates or the bar calendar is
  correct." (2026-12-22). The book and the stored closures say the bar is.
- [x] 2026-12-22 — Is the missing possession limit a bug (item 16)? → "Is it worded as if it is changing possession quota if so it should
  adjust the possession quota in app", then "Yes to the bull trout one" (2026-12-22)
- [x] 2026-12-22 — One branch and pull request per fix? → "Yes, one branch per fix" (2026-12-22)
- [x] 2026-12-22 — The DFO line on the Tahltan River (1164, q-words-3)? → "A: “DFO also closes this water to all fishing (a finfish closure),
  trout and other fish included”" (2026-12-22)
- [x] 2026-12-22 — A place in search not found on its river (1177, q-words-5)? → A, "We could not find that place on this water. Pick your
  part below.", with the note "cant we just fix this? this should never happen?" (2026-12-22). 1177 fixes it at the source: the next
  data build stores each place on its own river, and a place that opens no part stops the release. The line stays as a safety net.
- [x] 2026-12-22 — Where to say that a part's facts are the whole lake's (1185, q-words-6)? → "A: A line above the facts", with the note
  "yes but add disclaimer to bottom" (2026-12-22): the line above, and the same words in the small print under the facts.
- [x] 2026-12-22 — Wilkie Creek, closed all year: "Should the page still explain the exemption?" (1175, q-words-8) → "A: No, say nothing
  about it" (2026-12-22, RULINGS T15)
- [x] 2026-12-22 — A visiting child near Creston: "What should the second line say?" (1178, q-words-7) → "A: “Nothing else, if you fish
  with a licensed adult (16 or older)”" (2026-12-22)
- [x] 2026-12-22 — The box for in-season changes that did not load (1163, q-words-4)? → A, “In-season changes did not load. This page may miss
  a change or a closure. The app will try again soon.”, with the note "when is the threshold for this showing up? like if they were just in
  service then left that seems unreasonable but if they havent got a check in how long when will it show up ?" (2026-12-22). It shows only
  where no copy was ever saved. A time limit for old copies is r2-net-2's.
