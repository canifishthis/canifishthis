# T1270 — The credits line for the depth source, and the one record for its permission

Status: DONE — b520ea8f4, cca7408de, d69f7ac55. The owner ruled the depth vector charts OGL-BC on 2026-11-30 (T1333), so
no permission record is needed: T1333 3b (d69f7ac55) credits them OGL-BC and removes the record and its release check.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1270 | The credits line for the depth source, and the one record for its permission | DONE | b520ea8f4, cca7408de, d69f7ac55 | — |

Source: the owner's ruling 2026-11-28 that the Province's vector lake depth lines go in 0.10.0 (plan `DEPTH-IN-0100-SCOPE.md`,
W6), and 2026-11-26: "we have the license permission for this all vector lake maps" / "I will find it later". Parent: T201.

## Work
1. `app/packages/map/src/credits.ts`: a `depth` credit ("Lake depth: ...") drawn whenever the depth lines (group `depth`)
   or the Depth colouring are on screen; the "no bathymetry is drawn" comment is gone.
2. `app/packages/core/src/menu/licences.ts`: a Sources row "Lake depth maps (vector)"; the stocking row no longer claims depth.
3. **The permission is ONE data file, `app/packages/core/src/menu/depthPermission.json`**, THREE typed states, no default, a
   malformed file throws: `not-recorded`; `owner-accepted-interim` (TODAY: the owner's words verbatim and the day he said
   them, 2026-11-28; the letter's own date and sender are ABSENT, not filled, not invented); `recorded` (owner 2026-11-28:
   the permission is "An email or letter"): `kind` ("email" or "letter"), `from` (who gave it) and `date` (the letter's, YYYY-MM-DD),
   ALL required, no address field. Every step before the final one runs on `owner-accepted-interim`; the FINAL release refuses
   on it and on `not-recorded`, naming the two facts to fill in (the letter's date, who it is from); a `recorded` record missing
   either is refused as malformed. The credit reads, in every state, "Lake depth: Province of British Columbia (used with the
   Province's written permission)" (no licence name, no link); nothing of the record appears on a screen except, once
   recorded, who and when on the Sources row.
   The owner, 2026-11-28 08:25 MST (via the planning chat), verbatim: "Make this up for now (The date and sender of the depth
   permission letter. The final release refuses without them.)". Decision (main chat): nothing is invented; the interim state
   carries his sentence and the date of his acceptance, and the final stays refused until he gives the real two facts.
4. **The check, and where it is wired:** `node app/tools/check-open-records.mjs` (`pnpm records`, in `check:fast`) lists an open
   record loudly; `--release` exits 1 on `not-recorded`. `pipeline/release.py` runs it: `--final` REFUSES (naming the record,
   `depthPermission.json` and the command); a staging ship (which tags the release candidate) and a rehearsal print it and go
   on; a check that cannot run stops both. No runbook line: the markdown line budget is full (release-by-hand.md is at its
   budget, the repo total at its budget) and no budget was raised.
5. The Sources row names for stocking and depth: "Fish stocking records" ("Stocked lakes.") and "Lake depth maps (vector)".

## Acceptance
- `credits.test.ts`, `app/tools/map-credits.test.ts`, `legal.test.ts`, `check-open-records.test.ts` and the composed-style golden pass.
- With the record unfilled: `records` exits 0 and lists it; `records --release` exits 1.

Depends: T1269 (the group `depth` and the layers). Size: S. Owner: yes (where the permission is written; the sentence). Default: not recorded.

## Owner

- [x] 2026-11-28 — The date of the depth permission letter and who it is from (you said: "Make this up for now (The date and sender of the depth permission letter. The final release refuses without them.)"). Nothing is made up: the record holds your sentence and the day you said it, everything before the final release runs, and `release --final` refuses until you give the two real facts (and whether it was an email or a letter). Default: interim as built. → Moot: "fopr license change the vector charts from written permission to access only is acceptable risk and we assume nder simialr ogl bcbc data catalogue" (2026-11-30, T1333): credited OGL-BC, the record and its check removed (d69f7ac55)
