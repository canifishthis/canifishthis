# T797 — Printed rules the page never shows: "No angling from powered boats" (7 rules), dead fin fish as sturgeon bait, the Shuswap pier exemptions, "wild" on the Pitt Lake caveat

Status: PARTIAL (item 1 merged 7c077fdef (e39bcfed6); items 2 and 4 landed 45fff5e63 (8d7f17709); item 2's one-`says`-per-allowance 6c82b6d53, both allowances shown per the owner (1d3789b08); item 3, the Shuswap pier exemption, fixed as T789 K8 (dbaa009b9); item 5 E5 built 810d264aa, d827e1e5c (owner pick A 2026-12-07), review fixes 7de9af71e, E7 fixed in the data; E6 built 977956692 in batch 6 (b012/6-naming: cowichan_river.r8's verbatim is the book's whole sentence, so the speed row says "on parts"); left (Claude): E6 shipped with 1.0.0's data (batch 6); check it on the live data)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T797 | Printed rules the page never shows: "No angling from powered boats" (7 rules), dead fin fish as sturgeon bait, the Shuswap pier exemptions, "wild" on the Pitt Lake caveat | PARTIAL (items 1-4 landed: 7c077fdef, 45fff5e63, 6c82b6d53, dbaa009b9 (T789 K8); item 5 E5 810d264aa; E6 977956692, shows after batch 6's data build) | e39bcfed6, 8d7f17709, 6c82b6d53, 810d264aa, d827e1e5c, 47db6b4dc, 7de9af71e | E6 shipped with 1.0.0's data (batch 6); left (Claude): check E6 on the live data |

Release: future
Affects: data

Source: general audit 2026-11-16, answers checker D1, B2, B3, B4, E5, E6 (its text: git history, the 2026-11-16 audit folder, a6d3bfcf6 (answers.md)).
Owner 2026-11-16 go-ahead card: "Go on all (Recommended)". 2026-11-17 ~15:52, owner on item 2: "Show it (Recommended)" (the
dead-fin-fish-for-sturgeon allowance shows on sturgeon waters; reverses D18 a). 2026-11-17 ~16:30, item 2 follow-up (the
set-lining allowance in the same `also_allowed` field), verbatim label: "Show both (Recommended)": every allowance the book
prints under a bait ban shows on its waters.

Done:
1. "No angling from powered boats" (7 rules): `core/src/regs/boats.ts` `inBoatRules` selects `BOAT_WHILE` (`in_boat`,
   `in_powered_boat`; `OTHER_WHILE` = alone_in_boat, ice_fishing, set_lining); 47 parts of 35 waters gained the line; a
   province-wide walk in `conformance/src/regs/t670.release.test.ts` fails on a token no list knows (7c077fdef, e39bcfed6).
2. Dead fin fish as sturgeon bait: `core/src/regs/bait.ts` says each stored `also_allowed` (`decisions.md` D18 updated);
   one `says` per allowance (6c82b6d53), both allowances shown (1d3789b08) (45fff5e63, 8d7f17709).
3. Shuswap pier exemption: T789 K8 (dbaa009b9).
4. Pitt Lake head: `core/src/regs/caveats.ts` `inPartItem` adds `parts.conditions`: "Trout and char — release all, wild only".

## Work (left)
5. Smaller: other-fish rows with a size sub-limit (Region 4 kokanee "no more than 5 over 30 cm"; Zone B pike and
   walleye) show no hint on the row (it is one tap away; E5, the app's row words); the Cowichan boats line drops "on parts"
   from the speed limit (E6, the app's row words); part labels on the Halfway and Stellako (E7, not traced).
- For the main chat (data): the Nicomekl / Serpentine powered-boat rule reaches 27 side streams (Anderson Creek,
  Cloverdale Canal, …) with the words "upstream of dyke gates"; worth a look whether the book means the two rivers only.
- A "What's new" line with the next app version (item 1).

## Owner (2026-12-07)
- [x] Item 5 E5 look (`T1411-files/step5-proposals-b.md`, pictures `step5-b/T797-*.png`) → "A: line under name": the stored size limit in grey under the fish name ("Only 1 over 90 cm."). E6 stays a data fix for the next data build.

## Built (2026-12-07, T1411 step 5 lane A): item 5 E5
- `core/src/regs/others.ts` `sizeLines`: each size group the row's stored group holds (`buckets[].sizes`, the pipeline's
  boxed size groups) that holds the row's fish, worded in core from its numbers (`WORDS.SIZE_ONLY` / `SIZE_NONE` /
  `SIZE_BETWEEN` / `SIZE_AND`): "Only 1 over 90 cm.", "Only 1 over 40 cm between them.", "Smallmouth bass: none over 40 cm."
  (a limit on only some of the row's fish names them). Drawn in grey under the name (`KeepBlocks.tsx` `SpeciesRows`,
  `otherfish-size`); the "· size limit" hint stays only where no size group is stored. Tests: `others.test.ts` (whole
  strings), `KeepTab.test.tsx` (drawn inside the row's one press).
- Pictures (Williston Lake Zone B `wbk:-19`, Dec 7, web 900 and 390, light and dark): `tickets/T1411-files/step5-built/before-T797-*.png`,
  `tickets/T1411-files/step5-built/after-T797-*.png`. Phone pictures not taken (same `ui-native` row). Not checked: a release-backed walk of the
  3,106 rows proposal b counted.
- Left: E6 (data, next build); the "What's new" line and the Nicomekl / Serpentine data note above.

## Review of #695 (2026-12-07), fixed in 7de9af71e
- A size limit whose fish are not exactly the row's now names them ("Bass: only 1 over 40 cm between them." under one
  bass). Chosen for `not_counting` and a nested limit on some fish (`then[].species`): WORDED, never dropped
  (", not counting kokanee"; ", and only 1 smallmouth bass over 50 cm"). Release r-cb33c6f1a341, every stored keep row
  with a size group holding its fish (29 distinct rows): 0 with fish other than the row's, 0 with `not_counting`, 0 with
  a nested limit on other fish. So every live line reads as before; the new words are pinned by `others.test.ts` only.
- The size line has no `marginTop: 2`, unlike its sibling lines: `pnpm ui` (check-ui) fails a new off-scale spacing (the
  scale is SPACE 4, 8, …), and the siblings' 2 are old allowed offences; no margin is the closest the system allows.
- Live release test: `conformance/src/regs/t1407.release.test.ts` (Williston Lake Zone B pike and walleye).
