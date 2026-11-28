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
3. **The permission is ONE record, `DEPTH_PERMISSION`**, two states and no default: `not-recorded` (today) or `recorded`
   with the licence key, the words it asks for and the address of the record, all required by the type. Both the credit
   and the row are derived from it. Not recorded: "Province of British Columbia (used with permission)" on the map and the
   row's licence line "Used with the publisher's permission (the written record is not cited here yet)", no licence named,
   nothing linked. No licence is invented.
4. **The check that cannot be missed:** `pnpm -C app records` lists every open record loudly (it runs inside `check:fast`,
   so every `pnpm check` prints it); `pnpm -C app records --release` exits 1 while any is open. It is a step before
   `python -m pipeline release --final <version>` (the release runbooks; the pipeline's own preflight may call it too:
   a change to `pipeline/release.py`, the main chat's).

## Acceptance
- `credits.test.ts`, `app/tools/map-credits.test.ts`, `legal.test.ts`, `check-open-records.test.ts` and the composed-style golden pass.
- With the record unfilled: `records` exits 0 and lists it; `records --release` exits 1.

Depends: T1269 (the group `depth` and the layers). Size: S. Owner: yes (where the permission is written; the sentence). Default: not recorded.

## Owner

- [ ] 2026-11-28 — Where is the permission for the Province's vector lake depth maps written (a link, an email, a licence name)? Until you say, the map credit reads "Lake depth: Province of British Columbia (used with permission)" and the Sources page says the written record is not cited yet. Options: A) you give the licence and the link: we fill `DEPTH_PERMISSION` and the credit names the licence, linked; B) it is an email or letter, not a page: we cite it as "used with the Province's written permission" with no link (the existing licence line, `permission`), and `records --release` is satisfied by recording that; C) ship 0.10.0 on the interim words above and fill it in the next data release. Default: C, recommended first (A as soon as you find it).
