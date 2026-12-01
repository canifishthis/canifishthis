# T1331 — Updates follow the release live, with no restart
Status: OPEN

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1331 | Updates follow the release live, with no restart | OPEN | — | future: design and build; start after T1330 has run on devices |

Owner 2026-11-30: after T1330 (restart) "add a ticket for future with other idea that removes the need for a restart".
The idea on record (T1316's audit): put the release in every read by construction, so a reader cannot forget it. (1) One wrapper `useReleaseAsync(source, key, …)` adds the release id and the feed version to the key itself (the TanStack Query idea: the library owns the version). (2) A scanner, like `check-test-anchors`, fails CI on a `useAsync` whose function reads `source` or `store` with no release in its key. (3) A render test mounts every data hook, swaps the source and asserts each one re-asked; it would have caught the Runs bug and about 30 more. (4) Feeds take the release id as an argument. About 30 call sites (hooks/water.ts, search.ts, gauge.ts, chart.ts, panel/*, facts.ts, inseason.ts, regs.ts, basin.ts, sun.ts) were found with a fixed key over a release-bound source. Then the in-session swap (`generation`, `keepReplaced`, `retire`) T1330 removes comes back with that guard under it.
Acceptance: a data update lands with the app open and no restart; the swap test fails on a reader with a fixed key.
Depends: T1330. Size: L. Owner: decides when. Default: n/a.
