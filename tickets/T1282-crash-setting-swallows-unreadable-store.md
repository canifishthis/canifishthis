# T1282 — The crash-reports setting swallows an unreadable store

Status: DONE (14e86f2df, bfaf204e3) — an unreadable store is reported once the root mounts and the switch reads off for that run (owner B, 2026-12-07); a failed write is reported.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1282 | The crash-reports setting swallows an unreadable store | DONE | 14e86f2df, bfaf204e3 | — |

Source: second review of PR #418 (T1214), 2026-11-28. There the same pattern in the Zoom buttons setting was fixed: the
read failure is held and reported once the root mounts (`reportLoadFailure`, `app/packages/ui/src/zoomButtons.ts` on
`feat/T1214-zoom-buttons`; not on main until #418 merges).

## Problem
`createCrashSetting` (`app/packages/ui/src/crashReport.ts`, line 189) reads its store in a bare `catch { /* unreadable: the
default */ }` and falls back to "on", with no report: a silent fallback (W46). It is built at module scope in
`app/apps/mobile/src/App.tsx` (line 115), before the failure sink exists (`installCrashHandlers` installs it with
`setFailureSink`). The write has the same shape (`catch { /* kept for this run */ }`).

## Work
Hold the read failure and report it once the root mounts (as `reportLoadFailure` does); the write failure likewise. A test
that builds the setting with no sink at construction and sees the report later; its entry in `app/tools/failures.test.ts`.

## Open point
Falling back to "on" when the choice cannot be read may send reports for someone who chose "off". Decided (owner
2026-12-07): an unreadable stored choice means "off" for that run; the read failure is reported once when the root mounts; the
next run reads the store again. Said in the code (`createCrashSetting`) and pinned by `crashReport.test.ts` and
`crashSetting.render.test.tsx`. A failed write is reported (no new surface is drawn).

Depends: none. Size: S. Owner: no, unless the default flips to "off" (a privacy call for him).

Acceptance: a test builds the setting over an unreadable store with no sink yet and sees one report once the root mounts; the write failure likewise; the run's default ("off", owner 2026-12-07) is named in the code and here.

## Owner
- [x] 2026-12-07 — the run's default when the stored choice cannot be read (A keep "on", B "off" for that run) →
  "B: "Off" for that run". The read failure is reported either way; the next run reads the store again.
