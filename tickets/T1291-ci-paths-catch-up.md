# T1291 — CI paths: outreach pages, loose Python files and three app-test inputs

Status: DONE (6cde4c0cb)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1291 | CI paths: outreach pages, loose Python files and three app-test inputs | DONE | 6cde4c0cb | —; CI is still looser for docs / tickets files that are not .md, .py or a claim: the note in scripts/ci_paths.py says exactly that |

Owner 2026-11-28: "Before the cut but maybe we don't need a gate run or extra review. All changes here should go in together too before cut". Work: docs/seo/outreach/** to the app area; docs/**/*.py and tickets/**/*.py to the pipeline area; the three app-test inputs (store-shots creative, README.md, pipeline/tests/test_answers_26.py); then the note in scripts/ci_paths.py that CI is looser goes.
