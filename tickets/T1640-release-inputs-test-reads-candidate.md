# T1640 — A release-inputs test reads the machine's CANDIDATE pointer

Status: OPEN — fix built (PR to land)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1640 | A release-inputs test reads the machine's CANDIDATE pointer | OPEN | — | PR to land; close by docs(T1640) |

Release: this release
Affects: repo only

Source: `make test-all` on main 3c3ddc1d5 (Mac chat, 2026-12-19, owner: "Yes, after #1109 merges (Recommended)").

## What happened
`test_release_inputs.py::test_the_tools_are_asked_in_preflight_and_again_at_stage_7` calls `release.check_inputs`, which
reads `read_pointer("CANDIDATE")` from the real release root. CI and a fresh clone have none, so it passed there; on a
Mac that ran `build --hold-latest`, `data/release/CANDIDATE` exists and the machine-state guard (`machine_state.py`)
failed the test for reading an untracked generated path (AGENTS W46 test anchors).

## Fix
The test points `release.release_root` at an empty `tmp_path`. Proved with a scratch `data/release/CANDIDATE`: before,
1 failed; after, 1 passed. No pipeline code changed.
