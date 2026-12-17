# T1141 — Dependabot and code scanning are on: how their PRs and alerts are handled

Status: PARTIAL — 2026-12-11 (after 1.0.1 (tooling; T1606) lane B): `dependabot.yml`, policy line W70, fflate pin and the first alert read are done; left (Claude): the alert tickets T1525-T1528; PR #250 was closed 11-25, so its decision is moot
CI/CD part folded into T1493 (owner 2026-12-09): dependabot.yml, the policy line, CodeQL first results; see tickets/T1493-files/folded.md. The rest stays here.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1141 | Dependabot and code scanning are on: how their PRs and alerts are handled | PARTIAL — 2026-12-11 lane B: file, policy W70, fflate pin, alert read done | | alerts live in T1525 (runtime deps), T1526 (dev deps), T1527 (ReDoS in shipped code), T1528 (review tool); PR check on `.github/dependabot.yml` once merged |

Release: next release
Affects: repo only

Source: the repo-move chat's snapshot compare after the transfer, 2026-11-25 15:25. The owner turned on Dependabot
security updates, and GitHub's CodeQL and Dependency Graph workflows now exist on the new repo; his words: "I turned
them on, keep". Dependabot has already opened PR #250 (vite 5.4.21 to 8.3.8, a three-major jump, no auto-merge).
Related: T1041 (the move), T1081 and the hardening chat (they will meet more of these), T1100 (open-source
notices: the dependency list changes), `no-github-schedules` (these two are GitHub's own scheduled services, kept
by the owner's word: the rule's one exception, written here so nobody removes them or adds others on its strength).

## Work
1. A short policy in AGENTS.md: who looks at a Dependabot PR and when (proposed: the chat that owns the next
   release, once per release, never during a release in flight); security updates within a week; a major-version
   bump is never merged as it comes: it becomes a ticket with its own lane and the full app tier; nothing from a
   bot is set to auto-merge; a `dependabot.yml` that groups minor and patch bumps and names the ecosystems (pnpm
   workspace, pip, GitHub Actions, Gradle).
2. PR #250 (vite 8): held. Decide: close it with a note and ticket the upgrade properly, or keep it open as the
   reminder. The web bundle's size budgets (T1136) and the store-shots export depend on vite.
3. CodeQL: read its first results; alerts become tickets by severity; say which languages it scans and what its
   runs cost in wall time on a PR (it must not slow the merge queue: not a required check unless the owner says).
4. The first Dependency Graph alerts: list them; a real security alert in a shipped dependency goes into the next
   release.

