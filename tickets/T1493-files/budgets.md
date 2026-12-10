# T1493 — Line budgets that never need raising (owner 2026-12-09)

Owner: "a couple keep needing to be increased ... docs that will grow like the release summary stuff should have
maybe instead lines per release number and then other docs like tickets that each have a line limit that will never
grow ... this has been a pain point". Measured: `app/tools/check-size.mjs` changed in 50 commits from 11-25 to 12-09
(~3 a day), most of them a raised number, a new exception, or a lowered one after a cut.

## Why they keep moving

Today's guard mixes three kinds of limit, and only one of them is stable:
- **Per-file caps** (ticket 150, page 150, README 80, START-HERE 30, restart 60): stable; a file that hits one is split.
- **Growing logs held by one total cap** (CHANGELOG 1200, decisions 650, OWNER-RULINGS 408, RULINGS 476, STATUS,
  release runbooks): they grow with every release by design, so the cap must rise or someone must cut by hand.
- **Repo-wide totals** (`readingLines` 11,761, `treeLines` 26,537, `treeFiles` 1,700): every new page or ticket spends
  them, so parallel PRs collide (T1228) and the number rises (1,700 files on 11-30).
- Plus **exception maps** (TICKET_OVER, PAGE_LONG, README_LONG): each a per-file number edited by hand, up and down.

## The design: every limit is per unit, and growth is archived by a program

1. **Fixed-size files keep a fixed cap, no exceptions.** Tickets, pages, READMEs, restart pages, START-HERE. Over the
   cap = split by subject into `Tnnn-files/` or a sibling page; the exception maps go (TICKET_OVER first: T1029 396,
   T1041 321, T1072 165 are cut or split once).
2. **Growing logs are budgeted per entry and per window, never in total.** CHANGELOG: each release entry ≤ N lines
   (e.g. 40), the file keeps the newest 2 minor versions (T1490); older versions move by program to
   `docs/archive/changelog/<major.minor>.md` (a look-up file, uncounted). The same shape for STATUS (newest entry),
   the decision log and the rulings: entries carry a date or version, each ≤ N lines, and the oldest roll into a
   dated archive page when the live window is full.
3. **The archiving runs by itself, at the moment growth happens:** `release --cut` archives the changelog and status;
   closing a ticket (`ledger.mjs --archive`, already built) removes its file, so `treeFiles` stays flat; a decision
   log roll is part of `make check`'s fix hint. Nobody raises a number to make room.
4. **Repo-wide totals become report-only.** `readingLines`, `treeLines`, `treeFiles` print a trend line in CI's summary
   and the weekly table (plan step 0); they never fail a PR. The required-reading set stays capped page by page
   (AGENTS 450, START-HERE 30, README 80) because each chat pays for those lines.
5. **AGENTS.md at 450** (T1493 item 8): either a new rule replaces an old one, or AGENTS keeps a core and moves
   topic rules to pages read on demand (Q9).
6. **Pictures** keep their byte total (git keeps them forever): the one total that stays a gate.

Result: a raise is never the fix for growth. A budget failure means one entry or one file is too long, and the
failure names the split or the archive command. Proof: two weeks with no commit raising a number in check-size.mjs.
