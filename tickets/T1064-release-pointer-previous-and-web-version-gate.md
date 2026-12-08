# T1064 — T1016 follow-ups: the release pointer names its previous release; the web applies new data only when the app version can read it

Status: PARTIAL — 9554a7dd6; left (Claude): item 2 — the web's appVersion gate (`app/apps/mobile/src/App.tsx:394`, batch 1's folder) (b012/5a). item 1 DONE (the probe reads `manifest.previous.json`, no new manifest field, so manifest.py stays the parent's; proof `replaced.test.ts` T1064 block, fails without the change); item 2 NOT DONE: the gate is one line in `app/apps/mobile/src/App.tsx:394` (`appVersion: WEB && … ? null : APP_VERSION`), batch 1's folder. Pick it up after batch 1 merges.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1064 | T1016 follow-ups: the release pointer names its previous release; the web applies new data only when the app version can read it | PARTIAL (b012/5a) — item 2 left: the web's appVersion gate (`app/apps/mobile/src/App.tsx:394`, batch 1's folder) | 9554a7dd6 | planning chat 2026-11-24 |

Source: the 0.9.1 chat's finds on T1016 (its restart page of 2026-11-24, in git history).

## Work
1. The release pointer has no `previous` field, so a 404 on the kept previous release is classed as "replaced": a too-early prune would be hidden. Add the field and class a 404 on `previous` as a defect. Since PR #125 (the tab refreshes itself once) such a prune is auto-refreshed under an `expected` report and the reader never sees it (PR #125 review).
2. The web has no app-version gate on the in-session apply of a newer release.

## Acceptance
tests for both; a pruned-too-early previous release reports as a defect.

Severity: medium (a masked failure, `no-silent-fallbacks`). Release: 0.9.2. Model: Opus. Size: S–M. Owner: no.
