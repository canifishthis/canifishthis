# T1104 — Web: the salmon prefetch asked for a refused slice up to 4 times in a minute

Status: DONE (cc7bcca97, afef6f4f4). Not verified: the network panel on a live web build (the loader test stands in).

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1104 | Web: the salmon prefetch asked for a refused slice up to 4 times in a minute | DONE — a refused file (4xx but 408/425/429) is asked once per session leg, reported once; a resume asks again | cc7bcca97, afef6f4f4 | — |

Source: 0.9.1 chat 2026-11-24 ~23:40, seen by the T1029 lane on the web: a salmon slice the server refused was
requested again up to 4 times within a minute, although the code says no retry before the next resume.

## Work
1. Reproduce with a refused slice (404 / 403) and count the requests; find which callers re-enter (several screens
   asking for the same slice, or the refusal not being remembered across them).
2. One refusal is remembered for the session leg (until the next resume), whoever asks; it is shown and reported
   once (`no-silent-fallbacks`), not once per caller.
3. Test: N callers, one refused slice, one request.

## Acceptance
The test fails without the change; the network panel shows one request per refused slice per resume.

Related: T1091 (the salmon head and the full facts), T1016. Severity: low. Release: 0.9.2. Model: Opus (with T1091,
same code). Size: S. Owner: no.

## Findings / Built (b012/3 lane)
- Cause: the loader dropped a failed slice's promise (`slices.delete`, `ahead.delete`) so the refusal was forgotten at once;
  every caller after it (the Salmon map's reads, a page card, the background prefetch of the same `salmon-<r>`) went back
  to the network. The background's own `failed` set only covered its own pump.
- Fix: `app/packages/data/src/release/loader.ts` keeps a `refused` map (HTTP 4xx from `source.bytes`: the salmon head, the
  slices and the prefetch). A refused file answers every later caller with the same error and no request, and is reported
  once (`reportFailure`) at the first. `forgetRefused()` (the resume) clears it; `background.ts` calls it where it clears
  its own `failed` set (the end of a hold). A 5xx / offline failure is not remembered (it still retries).
- Test: `loader.test.ts` "(T1104) a refused salmon slice is asked for once per session leg": 4 callers + 2 later, one
  request; a resume asks again. Fails without the fix (checked by stash), passes with it. Data package 1072 pass; tsc -b clean.
- Commits: cc7bcca97.
