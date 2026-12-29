# T1525 — Dependabot alerts on runtime packages: bump the lockfile

Status: PARTIAL — 9c57fe834: runtime patch bumps by overrides; left (Claude): the major-jump alerts (css-what 6 to 8, minimatch 10 to 11, glob 14) wait for their parents (T1141 policy)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1525 | Dependabot alerts on runtime packages: bump the lockfile | PARTIAL — patch bumps in | 9c57fe834 | read each alert's parent (`pnpm why`), bump or override, `pnpm install` refreshes the lockfile, app tier green; shipped packages first (Claude); plus T1526 (merged, T1599) |

Release: next release
Affects: both apps

Source: T1141 (CodeQL and Dependency Graph first results, read with `gh api` on 2026-12-11).
Open Dependabot alerts on `app/pnpm-lock.yaml` (66 open in all; the lockfile holds the versions in parentheses):
cross-spawn (7.0.6; critical, fix 7.1.0, high 7.1.1), shell-quote (1.10.0; critical, fix 1.11.0), ws (7.5.13 and 8.21.3;
high, fix 7.5.14 / 8.23.0), node-forge (1.4.0; 8 high, 12 medium, 7 low, fix 1.4.4), zod (4.6.7 is above the alert's 4.6.6 line:
re-read it), compression (1.8.1; high, fix 1.8.2), brace-expansion (5.0.9; high/medium, fix 5.0.11+), css-what, glob,
minimatch (medium). Most are transitive (Expo / Metro / tooling); find each parent with `pnpm why`, then bump the parent or use a
pnpm `overrides` entry. No major-version jump goes in as it comes (T1141 policy). Run the app tier.

Severity: high (one critical). Size: S. Owner: no.

## Merged in 2026-12-15 (T1599): T1526 — Dependabot alerts on dev-only packages: undici, vite, vitest, tinypool
From tickets/T1526-dev-dependency-security-bumps.md (full text in the archive after the next archive pass).
1. Dev-only Dependabot alerts in `app/pnpm-lock.yaml`: undici 8.10.1, vite 7.3.6 (fix 7.3.7), tinypool 1.1.1 (2 critical; fix is a major, own lane), vitest and @vitest/mocker (fix 4.1.11+; vitest 3 to 4 is T1174, folded into T1493 step 12), terser, source-map-js. None ships in the app.
2. vite and undici patch bumps now; tinypool and vitest majors with T1174. No major jump goes in as it comes (T1141 policy). Size S.

## 1.0.1 (2026-12-16): the runtime alerts read again (`gh api dependabot/alerts`, 66 open)
Overrides added in `app/package.json` (same major each, `pnpm install` refreshed the lockfile): cross-spawn 7.0.6 to 7.1.1 (#133 critical, #140, #141), shell-quote 1.10.0 to 1.11.0 (#28 critical), ws 7.5.13 to 7.5.14 and 8.21.3 to 8.23.0 (#136, #137), node-forge 1.4.0 to 1.4.4 (#44-#65, #134, #139), compression 1.8.1 to 1.8.2 (#26), brace-expansion 5.0.9 to 5.0.12 (#20-#22), semver 6.3.1 to 6.3.2 (#146), glob 13.0.6 to 13.0.7 (#131). Each is a patch or minor of the same line; the app tier ran on the new lockfile.
NOT bumped, each a MAJOR jump that no override of ours should force (T1141 policy): css-what 6.2.2 to 8.1.0 (#143-#145), minimatch 10.2.6 to 11.0.x (#56, #135), glob 14.0.6 (#132, #142: the fix for the 13.0.5-14.0.5 range is 14.x). #35 zod: the lock holds 4.6.7, above the alert's `< 4.6.6`: stale, it closes on Dependabot's next scan. Dev-only, patch bumps by override too (vite 7.3.7 to 7.3.8, #148 critical and #29-#33; undici 8.10.1 to 8.12.2, #11-#43): both inside the line the lockfile held. NOT touched (majors, T1526 / T1174 / T1493 step 12): vitest and @vitest/mocker, tinypool (#24, #25 critical, a major), terser, source-map-js.

## Owner
- [x] 2026-12-29 — may this come after 1.1.0 (asked with a list of 15 leftovers)? "All of these seem good but we will want to go through
  them before working on them to make sure after 1.1.0 is out". Not to be started before he has gone through it.
