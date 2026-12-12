# T1530 — Data build speed, round 2: what step 13 left (T1493 step 14)

Status: OPEN — 0.12.1 data build speed lane (owner 2026-12-11: data build and 0.12.1 UI side by side)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1530 | data build speed round 2: profile main, rank what is left, build the owner's pick with byte parity | OPEN | perf/T1530-data-build-speed-2 | merge the PR (N1-N7 + P2 built; parity proven, full build CPU −20%) |

Source: owner 2026-12-11, the T1493 step 14 brief: "Profile current main once (atlas + deliver, cProfile, via
heavy.sh). Write a short ranked list of what is left, split 'no pool' (algorithm work: apply_rehomes,
stamp_drawn_banks, coast, ...) and 'needs a process pool' (area cuts, card_check/answers, tiles per-zoom prep), with
estimated savings and memory cost. Ask the owner by question dialog which to build (pools are a new opening: his word
first). Build each beside the live atlas, prove parity with full builds, second review, PR + before_pr --enqueue."
Step 13 (#817, #820) is `T1493-files/lane-s13.md`.

## Rules (same as step 13)
Build beside the live atlas with `--side`; heavy jobs only through `scripts/heavy.sh`; byte parity per stage
(`treediff`, graph.pkl by content) and before/after CPU (user+sys); never the LLM parser; never prod.

## Work
1. Baseline: one profiled full side build of main 1c32ddc32 (`side-t1530-base`, every stage under cProfile). Its
   outputs are the parity reference; its profiles rank what is left.
2. Ranked list (`T1530-files/ranked.md`), "no pool" and "needs a process pool", each with savings and memory cost.
3. Owner pick by question dialog.
4. Each picked item built beside live, a full side build equal to the baseline, CPU before/after; second review; PR.

## Owner
- [x] 2026-12-11 — which items to build (question dialog on `T1530-files/ranked.md`): no-pool set "All seven (Recommended)" (N1-N7);
  pools: "P2 bundle gauges in a child (Recommended)" only. Not P1 (card_check/answers pool), P3 (tiles pool),
  P4 (atlas pool, A6).

## Result
N1-N7 and P2 are built. A full side build equals the baseline in every stage: graph.pkl by content; the release
differs only in the card gate's `code_sha` and the ids built from it. In an unprofiled same-load pair the full build
went from 6343 to 5065 s CPU (−20%) and from 5139 to 3859 s wall (−25%). Peak memory rose from 12.5 to 14.3 GB.
Numbers and review notes are in `T1530-files/ranked.md` ("Result"). Follow-ups: T1538, T1539.

## Acceptance
Every stage's outputs equal to the baseline (graph.pkl by content, every other file sha256 but path/time fields);
CPU time of the changed stages lower, measured as a same-load pair. Size: M. Owner: picks the items.
