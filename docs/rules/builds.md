# Rules: builds, tests, bot pull requests

Part of [`AGENTS.md`](../../AGENTS.md), same force. Its one-line form of each rule is a reminder, this page is the rule. A new rule's id goes in both places.
Read whole before a build, a heavy job, a full suite, a release or a bot pull request.

## Builds and tests

17. **Never rebuild the live atlas to test a change.** Build beside it (`python -m pipeline build --atlas` writes
    `<build>_next`; `--side DIR` for a side build) and compare with `pipeline/tools/audit/build_parity.py`. Stage
    timings are `python -m pipeline build --status`, never a number written here.
18. **Test tiers, and heavy jobs.**
    - Tier 0 is the file you touched; Tier 1 `scripts/test-smoke.sh` (the smoke set is chosen by rule in
      `pipeline/tests/smoke.py`, no hand list); Tier 2 `scripts/test-full.sh` through `scripts/heavy.sh`, at
      milestones or before a merge. Test what changed while iterating; whole suites once at the end.
    - A plain `pytest` is CI's no-data tier; its NOT RUN line (hidden by rtk's filter: `rtk proxy` shows it) counts the
      data tests left out. With builds, Tier 0 adds `--with-data`. `slow` tests, where the determinism and
      full-build guards live, are left out either way: Tier 2 runs `-m slow` explicitly. Runner scripts source
      `scripts/test-env.sh`.
    - **Heavy jobs** (atlas build, reach run, `pipeline.deliver`, tile builds, full pytest, emulators and simulators)
      run as `scripts/heavy.sh <label> <min free %> -- <cmd>`; it decides how many run from free memory (a spike
      pauses, then stops, the newest job; `HEAVY_LOCK=<slot>` pins one lane). Ask `scripts/heavy.sh --status` before
      deciding a job died or starting it again; an identical job is refused while one waits (`--again` to mean it).
    - **Release day (T1161):** while a release holds the main checkout, no other chat runs heavy jobs, emulators or hook tests, or edits the repo.
19. **Determinism is a precondition.** Sorted iteration everywhere; no clocks in output. The reach builder's digest
    and the atlas build are identical across runs; a diff between two builds is real signal.
20. **Bump `pipeline.atlas.reach.cache.POLICY_VERSION`, with a changelog line, when `classify.py` changes an
    outcome.** A test fails if it goes stale.
20a. **Fast-fail first, and it grows.** Before any long job (build, release, store build, emulator, full suite), run
    `scripts/fast-fail.sh`, the cheap checks that stop a doomed job in a minute or two. The release preflight and
    the store builds run it themselves (their escape `--no-fast-fail REASON` prints its reason); `scripts/heavy.sh`
    does not, so for any other long job you run it. A step that reads this machine's data rather than the code is
    a `data: …` step, run only by the data release. **A late failure a cheap check could have caught gets that
    check added to `scripts/fast-fail.sh` in the same change as the fix**, with a comment naming what it caught.
39. **The mill and the guards are separate tiers.** The mill (fetch, build, match, bundle, tiles) is heavy and run by
    hand a few times a year. The guards (`pipeline-ci.yml`, `app-ci.yml`, `feeds-worker-ci.yml`, `docs-ci.yml`)
    take seconds on every push. Never add a CI step that needs `graph.pkl`: a hosted runner has 14 GB of disk and
    one build directory is 10.

## Bot pull requests

W70. **Bot PRs and scanner alerts (T1141).** `.github/dependabot.yml` names the ecosystems, groups minor and patch (not React Native, Expo or `@rnmapbox/maps`: each alone), never touches `constraints.txt` (T416); no bot PR is auto-merged.
    The chat that owns the next release reads the bot PRs once per release, never during one in flight; a security update lands within a week; a major bump is a ticket with its own lane. Alerts become tickets by severity or are closed with a reason in T1141.
