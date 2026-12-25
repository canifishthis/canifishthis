# T2000 — The bullseye shows that the phone is looking for you

Status: IN PROGRESS — on `fix/T2000-finding-you`

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T2000 | The bullseye shows that the phone is looking for you | IN PROGRESS | — | the owner's pick; merge |

Release: this release
Affects: both apps

Source: the owner's note on isbug-r68-bank-1.

## Owner

- [x] 2026-12-25 — note on isbug-r68-bank-1, on the findings page: "Also when finding location the bullseye on map should have loading icon"
- [x] 2026-12-25 — q-words-125, on the findings page: "The fish swims round the bullseye". Asked: A the fish swims round the bullseye (recommended, built), B the fish in its place, C a line under the buttons,
  "Finding where you are". Pictures: project files `bug-fixes/shots/bullseye-loading.png`.

## What changed
While My location waits for the phone, longer than 300 ms, the app's own loading fish swims round a smaller bullseye. Said aloud: "Finding your location" (a
proposal).

## Test on the Mac
With line 39 of `T1600-files/cloud-mac-checks.md` (T1957): a press on My location indoors shows the fish until the dot comes.
