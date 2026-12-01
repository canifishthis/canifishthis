# T1334 — Spots: organize saved spots in folders

Status: OPEN.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1334 | Spots: organize saved spots in folders (phone app; a spot in one folder, folders on the spot list) | OPEN | — | store built with T1317 (`spot.folder`, `spots/folders.ts`, `folders.json` in the backup); UI built on `feat/T1334-spot-folders` (list look A: folder rows, New folder, folder page with Rename / Move spots in / Delete, long-press Move); left: independent review, PR, phone check (Android + iPhone, light/dark, largest text), emulator restart + backup restore run |

Source: owner request in chat, 2026-11-30: "file a new ticket in spots for being able to organize them by folders".
Related: T1317 (spot list and spot page flow), T1115 (saved-spot page redesign), T732 (backup carries saved spots),
T714 (share saved spots), T1095 (measurements travel with a spot).

## Work

1. Decide the folder model (owner pick, see ## Owner): flat folders or nested; a spot in one folder or several;
   what the default "no folder" place is called.
2. Design: the spot list with folders, the move-to-folder action, creating, renaming and deleting a folder (what
   happens to its spots), and the empty state. Pictures for the owner first (phone, light and dark).
3. Build: store folders with the spots on the phone (like saved spots today; the app has no accounts), one folder
   field per spot (T1317's new stored shape) and `spots/folders.json` for the folders' names and order (an empty folder
   must survive); every existing spot starts in the default place.
4. Build: the list shows folders, a move action on a spot, and a folder count. The spot page gets a folder line and
   Move to folder in its ⋯ menu (T1317's page A).
5. Carry folders through the phone backup (T732 path) so a restore keeps them. Share (T714) takes them later.

## Acceptance

- A spot can be put in a folder, moved to another, and taken out; a folder can be renamed and deleted (its spots go to
  the default place, never lost).
- Existing spots, their visits and photos are unchanged after the migration (a test with a saved-spot fixture).
- Folders survive an app restart and a phone backup and restore (emulator run; test bed scenario from T603).
- Phone check on Android and iPhone, light and dark, at the largest system text.

Depends: T1317 and T1115 (the spot list and page layout the folders sit on; design together). Size: M.
Owner: yes (folder model and the list look, see ## Owner). Default: flat folders, one folder per spot, the default
place is "Not in a folder", built with the list shown as folders above the spots (picked 2026-11-30).

## Owner

- [x] 2026-11-30 — Folder model: A flat folders, one per spot (default) / B nested folders / C a spot in several folders. Default we build with: A, the default place "Unfiled". → the list look "A: folder rows on top" (flat, one per spot, `T1334-shots/list-A.png`) (2026-11-30)
- [x] 2026-11-30 — The no-folder group's name: "Not in a folder" / "Unfiled" → "Not in a folder" (2026-11-30)
