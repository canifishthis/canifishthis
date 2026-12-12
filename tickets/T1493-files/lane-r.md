# T1493 lane R — step 8 part 3: tester feedback's "Fixed in" from the tag (2026-12-10)

## Done (this PR)

- `pipeline/feedback_fixed_in.py --tag <tag> [--dry-run]`: a row whose ticket(s) are DONE at the tag (the ticket's
  `Status:` line in `git show <tag>:tickets/...`, or a DONE line of `tickets/closed.tsv` once archived) gets "Fixed in"
  set. rc tag: `X.Y.Z (pending, in rc.N)`, Status stays. Release tag: `X.Y.Z` and Status `fixed` (`declined` and
  `fixed, owner read pending` stay). Only those two cells change; a rerun changes nothing.
- Left alone and listed: `T1426 #1` sub-items, `(folded into ...)` / `(follow-up ...)` cells, several tickets with one
  open, declined rows, rows whose "Fixed in" already says something else (older version, data r-id, worker deploy).
- `make rc`: new last step `fixedin` (after `notes`); `DRY=1` prints the would-be changes. The closing line says the
  log changed and goes in the same push as build-apk's versionCode commit.
- `make fixed-in TAG=v<x.y.z> [DRY=1]` for a release tag. `release-by-hand.md` Step 8, `README.md` upkeep and the
  "Fixed in" column rule use it.
- Tests: `pipeline/tests/test_feedback_fixed_in.py` (fixture table, rc vs release tag, undecidable rows, rerun) and
  one `test_rc.py` case; the `repo` fixture there gained a log file.

## Not verified

- No real `make rc` ran. The step ran only in the temp-repo test.
- Today (v0.12.0-rc.1): would set 10 rows (F42, F61, F62, F65, F67, F68, F69, F76, F77, F78) from
  `0.12.0 (pending)` to `0.12.0 (pending, in rc.1)`; 18 listed as left alone. Nothing was written.
- A ticket closed after the rc tag (T1493's own rule: the tag is the truth) waits for the next rc or the release run.
