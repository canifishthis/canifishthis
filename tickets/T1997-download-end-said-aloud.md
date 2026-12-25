# T1997 — The phone says aloud when a satellite download stops or is done

Status: IN PROGRESS — the pull request of T1996

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1997 | The phone says aloud when a satellite download stops or is done | IN PROGRESS | — | the pull request of T1996 |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-25 (r91-twin-2).

| what was wrong | fix |
|---|---|
| a satellite download that stopped said so on screen only: a blind angler hears nothing, and leaves home without the map | the phone says its title and its line aloud, once: "The download stopped. The connection stopped. Check it, then try again." A finished one too |
| three red lines were typed out: the save does not fit, too much satellite is saved, and an error on More, Notifications | they are the app's one error line (`ErrorState`), which PR 1383 (T1983) makes the phone say |

Said for a download started, or tried again, on the water's page, while that page is open; the window may be closed. After the page is left it is not.

## Owner

- [x] 2026-12-25 — r91-twin-2: on the phone, a satellite download that stops is read aloud, and one that is done too. Yes. No new words.

## Test on the Mac

None before the merge. After it, with TalkBack and VoiceOver on: save a stretch, turn the connection off, and hear the line.
