# T1385 — Close out the old checkout's unfinished branches before it is deleted

Status: DONE (62518b2a9..482fad4ab in #549) — every local-only branch pushed but the two the owner dropped; each branch's work landed, superseded or noted in its ticket; T1092's fix is its own PR (#552); the nine listed GitHub branches deleted and this chat's worktrees removed (2026-12-03, owner yes); `fix/T1093-location-settings` kept for T1093.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1385 | Close out the old checkout's unfinished branches before it is deleted | DONE | 62518b2a9, 219f0cdac, 5f1777937, d5d78b953, 16fd4a2ca, 482fad4ab (#549); #546; #552 | — |

Source: the owner's brief 2026-12-03 for a chat in the old checkout `~/dev/personal/BC-freshwater-fishing-regulations`,
which is deleted after T1333's step 6: "finish or close the unfinished work listed below, so nothing is lost when this
checkout is deleted"; and, mid-chat, "clean up old saved restarts too" (answered in T1081 ## Owner).

## Sweep (2026-12-03 14:00 MST)
No open PRs; no stash in any worktree; no uncommitted change in any worktree but the two known ones in the old checkout
(the data/source deletion and the T219 edit, left alone). Branches with commits not on main (`git cherry origin/main`)
were exactly the brief's list, plus T1154's two branches (another chat's).

## Each branch
| branch | what it held | outcome |
|---|---|---|
| `test/T1317-testbed-first-run` (was local only) | 1 fix + 3 test-bed updates | fix eece964bc superseded: T1361 put `role="listitem"` on main with its own guard (`app/tools/a11y-roles.test.ts`). The three scenario updates (mode-switch T1323 words, two-days T1212 day sheet, offline T925 Rules view) checked against main's ids and words and landed in this PR |
| `docs/T1296-rings-answers` (was local only) | T1352 note: the self-lobe areas, where 18,000 m2 comes from | not in T1352 on main; its own PR (`docs/T1352-selflobe-areas`) |
| `lane/t978-maplibre-measure` (was local only) | T978's MapLibre 0002 measurement ("within noise") | dropped by the owner (## Owner): T978 closed, its conclusion acted on (#15); the push hook refuses its old message; lost with the old checkout |
| `archive/t23-review-fixes-wf` (was local only) | T23 review fixes, 2026-10-21 | dropped by the owner (## Owner): T23 closed; the push hook refuses its old message; lost with the old checkout |
| `fix/T1140-single-section-mouth` | one-section main line oriented by its flow pointer | superseded by T1172 e0f0b9704 (orients by FWA's measure order; it measured the flow pointer 588 m off on that line). Note in T1140 Work left 4 |
| `fix/T1092-web-db-deleted` | the web "Database deleted" fix | rebased as `fix/T1092-web-db-cleared` (9929aeb4d, b0674e6f5, fb6b92a0f, 2f51d4a1a, 8aef7b146), its own PR #552 |
| `fix/T1093-location-settings` | a deviceOff note, expo codes, untested | does not match the 12-03 plan (no system prompt, a note with no ✕); not landed; reusable pieces listed in T1093 |
| `fix/T1105-yielded-closure-detail` | research only (b468d5356) | its "Found" note carried into T1105 here; the owner picked the words and the timing (T1105 ## Owner) |
| `lane/le-t940` | an earlier T940 satellite colour set | superseded: T940 DONE by 7a9213671 and #68 |
| `dependabot/npm_and_yarn/app/vitest-4.1.11` | vitest 3 to 4 | PR #305 closed by the owner; planned as T1174 (hardening) |
| `dependabot/…/curation-review/frontend/vite-8.3.8`, `…/maplibre-gl-6.4.1` | old curation-review bumps | superseded: main has vite ^8.4.0 and maplibre-gl ^6.20.0 in `tools/curation-review/frontend` |

## Owner

- [x] 2026-12-03 — Two archive branches the push hook refuses (old commit messages): `lane/t978-maplibre-measure`,
  `archive/t23-review-fixes-wf` → "if it isnt important anymore just drop them" (2026-12-03): neither is needed (T978's
  conclusion was acted on in #15; T23 closed in October), so they are not pushed and go with the old checkout.
- [x] 2026-12-03 — Say yes to deleting these GitHub branches (nothing on them is lost: each is landed, superseded or
  noted above): `test/T1317-testbed-first-run`, `docs/T1296-rings-answers`, `fix/T1140-single-section-mouth`, `fix/T1092-web-db-deleted`,
  `fix/T1105-yielded-closure-detail`, `lane/le-t940`, the three dependabot branches; and `fix/T1093-location-settings`
  once T1093 is built. → "yes delete the branches once the PRs merge" (2026-12-03): deleted after this PR and
  T1092's merge; `fix/T1093-location-settings` waits for T1093.
- [x] 2026-12-03 — This chat's worktrees (`~/dev/personal/wt-T1081`, `wt-T1352`, `wt-T1385`, `wt-T1092`) and their local
  branches → "also remove the worktrees once merged" (2026-12-03): removed after the PRs merge (the T1154, T1155 and
  T1333 worktrees are other chats' and stay).
