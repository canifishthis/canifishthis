# T1323 — "Trout & char" becomes "Game fish"
Status: IN PROGRESS — branch fix/T1342-app-polish (wt-polish), left (Claude): second review, merge, then the 0.11.0 APK check

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1323 | "Trout & char" becomes "Game fish" | IN PROGRESS | 437c268c2 | second review, merge, the APK check |

Owner 2026-11-29 (Play Internal build 45, a screenshot of the Rules map's "Trout & char / Salmon" switch): "add a ticket to change trout and char to game fish instead".
Work: 1. list every place "Trout & char" / "Trout and char" shows: the Rules map's switch and key, the card's species rows and calendar (which already says GAME FISH beside SALMON), Help, What's new, the website's pages and titles, store text and pictures. 2. the scope to the owner before building, because the two are not the same thing everywhere: the map's view colours by the trout and char rules, while "game fish" in the rule book also covers kokanee, bass, walleye, whitefish and others. Options: rename the switch and its key only; or rename everywhere the app means the non-salmon side; the species row "Trout and char" (a real species group with its own limits) most likely keeps its name. 3. one word list in core, so the switch, key, Help and the website cannot drift; links and saved choices that carry the old name still open.
Acceptance: the picked places say "Game fish" on web and native in the three themes; no saved choice or shared link breaks; the store pictures are re-shot if they show the switch.
Depends: none (goes with T1286's calendar words). Size: S. Owner: picks the scope. Default: n/a.

Owner pick 2026-11-30: "Safety + polish" (0.11.0 scope; the 0.11 app fixes chat).
Owner 2026-11-30: the map's toggle says Game fish; the rule card's calendar bar already says Game fish (`GLANCE_WORDS.game`). Changed: the switch (`SALMON_WORDS.toggle`), the menu's mode name, the Help step. The species row "Trout and char" keeps its name. Store pictures that show the switch need re-shooting (owner / APK batch).
