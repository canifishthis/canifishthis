# T1147 — Release candidates: two review finds left after the build (the rc check by branch name; a misleading refusal)

Status: IN PROGRESS — 2b19ee8c8 (b012/5a). Item 1 done (a store build asks the rc check on any branch). Item 2 NOT done: the fix is in pipeline/release.py (`beyond_build_numbers`: a failed fetch of a missing commit should raise a refusal reading "this clone does not have commit <id>: git fetch origin --tags"), a file lane B may not touch; a real-git test (origin path removed, local clone lacking the rc commit) goes with it.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1147 | Release candidates: two review finds left after the build (the rc check by branch name; a misleading refusal) | IN PROGRESS (b012/5a) | 2b19ee8c8 | repo-move chat 2026-11-25, from the independent review of PR #257 |

Source: the independent review of T1062's build (PR #257, on main as 7139d1ae2), 2026-11-25; not fixed there.
1. The phone builds' rc check decides by BRANCH NAME (`deploy/lib/build-links.sh:160`): on a detached HEAD or a
   branch that is not a release branch it says "not asked", and no reason is required. Wanted: a build that will
   be uploaded to a store track always answers the rc check, or names its reason in the build record.
2. Production's tag check says "does not hold the data" when the local clone simply lacks the rc's commit. It
   still refuses (safe), but the words send the reader the wrong way. Wanted: "this clone does not have commit
   <id>: fetch tags" as its own case.
Also for T1062's notes: 0.9.0 passed production's tag check only because production ran (12:00) before its tag
was re-made (14:22); a production dry run of 0.9.0 would refuse today.

Acceptance: a real-git test for each case, failing without the change. Severity: low. Model: Sonnet. Size: S.
Owner: no.

Owner 2026-12-07, asked as a dialog: item 2 is built in a small follow-up PR after #705 merges (the release.py edit
and its real-git test), not in #705.
