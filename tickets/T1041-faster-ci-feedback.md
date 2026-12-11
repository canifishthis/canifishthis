# T1041 — A red CI run or a review finding stops costing an hour or two

Status: DROPPED — folded into T1493 (owner 2026-12-09: "kill all other cicd tickets and combine them"); its open work is in tickets/T1493-files/folded.md. Open owner lines moved to T1493 "Owner" on 2026-12-09.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1041 | A red CI run or a review finding stops costing an hour or two: related tests on push, `scripts/before_pr.sh`, a report-only mutation job, merge-queue-ready workflows; the org move after 0.9.0 | DROPPED | 0a44b1c75, 4ed75f4a1, de8268ac1, 49081552b, 0dfb92695, 3d06be883, 43cec978d, 1583fe40c, e4004679f | folded into T1493 (T1493-files/folded.md) |

History moved by subject (the ticket holds the ask, the state and the owner block): `T1041-files/built-and-reviewed.md` (what was built for 0.9.0 and the review lows); `T1041-files/measured-transfer-and-ledger-rows.md` (the measurements, the transfer checklist, the follow-ups and the one-file-per-row design).

Source: owner 2026-11-23 (the 0.9.0 batch chat): a red CI run or a bug found in review cost an hour or two each.

## Why we lost time (checked)
- Both red CI runs of 2026-11-23 were checks the versioned pre-push hook skips (`before_push.py --changed --pre-push
  --no-tier`):
  - **#63** (run 45263371732, head 756e75240, a merge of main): `app/packages/core/src/tabSources.ts` throws on a rule
    index with no `byKey`; ui-native's `WaterScreen.tidal.test.tsx` failed ("regsSourcesOf: the rule index has no
    byKey"). The hook ran only the app tree scanners, never the tests of other packages that import core.
  - **#67** (runs 45233073084, 45239324023): `pipeline/deliver/answers/display/decided.py` and `passage_boxes.py`
    changed; `test_local_closures.py`, which imports `decided` directly, failed in the no-data tier the hook leaves to
    the PR (`--no-tier`: the ~10 min tier outlived git's push connection, SIGPIPE, 2026-11-22).
- Reviews kept finding W46 silent fallbacks and new branches with no test that can fail (rule 33).
- Stacked PRs (#67 -> #63 -> #69 -> #71) each waited, then needed main merged in and another full CI run (~14 min
  pipeline, ~7 min app).

## Owner answers 2026-11-23 (verbatim)
- Local checks: "Both (Recommended)": related tests before each push + full app suite and pipeline tier once before
  opening the PR.
- Mutation in CI: "Report only (Recommended)": on changed lines, Stryker for app TS, mutmut for Python; non-blocking.
- PR chains: "Merge queue (Recommended)".
- Timing: "All now" (built before the 0.9.0 cut).
- Merge queue needs an org (the repo is personal, HorvathDawson, public): "Move to a free org (Recommended)". The
  transfer is the owner's click.
- Later that day: "i think we should do repo move after m0.9.0". So for 0.9.0: items 1-3, and the `merge_group`
  triggers (they change nothing until a queue exists); the move, the slug flip and the merge-queue ruleset are the
  post-0.9.0 follow-up below. No code change that depends on the move.

## Owner

- [x] 2026-11-25 — Repo move to `canifishthis/canifishthis` (org made 2026-11-25 13:11) → done by you, the transfer and the rename at about 15:15, before the staging run ended (repo-move chat's 15:25 report); the new `GITHUB_DISPATCH_TOKEN` is set on both workers and staging answers ok.
- [x] 2026-11-25 — After the move: your OK on the merge-queue ruleset change → "Queue + restore bypass" (your pick in the dialog; the merge queue is ON, the main ruleset's admin bypass put back, 2026-11-25 about 15:24).
- [x] 2026-11-25 — Rename the repo too → "Rename now (Recommended)" (2026-11-25); second collaborator account → "Drop it"; org settings → "I set them as listed".
- [x] 2026-11-25 — When to move → "Yes, move now, re-cut 0.10.0 after" (2026-11-25 15:14). Earlier (2026-11-23): merge queue "Merge queue (Recommended)", free org "Move to a free org (Recommended)", "i think we should do repo move after m0.9.0".
