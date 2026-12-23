# T1606 — Release 1.0.1: the fixes and the app items picked after 1.0.0

Status: IN PROGRESS — 1.1.0 is now a bigger release (owner 2026-12-22); rc.1 does not become the final. Plan: `T1606-files/plan-1-1-0.md`

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1606 | Release 1.0.1: the fixes and the app items picked after 1.0.0 | IN PROGRESS | — | the plan in T1606-files/plan-1-1-0.md: word picks and merges to the cutoff, one data build, main merged into release/1.1.0, rc.2, final |

Release: this release
Affects: data, both apps

Source: owner 2026-12-16, after 1.0.0 reached production (T1603): "okay can we do another once over ti see what falls
into next build. also we are on 1.0.0 now". Replaces the 0.12.1 list in the closed T1411.

## Owner
- [x] 2026-12-16 — 1.0.1 scope (fixes 12, app items 19, tooling 21) → "Fixes + your app items (Rec.)" (2026-12-16)
- [x] 2026-12-16 — T1493 CI/CD → "Its own lane beside 1.0.1 (Rec.)" (2026-12-16)
- [x] 2026-12-16 — names: 1.0.x patches, 1.1.0 features, the regulation correctness data in a 1.0.x → "Yes (Rec.)" (2026-12-16)
- [x] 2026-12-16 — T1549 "Waiting for Wi-Fi" shade notice → "Yes, in 1.0.1" (2026-12-16)
- [x] 2026-12-16 — web Layers sheet (screenshot: full-width bottom sheet on desktop) → "also menus like this on webapp
  should be fixed" (2026-12-16): T1607, in 1.0.1.
- [x] 2026-12-16 — W69 independent review for T1140 and the T883/T1196 data line → "Yes, one Opus each (Rec.)"
  (2026-12-16). Nothing else in 1.0.1 is reviewed.
- [x] 2026-12-16 — owner, unprompted: "we want 1.0.1 to also have the webapp fixes. and we will only release to wbeb
  initially" (2026-12-16). Web fixes on file: T1607, T1608, T1365, T1465, T1475 (all in scope). Web lanes go first.
- [x] 2026-12-16 — phone-only items (T1549, T1595, T1261, T1014, T1576): built in 1.0.1 for a later store build? →
  "these should also go into app later if they effect app. maybe we should add more too. anything we think is good in
  patch can go in but we wont release app yet until it goes into prod after review. however we can start on other
  items" (2026-12-16). Scope is open to patch-worthy items; the app ships only after web prod and his review.
- [x] 2026-12-17 — the next release is 1.1.0, not 1.0.1 (PR #1087 adds a feat) → "No we can make next release 1.1.0"
  (2026-12-17)
- [x] 2026-12-17 — bring the 1.1.0 items in too? owner: "Maybe this means we should bring in the other 1.1.0 items as well,
  question mark." and "items not brought in should then be moved to next release." → "Those three plus T1109"
  (2026-12-17): T1206, T1559, T1169 item 3, T1109 come in; the other stage-6 items move to the next release.
- [x] 2026-12-22 — how big is 1.1.0? owner: "I think we might make 1.1.0 a much bigger release and add everything into it even
  stocking?" → card "How big should 1.1.0 be?": "All fixes, stocking next" (2026-12-22, evening), which read "1.1.0 gets every
  finished fix, the December book and the Mac data build. Stocking follows as 1.2.0." The plan: `T1606-files/plan-1-1-0.md`.
- [x] 2026-12-22 — do the dates of the 1.1.0 plan work over the holidays? → "dont worry about dates it will work out."
  (2026-12-22): a working plan, not deadlines (Claude's reading).
- [x] 2026-12-22 — "Put a small website update live before the big 1.1.0?" (the date switches and the blue closed lakes) → "Yes,
  before the data build" (2026-12-22). Steps: T1606-files/website-copy.md.

## Scope (owner 2026-12-16: open to any patch-worthy item; additions are listed here as they start)
Fixes: T1605 full test tier red, T1604 upload skips tile patches, **T1140 (HIGH)** Squamish link, T1595 Android Remove,
T1594 offline satellite pictures, T1598 0-byte fonts, T1593 satellite outlines, T1525 + T1527 security alerts, T1261
Play's Android 15 warning, T1014 Play update file (owner copy), T883 + T1196 the data line (the 1.0.1 data build).
App items: T1576 app size, T1582 storage total, T733 Run timing, T1506 depth chart, T1445 smaller tiles, T1510 small
map, T1461, T1469, T1475, T1426 item 4, T1338, T1306, T1601, T1549 Wi-Fi notice, T1607 web Layers sheet, and the
leftovers T1100, T1380, T1125, T1365, T1465, T726.
Added 2026-12-16 (Claude, under the owner's "anything we think is good in patch can go in"): T558 item 4 (a refused
report is dropped and answers "sent"), T1415 satellite probe, T1164 item 5 (privacy page script list), T1074 rule 28
guard, T1166 synopsis change feed. Riders on the one data build (Opus, reviewed with the data line): T1473, T1520,
T1280, T1126, T1164 items 2-3.
Added 2026-12-17 (owner pick, 1.1.0 items): T1206 gauge chart ranges, T1559 "Who says so" sheets, T1169 item 3
(the web checks the database engine's hash), T1109 ask before a download on mobile data (with T1549).
Beside it: T1493 (its own lane). The rest of the tooling is in the next release (ROADMAP).
Carried: T1600 (the owner's phone pass) runs on the 1.0.1 rc if not done on 1.0.0.

## Work
1. Lanes by files (app UI / map and offline / pipeline and data / release scripts), at most 4, Sonnet; Opus for T1140
   and the data line (regulation answers). UI lanes load the ui-change skill; picks as pictures to the owner first.
1a. The rest, in batches by files (owner 2026-12-16: "combine the items then into similar ones to reduce pr churn"):
   one lane and one PR per batch, plus one close PR for the batch. B1-B3 are web-visible and go first.
   B1 regs page (ui): T1461, T1380, T1601, T1426 item 4. B2 More and notices (ui): T1306, T1100, T1338.
   B3 map (ui): T1469, T1510, T1415. B4 one-bank closures (Opus, reviewed): T1125.
   B5 downloads and storage (phone): T1549, T1582, T1595. B6 app size (phone): T1576, T1445.
   B7 phone speed: T733, T1506. B8 platform and store: T726, T1261, T1014 (owner copy). Plus the T1465 web wording pick.
2. One data build for T883/T1196 and T1474's boundary fix (#990, on main since rc.6).
3. Web first (owner 2026-12-16): v1.0.1 to the staging site and data; the owner checks, production web is his (A7).
   The store builds (Play internal + TestFlight internal) come later, on his word.

## Acceptance
Every scope ticket DONE or moved by the owner's word; the full tier green (T1605); the owner's phone pass on the rc.

Depends: T1603 (1.0.0). Size: XL. Owner: picks with pictures, the phone pass, production.