Acceptance: the policy is in AGENTS.md, `dependabot.yml` is on main, #250 has a decision, and the first CodeQL and
dependency alerts are each a ticket or closed with a reason. Severity: low (medium if a first alert is real).
Model: Sonnet (Opus for a major upgrade's lane). Size: S. Owner: no (he sees the policy).

## 2026-11-25 15:45: paused until 0.10.0 is out; how to turn them back on
Owner (relayed by the repo-move chat): "Pause both until 0.10.0 is out". Dependabot security updates: off, by
him (the repo switch). CodeQL default setup was forced by the ORG security configuration
`canifishthis-org-config-1` (id 303766), not a repo switch; with his "you can change it" the repo-move chat set
its `code_scanning_default_setup` to disabled at 15:43. Back on after 0.10.0: that one field to enabled, and the
repo switch for Dependabot security updates (an owner item, 2026-11-25 afternoon). PRs #250, #252 and #254 were closed.

## 2026-11-26: on again; the planning chat owns the bot PRs
- Turned on early, on the owner's word ("you can do it for me", 2026-11-26 02:07): the org security configuration
  303766 has dependency graph, Dependabot alerts and Dependabot security updates enabled. CodeQL (the same
  configuration's `code_scanning_default_setup`) was turned on 2026-11-26 11:32 MST on his pick, after the rename (#310).
- Owner, 2026-11-26, verbatim: "you own them and subagents will manage them. also you can use subagents to close out
  cchats that were very close and dont deserve their own full agent".
- The night's PRs: #291 (esbuild + vite in the review tool's frontend) closed 2026-11-26; #292 Pillow 13 merged on his "Merge
  now"; #305 vitest 3 to 4 closed (it fails a test: T1174); #307 fflate 0.8.2 to 0.8.3 merged on "Fix the lockfile,
  merge".
- Finds: there is no `.github/dependabot.yml` on main; a pnpm PR arrives without `app/pnpm-lock.yaml` (#307 was fixed
  by hand); the root `app/package.json` still pins fflate 0.8.2, so two versions coexist (the follow-up: pin the root to the same fflate, one version; no separate ticket, 2026-11-26).
- Pillow 13 (#292) may change the bytes of the next release's synopsis copy and bathymetry TIFFs (T416): the re-cut
  may need its release-backed pins re-recorded.

## 2026-12-11 lane B: what is done, with evidence
- `.github/dependabot.yml`: github-actions (as before) + npm (`/app`, the pnpm workspace) + pip (`/` only: the review backend reads `-c constraints.txt`, which T416 edits by hand) +
  gradle (`/app/apps/mobile/modules/*/android`, the four native modules' build.gradle: the only tracked Gradle files); weekly Monday, 7-day
  cooldown, minor and patch grouped per ecosystem (npm leaves out react, react-native*, expo*, @rnmapbox/maps: single PRs), majors left as their own PRs, no auto-merge anywhere. Unverified until the file is on main:
  that Dependabot reads `constraints.txt` (the pip pins live there, T416); if it does not, pip PRs will be few.
- Policy line: AGENTS.md W70. fflate: root `app/package.json` 0.8.2 to 0.8.3, `app/pnpm-lock.yaml` now holds one fflate (0.8.3).
- CodeQL (default setup, `gh api .../code-scanning/default-setup`): languages actions, c-cpp, javascript-typescript, python; query suite
  default; weekly schedule plus PRs and main pushes. Wall time on a PR 3.4 to 4.3 min (runs #814 #817 #818 #819), main 4.5 to 6 min; it
  runs beside the other checks and is not in `scripts/ci_paths.py` REQUIRED, so it does not hold the queue.
- CodeQL first results: 118 open alerts (62 in tools/build scripts, 18 in tests, 38 in shipped code). Dependency Graph: 66 open alerts, all
  in `app/pnpm-lock.yaml`. I changed no GitHub setting and dismissed no alert.
  - Ticketed: Dependabot runtime packages T1525 (cross-spawn, shell-quote critical; ws, node-forge, compression, brace-expansion high);
    dev-only T1526 (undici, vite, tinypool critical dev-only, vitest); CodeQL ReDoS in shipped code T1527 (24 js, 5 py); review tool T1528.
  - Closed with a reason (leave them open in GitHub until the owner dismisses; reasons recorded here): `js/bad-code-sanitization` x32 and the other
    build-script alerts in `app/tools/*.mjs` (dev scripts run by us on our own input, never shipped); the 18 alerts in test files (a test
    asserts on strings it builds); `js/xss-through-dom` x6 in `app/fixtures/reference/page_v36.*` (a frozen reference fixture, not shipped);
    `*incomplete-url-substring-sanitization` x3 (`app/workers/feeds/src/notify.ts:27`, `pipeline/gauges/feed/notify.py:68`: they choose a payload
    shape from our own configured webhook URL, no trust decision; `parity/gauges/fixtures.py:207` is test parity code); the `js/path-injection` x6 in
    `app/tools` build scripts (argv from the owner).
- PR #250 was closed 2026-11-25 (above), so its decision is moot: the vite 8 upgrade has no open PR.

## Owner

- [x] 2026-11-25 — Dependabot security updates and CodeQL → "I turned them on, keep" (2026-11-25, repo-move chat); Dependabot PR #250 (vite 5 to 8) is held until 0.10.0 is out.
- [x] 2026-11-26 — Who handles the Dependabot PRs (#292, #305, #307) → "you own them and subagents will manage them. also you can use subagents to close out cchats that were very close and dont deserve their own full agent" (2026-11-26)
- [x] 2026-11-26 — Pillow 13 (#292) → "Merge now"; fflate (#307) → "Fix the lockfile, merge" (2026-11-26)
