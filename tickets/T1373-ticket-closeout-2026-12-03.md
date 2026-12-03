# T1373 — Ticket close-out 2026-12-03: 91 closed after a second check, the 0.11.0 phone pass, the NEW reports ticketed

Status: IN REVIEW — owner: see ## Owner (the one 0.11.0 phone pass below); the close-out itself is this ticket's PR

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1373 | Ticket close-out 2026-12-03: 91 closed, the 0.11.0 phone pass, the NEW reports ticketed | IN REVIEW | — | owner: the one 0.11.0 phone pass (checklist in the file); the follow-ups listed under "Found" |

Source: a three-agent triage of every open ticket (night notes `night-notes-2026-12-03-ticket-triage/triage.tsv` in the
memory directory, not in git: 73 done/stale/duplicate candidates, 75 built-but-unproven), then a second check of each
candidate by four verifier lanes (whole ticket read, every cited commit checked against the tags v0.9.0 / v0.10.0 /
v0.11.0), and `pipeline reports` read-only.

## Owner

- [x] 2026-12-03 — The 73 done / stale / duplicate candidates → "Verify weak ones, close (Recommended)" (2026-12-03): a
  second check on the stale, duplicate and risky ones; unanswered questions carried over; one docs PR.
- [x] 2026-12-03 — The 75 built-but-unproven → "Close old, check recent (Recommended)" (2026-12-03): those shipped in
  0.10.0 or earlier closed as accepted; one phone pass for the 0.11.0 items.
- [x] 2026-12-03 — 0.12.0 and Mapbox → "Test-build trial only (Recommended)" (2026-12-03): the UI fixes ship on MapLibre;
  the trial runs on a test build; he then decides. 0.12.0 scope = all the small UI improvements plus this trial (T1155).
- [x] 2026-12-03 — The fresh repo (T1333 steps 5-6, then the fresh clone) → "After ticket closing (Recommended)"
  (2026-12-03): lifts the 12-01 hold; recorded in T1333.
- [ ] 2026-12-03 — One phone pass on the 0.11.0 build through the checklist below; say which lines fail.

## What was closed (91)

- From the 73 candidates, 57 closed: DONE T218 T736 T802 T812 T863 T905 T1012 T1031 T1053 T1062 T1077 T1078 T1098 T1107
  T1115 T1134 T1156 T1167 T1182 T1187 T1198 T1212 T1220 T1222 T1223 T1225 T1229 T1232 T1241 T1242 T1244 T1249 T1250
  T1251 T1252 T1273 T1278 T1286 T1294 T1307 T1325 T1328 T1342 T1357 T1358; DROPPED (duplicate or premise gone) T319
  T634 T727 T781 T991 T1084 T1128 T1157 T1176 T1181 T1200 T1298.
- From the 75 built-but-unproven, 34 closed as accepted (every commit in v0.10.0 or earlier, only a look left): T261
  T292 T310 T390 T410 T555 T585 T604 T625 T674 T724 T728 T730 T731 T738 T746 T756 T760 T831 T836 T858 T919 T938 T940
  T970 T972 T976 T992 T1034 T1038 T1049 T1194 T1203 T1205.
- Open look lines on those were answered with his words above; question lines were carried over: T319's upload line to
  T1072, T1157's book-changes line to T1168, T1278's CLEVER-only question to `tickets/OWNER-UNFILED.md`.

## Kept open, with the reason

- Candidates kept (16): T463, T495 (the Play production launch is still ahead; ROADMAP row 5); T514 (PLAY_PUBLIC flip at
  launch, nothing else carries it); T1013 (timings never taken); T1247 (T1260 does not carry the nests.py route fix);
  T810 (S2 clean-up and rule loose ends unticketed); T977 (POSTPONED accept); T1029 (Q4 bank edge and the AGENTS 49
  amendment are not in T1125); T1041 (three owner action lines); T1192, T1199 (open owner decisions); T1193 (an unfiled
  find); T1243 (a regulations knock-on never confirmed on built data); T1258 (two follow-ups unticketed); T1301 (B's runs
  half not shown built); T1367 (part 5 unbuilt, revert proof not recorded).
- Built-but-unproven kept, old but with real work left (22): T178, T597, T1000, T1003, T1009, T1027 (a run or a metric
  read, not a look); T234, T603, T723, T739, T1016, T1073, T1131, T1148, T1163, T1189, T1271, T993 (an unbuilt part or
  an owner decision); T668, T1246 (regulations correctness); T822 (the push proof failed, T996); T1004 (its owner line
  predates his pick and needs rewording).
- Built-but-unproven in 0.11.0 or only on main (19): the checklist below.
- Never touched: T1149, T1177, T1178, T1196, T1276.

## 0.11.0 phone pass (one walk, on the 0.11.0 build)

