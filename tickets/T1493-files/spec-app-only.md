# T1493 spec: a change to `app/` alone runs only the Python tests that may read it (CI review, 2026-12-21)

Owner, verbatim, on the review's two proposals (staging deploys that work; this one): "I think do both tho".

**Why.** 86 of the 138 merges of 12 to 22 December that ran the pipeline suite did so only because of `app/**`: 4 runners each,
on the pull request and again in the merge queue, and 20 jobs at once is all GitHub Free gives.

**What.** `scripts/ci_paths.py scope`: a pull request or merge group whose paths in the pipeline area are all under `app/` runs
`pytest --app-only` on 2 runners: the files in `pipeline/tests/app_only.json`. Every other change, every push to a release
branch and every run by hand runs all of them on 4. The `check` job (the guards) is unchanged.

**What keeps the list true.** `pipeline/tests/app_only.py`, on every full run: a test file NOT on the list fails when it opens or
lists anything under `app/`, or starts a child process that can see the repo. New test files are not on the list, and their
own pull request is a full run, so one that needs `app/` is told there.

**How the list was made.** The whole no-data tier was run with `app/` taken out of the checkout: every file with a failure is on
it. Then the guard was run over the rest, and what it refused was added. `test_dfo_live.py`'s one test of the app's golden moved
to a file of its own, so the 3 minutes beside it are not run for an app change.

**Its proof is its own.** A cut run leaves `green-pipeline-app-<tree>`, not `green-pipeline-<tree>`: it lets a merge group skip the
tests only when that group is app-only too, so a pull request stacked on an unproved pipeline change cannot vouch for it.

**Not seen by the guard:** an `exists()` / `stat` probe, native code (GDAL), a `multiprocessing` spawn pool. The second review found
none that touches `app/` in today's unlisted tests. A new one would be missed until the next full run after the app change; a release
branch always runs everything.
