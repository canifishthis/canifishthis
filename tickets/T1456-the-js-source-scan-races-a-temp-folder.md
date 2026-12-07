# T1456 — The calendar gate's JS source scan races the app suite's temp folders

Status: IN PROGRESS — found 2026-12-07 on #675's gate; fix built; left (Claude): before_pr

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1456 | The calendar gate's JS source scan races the app suite's temp folders | IN PROGRESS | test/T1456-js-scan-skips-dot-dirs | before_pr |

Source: #675's `before_pr.sh`, 2026-12-07 02:41 MST: the pipeline tier failed
`test_dataflow_gates.py::test_gate_4_one_calendar_spec` with `FileNotFoundError` on
`app/apps/.t1058-Pq6zPb/app.config.js`. `before_pr.sh` runs the app suite and the pipeline tier at once;
`app/tools/gradle-memory.test.ts` makes a temp copy of the mobile project beside it (`apps/.t1058-*`, so its packages
resolve) and removes it; `_js_sources()` walked `app/apps` while the copy existed and read a file after it was gone.

## Fix
`_js_sources()` skips hidden (dot-named) folders: no tracked `.ts/.tsx/.js/.mjs` under its roots lives in one
(`git ls-files` checked 2026-12-07), and temp copies are never source.

## Built (2026-12-07)
- Proof: with a `.t1456-x/` folder holding a `.js` file under `app/apps`, the scan before the fix lists it, after the
  fix it does not; `test_dataflow_gates.py` passes.
