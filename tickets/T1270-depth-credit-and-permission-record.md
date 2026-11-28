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
3. **The permission is ONE data file, `app/packages/core/src/menu/depthPermission.json`**, THREE typed states, no default, a
   malformed file throws: `not-recorded` (today; BLOCKS a final release), `owner-accepted-interim` (the owner's words verbatim
   and the date; only his answer puts it there; ships the interim wording), `recorded` (licence name + wording required,
   `url` optional: a letter has no link, and an absent url is plain text, never an empty link). Credit and row derive from
   it. Interim words on the map: "Lake depth: Province of British Columbia (used with permission)"; on the row: "Used with
   the publisher's permission (the written record is not cited here yet)". No licence is invented.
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

- [ ] 2026-11-28 — Where is the permission for the Province's vector lake depth maps written (a link, an email, a letter, a licence name)? Until it is cited the map credit reads "Lake depth: Province of British Columbia (used with permission)" and the Sources page says the written record is not cited yet. Options: A) you give the licence and, if there is one, the link: we fill `depthPermission.json` as `recorded` and the credit names the licence (linked only when there is an address); B) it is an email or a letter: `recorded` with its description as the licence name and no url, plain text; C) ship 0.10.0 on the interim words and cite it in the next data release: only YOUR words, quoted verbatim with the date, put the file in `owner-accepted-interim`; until then it stays `not-recorded` and `release --final` refuses. Recommended: A or B as soon as you find it; if not before the final tag, C (say it in your own words).
