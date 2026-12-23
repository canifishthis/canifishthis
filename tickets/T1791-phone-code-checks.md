# T1791 — GitHub checks the code that only phones use

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1791 | GitHub checks the code that only phones use | IN PROGRESS | — | the pull request |

Release: this release
Affects: repo only

Source: the app structure review of 2026-12-22 (https://claude.ai/artifact/GmE3PFqZu7mnZrBbmcqVat), fix 4 of 6.

## Owner

- [x] 2026-12-22 — Dawson, on the six fixes: "Do all 1-6 and for the gauge program retire it now"

## What changed

| before | now |
|---|---|
| a web file and a phone file were compared by the names they export | `app/tools/check-pair-types.mjs` (in `check:fast`) holds each side to the types of the pair's `.d.ts`: 85 pairs. It found seven declarations whose components came out as `any` (a type name React 19 dropped), and one that hid an empty map: corrected |
| our Kotlin, Swift and C were compiled only by a phone build on the Mac | `app/tools/phone-code.sh` compiles the modules in `apps/mobile/modules`; app-ci.yml runs it on a Linux and a Mac runner when they change (`PHONE_CODE` in `scripts/ci_paths.py`) and runs the modules' own JVM tests |
| six phone-only files with logic were named by no test | `notify`, `appUpdater`, `appLink`, `share`, `resumeNote` (`.native.test.ts`) and the release's SQLite opener |

Not covered: the app's link step, signing, R8, the libraries we patch (Mapbox, the PDF viewer) and anything on a real phone. The phone files still named by no test are
short ones (a constant, or a stand-in for a web feature).
