# T1783 — "May be kept" agrees with the fish list, and a gate holds it

Status: IN PROGRESS — the pull request below, after PR 1175

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1783 | "May be kept" agrees with the fish list, and a gate holds it | IN PROGRESS | — | the pull request, then the next data build |

Release: this release
Affects: data

Source: the ease of use check and the bug hunt of 2026-12-22 (r10-prs-rules-1; on the findings page isbug-fix-serious-1).

## What was wrong
On 54 waters the page said "Trout and char may be kept Nov 1–Mar 31" (another river's exemption, carried up its tributaries) and, for
the same day, "Release every one here". The fish list is right and the line was wrong:
- 50 streams of Trout Lake: "Bull trout catch and release" (p.40), all year. The Duncan and Lardeau rivers' lines named bull trout.
- Bannock Burn, Hoder Creek, Robertson Creek and the upper Little Slocan River: Little Slocan Lake's row lifts the Slocan River's
  release (p.38), not the region's own of Nov 1–Mar 31. The line said "all year".

PR 1175 (T1658) took out the closed days. This takes out the days of release, fish by fish.

## What changes
- `display.section.no_keep_days`: the days a gate, closing or releasing, speaks for a fish, for hatchery and wild fish alike. The
  line leaves out those days and those fish. Nothing left: no line.
- Trout Lake's streams: the Duncan's bull trout line goes; the Lardeau's reads "Rainbow trout, cutthroat trout, brown trout, lake trout
  and brook trout may be kept Nov 1–Mar 31". The four Slocan waters: "Trout and char may be kept Jun 15–Oct 31".
- The gate `answers.inherited_check`, inside the card gate: it reads each line's words back into fish and days and holds them against the
  fish list, for every water and every day. A conflict, or words it cannot read, stops the data build. The stamp counts the lines read.

- Not covered on purpose: a fish that must be released by its size or by a share of 0 (22 of 32,268 fish and part pairs on staging, none
  with such a line). If a later book gives one a line, the gate stops the build and names it.

## Checked
A second reviewer (W69) held the new days against every stored answer: no wrong line, and no fish or day that may be kept is dropped.
On the staging release's stored answers (19,797 waters, 87 lines on the pages): the gate finds 46 conflicts in today's lines, those T1658
mends among them. With this fix's lines, remade from the same stored verdicts, it finds none. No data build was run.

## Owner
- [x] 2026-12-22 — "May be kept" on 54 waters where the fish must be released: a bug? → "yes", for “Yes, fix it, and add the test :: The box no
  longer names days and fish that you must release. A new test compares every box with the fish list, for every water and every day. The
  data build stops if they do not agree.” (2026-12-22). Before it he wrote: "need more evidence for this. what is causing the closure
  initially ? also this should be something a test would catch conflicts in a page?"

## Mac
- [ ] After the next data build: Asher Creek's page names no bull trout beside "may be kept"; Bannock Burn says "Jun 15–Oct 31".
