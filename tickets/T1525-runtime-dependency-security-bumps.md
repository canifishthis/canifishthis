# T1525 — Dependabot alerts on runtime packages: bump the lockfile

Status: OPEN — from T1141's first alert read, 2026-12-11

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1525 | Dependabot alerts on runtime packages: bump the lockfile | OPEN | — | read each alert's parent (`pnpm why`), bump or override, `pnpm install` refreshes the lockfile, app tier green; shipped packages first (Claude) |

Source: T1141 (CodeQL and Dependency Graph first results, read with `gh api` on 2026-12-11).
Open Dependabot alerts on `app/pnpm-lock.yaml` (66 open in all; the lockfile holds the versions in parentheses):
cross-spawn (7.0.6; critical, fix 7.1.0, high 7.1.1), shell-quote (1.10.0; critical, fix 1.11.0), ws (7.5.13 and 8.21.3;
high, fix 7.5.14 / 8.23.0), node-forge (1.4.0; 8 high, 12 medium, 7 low, fix 1.4.4), zod (4.6.7 is above the alert's 4.6.6 line:
re-read it), compression (1.8.1; high, fix 1.8.2), brace-expansion (5.0.9; high/medium, fix 5.0.11+), css-what, glob,
minimatch (medium). Most are transitive (Expo / Metro / tooling); find each parent with `pnpm why`, then bump the parent or use a
pnpm `overrides` entry. No major-version jump goes in as it comes (T1141 policy). Run the app tier.

Severity: high (one critical). Size: S. Owner: no.
