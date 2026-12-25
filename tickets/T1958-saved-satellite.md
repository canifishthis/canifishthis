# T1958 — Every river's satellite can be saved, and the page says which part is

Status: IN PROGRESS — on `fix/T1958-saved-satellite`

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1958 | Every river's satellite can be saved, and the page says which part is | IN PROGRESS | — | merge; a look on a phone |

Release: this release
Affects: mobile app

Source: bug hunt r72-saved-1 to -5.

## Owner

- [x] 2026-12-25 — isbug-r72-saved-1, on the findings page: "The app looks more closely at the river before it gives up. This mends 193 of the 199 parts
  that fail. The other 6 need one more change." → **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r72-saved-2: "You can save it. The new words are: “0 MB, uses pictures you already have”. Then the river has its own line in the
  list, and keeps its pictures when you remove the lake." → **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r72-saved-3: "On another part, the page says which part of the river is saved. The last words after saving name the part too." →
  **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r72-saved-4: "The app removes the old one only when it lies in the same part of the river." → **"Yes, fix it"**
- [x] 2026-12-25 — isbug-r72-saved-5: "New words: “Waiting for Wi-Fi: whole lake”." → **"Yes, fix it"**

## What changed
- **188 rivers.** The first look finds where the river runs, the fine read along it finds the small side channels. A section still missing has the whole
  box read at the top zoom. All 199 parts now read. Two of them (Beaver Creek, Vermilion River) hold one sliver that is in no tile of the map; the rest is
  saved and the sliver is reported. A tile that did not come still refuses the save. A side channel that leaves the river's tiles is followed to its end.
- **Beside a saved water.** "It is already on this device" stands only where this very water is saved. Else it can be saved at 0 MB. Where
  its pictures belong to a save that waits for Wi-Fi, the words are the plain size.
- **Which part.** A saved area keeps the part it was saved from (key and name). Another part says "Nothing saved for this part." and "Saved on another
  part: <name>". The window's last words and the list name the part.
- **Another part.** Saving on another part of the river keeps the first. Within one part the new stretch replaces the old, as the line there says.
- **Waiting.** "Waiting for Wi-Fi: whole lake" on the card.

## Words that are proposals
"Nothing saved for this part." and "Saved on another part: …" (the card gave their meaning, not the words).

## Checked
- All 12,998 parts of rivers in the staging release, read with the app's own code: 199 missed the first look, as the bug hunt counted. All of them read now,
  and the length of every part's lines is that of a read of its whole box and 3 km around it.
- One independent review; what it found is corrected (a side channel cut short, the count of an area that waits for Wi-Fi, an old record on the wrong part).
- Not on a phone.

## Test on the Mac
Line 49 of `T1600-files/cloud-mac-checks.md`.
