# T2027 — With large text each gauge shows its whole name, and the Facts map's key its whole lines

Status: IN PROGRESS — built, waits for its merge

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2027 | With large text each gauge shows its whole name, and the Facts map's key its whole lines | IN PROGRESS | — | merge; a look on a phone |

Release: this release
Affects: both apps

Source: bug hunt r106-large-1 and -4 (2026-12-25), live in 1.0.0. In the list of gauges behind an estimate the name had what was left beside "70% of the estimate
comes from this gauge": "Chilliwack R…" three times at normal text, nothing from 1.3. And the open Key of a water's Facts map showed half a line at the largest text.

## Owner
- [x] 2026-12-25 — isbug-r106-large-1: yes to "Each gauge shows its whole name." No note.
- [x] 2026-12-25 — isbug-r106-large-4: yes to "The key shows its lines whole." No note.

## Built
- `DonorPanel.tsx`: the name has its own line, on as many as it takes; its share is on the line under it, at every width. The dot stands at the name's first line.
- `info/SmallMapKey.tsx` `useSmallKeyRoom`: the key's room is what is left under the name as it is drawn, not under the four lines it may take. Where the map of
  a long thin water is still too short, it is taller while the key is open, to six tenths of the window (Claude's number); past that the key scrolls.
- No new words. A look at the other list of gauges (T1687) was not needed: it has whole names.

## Checked
- In Chrome on staging data, text drawn as large as a phone draws it (a patched copy of react-native-web, not kept): 390, 360 and 320 px wide at 1, 1.3, 1.5 and
  2.0. The Vedder's four gauges are whole at each. The key is whole on eight rivers and a lake (the Vedder 110 px of 110, was 42).
- A computer's page at 1280 px. `DonorPanel.test.tsx`, `T2027.small-key-room.test.tsx`. Not tried on a phone.
