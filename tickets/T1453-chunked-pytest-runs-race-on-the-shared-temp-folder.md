# T1453 — Chunked pytest runs race on pytest's shared temp folder

Status: IN PROGRESS — found 2026-12-07 on #671's gate; fix built and reviewed; left (Claude): before_pr

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1453 | Chunked pytest runs race on pytest's shared temp folder | IN PROGRESS | fix/T1453-chunk-basetemp | before_pr |

Source: #671's `before_pr.sh` run, 2026-12-07 00:56 MST. Pipeline tier chunk 1 failed with rc=1 after every one of its
tests passed: pytest's session teardown (`_pytest/pathlib.py cleanup_dead_symlinks`) raised `FileNotFoundError` on
`$TMPDIR/pytest-of-<user>/pytest-current`.

## Cause
`scripts/pytest-chunked.sh` runs a pool of chunks at once (T1409), and every chunk, plus any other pytest on the
machine, uses pytest's default temp root `pytest-of-<user>/`. Each session ends by cleaning that root's numbered folders
and the `pytest-current` link; two sessions ending together both unlink the link and the second one raises. A gate then
fails with no failing test.

## Fix
Each chunk runs with its own `--basetemp` inside a folder made for the run, and that chunk's folder is removed when
the chunk ends (the whole folder on exit). No chunk touches `pytest-of-<user>/`, so neither the pool nor another
chat's pytest can race it, and test temp files no longer pile up in `$TMPDIR`.

## Done looks like
- The chunked runner passes `--basetemp` per chunk in both the pool and the one-at-a-time mode; a pipeline tier run
  passes; nothing new is left in `$TMPDIR/pytest-of-<user>/` by it.

## Built (2026-12-07)
- `scripts/pytest-chunked.sh`: one `pytest-chunks.XXXXXX` folder per run under `$TMPDIR`; chunk n runs with
  `--basetemp <it>/n` (both modes) and removes it when it ends; the folder goes on exit, on a stop too.
- Tried: `--files 2 --jobs 3` over five files that start child processes or use `tmp_path` (4 chunks, all passed);
  the run's folder was gone afterwards and the run added nothing to `pytest-of-<user>/` (two folders that appeared
  there were the #671 gate's, running at the same time on the old script).
- Review (independent, 2026-12-07): no blockers. Taken: the run stops if its temp folder cannot be made (an empty
  path would have made `--basetemp /1`), and a failed chunk keeps its folder, named at the end (pytest.ini keeps a
  failed test's tmp_path). Left: a SIGKILL or reboot leaves a `pytest-chunks.*` folder behind; nothing sweeps it.
