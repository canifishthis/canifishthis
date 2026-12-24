# T1792 — Load once, but try again after a failure: one helper

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1792 | Load once, but try again after a failure: one helper | IN PROGRESS | — | the pull request |

Release: this release
Affects: both apps

Source: the app structure review of 2026-12-22 (https://claude.ai/artifact/GmE3PFqZu7mnZrBbmcqVat), fix 3 of 6.

## Owner

- [x] 2026-12-22 — Dawson, on the six fixes: "Do all 1-6 and for the gauge program retire it now"

## Work

Each piece of code writes its own "load once and keep it" (`x ??= promise`), and six of them kept a failed download for
good. Four are fixed in 1199, two in 1172.

## Built

- `packages/core/src/loadOnce.ts`: `loadOnce` (one thing), `loadOnceBy` (one a key), `loadOnceFor` (one an object). They keep the
  answer, share a read under way, and never keep a failure, unless the caller says that failure is the answer (`keep`: a refusal).
- About 30 places use it. 41 others hold a promise for another reason (a line, a write under way, a feed kept by age): each is
  in the list of `tools/check-load-once.mjs` with its reason.
- `pnpm load-once`, in `check:fast`: a new promise kept by hand is refused. It reads the types as written, so a promise behind a
  type's own name is not seen.

The address bar's own copy (`systemBack.web.ts`) kept a failure too; T1703 fixed it first. Here it goes through the helper, and a
rules file that refused the release is not opened again at every move.

The salmon and in-season feeds keep "nothing read" for up to an hour on purpose: the map and the card then show one answer, and
the update check hands both the new feed. Letting it go sooner was tried and taken back: the card moved to the live answer while
the map stayed on the older one.
