# T1526 — Dependabot alerts on dev-only packages: undici, vite, vitest, tinypool

Status: OPEN — from T1141's first alert read, 2026-12-11

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1526 | Dependabot alerts on dev-only packages: undici, vite, vitest, tinypool | OPEN | — | vite and undici patch bumps now; tinypool and vitest majors with T1174 (T1493 step 12) (Claude) |

Source: T1141 (CodeQL and Dependency Graph first results, read with `gh api` on 2026-12-11).
Dev-only alerts in `app/pnpm-lock.yaml`: undici 8.10.1 (4 high, medium, low), vite 7.3.6 (high, 3 medium, low; fix 7.3.7),
tinypool 1.1.1 (2 critical, fix 2.1.1 / 2.1.2: a major jump, own lane), vitest and @vitest/mocker (medium, fix 4.1.11+; vitest 3 to 4 is T1174, folded into
T1493 step 12), terser, source-map-js. None ships in the app; they run on the owner's Mac and in CI. vite's minor/patch bumps first; the
vitest/tinypool majors with T1174.

Severity: medium (two critical tinypool, dev only). Size: S. Owner: no.