1. T1197: a saved spot → ⋯ → Report a problem: the form carries the spot (no coordinates); visits newest first.
2. T1296: Info → Depth on Drewry or Trout Lake: bands from zoom 8; Albert Head Lagoon shows the shallow-lake key line.
3. T1297: Info tab on a charted lake (map pinned, page scrolls under it), a lake with no chart (no map), a river.
4. T1305: Chehalis River, lowest part → Map tab: both end labels whole on open, no pan or zoom needed.
5. T1311: Conditions forecast row says "Tap a day".
6. T1313: Conditions in Flow and Level: level gauges carry the ring, flow-only gauges none; the key explains the ring.
7. T1314: with a run-timing or slow-line notice up, Map / Conditions / Runs: the notice floats under search, no resize.
8. T1315: Spots → Add: its own steps; location refused / While Using / offline; coordinates in both formats; "Skip: spot only".
9. T1317: an old spot after the upgrade: spot page and visit pages, forecast first, nothing lost (notes now in About).
10. T1323: the Rules map switch reads "Game fish" / "Salmon".
11. T1330: with a data update staged, Apply now (and leave and come back): the app restarts onto it, the open water comes
    back, More > Data names the release.
12. T1332: Info on a stream and on a lake: tiles, fish list, the runs month grid opens its lanes, the map held to the water.
13. T1334: Spots: make a folder, move a spot by long-press, rename and delete the folder; survives an app restart.
14. T1344: a closed water's Rules card has no "see the rules from there" link; no tap changes the date.
15. T1347: a lake's Map tab has no Highest / Lowest buttons; a river still has them.
16. T1349: gnis:9630's water map: the whole-water button is a square like the zoom buttons and covers no label.
17. T1354: Info map with a launch by private land: the grey "may be private" mark and its key line; a park's camping tile.
18. T1301 (optional): Info → Depth then Runs at the largest text: the picker does not move.
Not on the phone (main only, the next update): T1365 (after the staging feeds deploy, `/crashes?class=all` classes the
kinds), T1366 (Info at 900 / 1280 / 1920 px wide: two columns; 899 px one column).

## NEW reports ticketed (`pipeline reports`, read 2026-12-03)

- T1374: the PMTiles "Wrong magic number" crash kind c920e3c59673b7ec (x128, now on 0.11.0) and its sibling
  be0617731470214c, split out of T1005.
- T1375: crash kinds adbb8b303d571506 (web map worker missing, 0.11.0) and 6ec2270d5d4ecda6 ("Destination already exists").
- 0.12.0 UI: T1376 map lag (0d1a819ca7a0082a), T1377 keyboard over search (1a9685d7495d8267), T1378 satellite on every
  map (7e481cb78639028b, 89103ae9bb4ca2c3), T1379 spot day selected (89103ae9bb4ca2c3), T1380 glossary buttons and
  Sources lists (e37d95432370ff63, ff5755d83dd7fa0e), T1381 update download vs the notification shade
  (539f5cfec94a15fe); the locate-me report 38544c0b1c58c944 joined T1093 (now 0.12.0).
- The add-spot crash hashes c3cf380cb6d8f229, 1513f73e57314074 and report 609d5cd0f1f6e3a7 belong to T1361 (it cites
  them). The other "NEW" ids of 12-02 are cited by T1362-T1365 on main (the release branch's checkout had not seen them).
- Rows F61-F77 in `docs/play-production-access/feedback-log.md` (anonymous tags R-11 … R-15).

## Found (not done here; for the next ticket pass)

- feedback-log rows F47-F52 still point at T1200 as "open … 0.10.0 (pending)"; look A shipped in 0.10.0, hillshade is
  T1204: update each row's status. `questionnaire-draft.md` counts were not refreshed.
- T1029 closes once T1125 takes its Q4 (polygon bank edge) and the AGENTS rule 49 amendment.
- T1258's two follow-ups (the In-season effect chip's "upcoming"; `_in_effect` in the review backend vs `M.on` on a row
  with no dates) and T1367's part 5 (native crash-text handler) need tickets.
- T1166 line 19 cites T1156's region-PDF pins, removed in 7516341b7.
- T1053 and T938 are DONE but not archived: `app/tools/check-size.mjs` names T1053's file and shots page, and
  `ledger.mjs` KEPT_ASSETS keeps `tickets/T928-shots` for T938; both tools are in the app area (full gate). Archive them
  with the next app-area change (drop those entries, delete T928-shots).
- ROADMAP-after-0.9.0 row 5 and T240 still list T319 / T390 (closed; they resolve through closed.tsv).

## Acceptance
Every closed ticket archived (`ledger.mjs --archive`; 89 of 91, T1053 and T938 above), `check-tickets.mjs` and `ledger.mjs --check` pass, one docs PR.

Size: M. Owner: yes (the phone pass).
