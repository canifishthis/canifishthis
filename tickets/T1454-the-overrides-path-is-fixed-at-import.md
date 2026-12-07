# T1454 — The book-name overrides path is fixed when `covered.py` is first imported

Status: IN PROGRESS — found 2026-12-07 by the T1066 lane's pre-push hook; fix built; reviewed (no blockers); left (Claude): before_pr

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1454 | The book-name overrides path is fixed when `covered.py` is first imported | IN PROGRESS | fix/T1454-overrides-path-at-call | before_pr |

Source: the T1066 lane (2026-12-07) could not push: its pre-push hook ran `test_dfo_closures.py` and
`test_dfo_salmon.py` together, and two tests failed (`test_the_shared_overrides_file_is_actually_loaded`,
`test_no_override_uses_skip_any_more`). Reproduced on origin/main 545441fda+: the two files together give 2 failed;
`test_dfo_salmon.py` alone passes. CI and `before_pr.sh` miss it because the chunked runner puts the files in
different chunks.

## Cause
`pipeline/atlas/reach/covered.py` set `DEFAULT_OVERRIDES = CURATED.regulations.book_name_links` at import. A test
that points the curated root at a sandbox copy (`conftest.curated_root`, the review app's T422 sandbox) and is the
first to import `covered` fixes the constant to that copy for the rest of the process; every later reader (the DFO
matcher's CLI, `make_matcher`, the tests) reads the sandbox's file, or the real one inside a sandbox. That breaks the
sandbox's promise "every curated path the process reads is the copy (never a mix)", outside tests too.

## Fix
`covered.default_overrides()` returns the path at call time; `make_matcher`, the DFO matcher CLI and the tests call
it. No caller's answer changes while the curated root is the same.

## Noted, not changed
`pipeline/regs/dfo_salmon/match.py` loads `None` overrides when the file is missing
(`... if ....exists() else None`): a silent fallback against AGENTS 37 / W46. It decides which water a DFO row binds,
so changing it is its own reviewed change (Opus), not this fix.

## Built (2026-12-07)
- `covered.default_overrides()` replaces `DEFAULT_OVERRIDES`; its three readers call it: `covered.make_matcher`,
  `registry/build.py` (the atlas's override ids), `dfo_salmon/match.py` (the DFO matcher CLI); the tests too.
- `pipeline/tests/test_t1454_overrides_path.py`: the path follows a root moved after import; a first import under a
  sandbox does not keep the sandbox; `covered` holds no `Path` constant.
- Proof: `test_dfo_closures.py` + `test_dfo_salmon.py` together: 2 failed before, 226 passed after. Mutation (the
  path fixed at import again behind the function): all 3 new tests and the 2 old ones fail; restored, all pass.
  Nearby suites (atlas inputs, data flow gates, review reaches, curated writer): 99 passed; Tier 1 smoke passed.
- Review (independent, Opus, 2026-12-07): no blockers; one root gives the same path in every caller, so no answer
  changes. Taken: the constant check also catches a string path. The other module constants that fix a path at
  import are T1455.
