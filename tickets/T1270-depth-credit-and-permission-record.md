# T1270 — The credits line for the depth source, and the one record for its permission

Status: IN PROGRESS — lane `feat/T1270-depth-credit`, stacked on `feat/T1269-depth-lines-drawn` (finish-up chat, depth app lane); parent T201; owner: see ## Owner

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1270 | The credits line for the depth source, and the one record for its permission | IN PROGRESS | — | credit, Sources row, the permission record and its release check built; owner cites the permission; the check joins the release steps |

Source: the owner's ruling 2026-11-28 that the Province's vector lake depth lines go in 0.10.0 (plan `DEPTH-IN-0100-SCOPE.md`,
W6), and 2026-11-26: "we have the license permission for this all vector lake maps" / "I will find it later". Parent: T201.

## Work
1. `app/packages/map/src/credits.ts`: a `depth` credit ("Lake depth: ...") drawn whenever the depth lines (group `depth`)
   or the Depth colouring are on screen; the "no bathymetry is drawn" comment is gone.
2. `app/packages/core/src/menu/licences.ts`: a Sources row "Lake depth maps (vector)"; the stocking row no longer claims depth.
3. **The permission is ONE data file, `app/packages/core/src/menu/depthPermission.json`**, TWO typed states, no default, a
   malformed file throws: `not-recorded` (today; BLOCKS a final release) and `recorded` (owner 2026-11-28: the permission is
   "An email or letter"): `kind` ("email" or "letter"), `from` (who gave it) and `date` (YYYY-MM-DD), ALL required, no
   address field. The sender and the date are not known yet and are not invented. The credit reads, in every state, "Lake
   depth: Province of British Columbia (used with the Province's written permission)" (no licence name, no link); the
   Sources row says who and when once recorded, "the written record is not cited here yet" until then. The earlier
   `owner-accepted-interim` state is retired by the ruling (a final release waits for the sender and the date).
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

- [ ] 2026-11-28 — Who gave the permission for the Province's vector lake depth maps, and on what date? You said it is "An email or letter". Give the sender and the day (and whether it was an email or a letter): the record is then `recorded` and `release --final` stops refusing. Nothing is guessed meanwhile; the map credit already reads "used with the Province's written permission".
