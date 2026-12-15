# T1525 — Dependabot alerts on runtime packages: bump the lockfile

Status: OPEN — from T1141's first alert read, 2026-12-11

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1525 | Dependabot alerts on runtime packages: bump the lockfile | OPEN | — | read each alert's parent (`pnpm why`), bump or override, `pnpm install` refreshes the lockfile, app tier green; shipped packages first (Claude); plus T1526 (merged, T1599) |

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
