# T1700 — Editing a spot or a visit saves what is on the screen, and Cancel saves nothing

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1700 | Editing a spot or a visit saves what is on the screen, and Cancel saves nothing | IN PROGRESS | — | the pull request; the phone look at the release pass |

Release: this release
Affects: mobile app

Source: the bug hunt of 2026-12-22. Dawson confirmed each one on the All findings page (2026-12-22, "yes" to every row below; he wrote no
notes on them). He asked first, verbatim: "Can we confirm they are bugs like ask me with questions split into obvious bug to not obvious and
the seriousness and we can go through whether they are bugs?" / "Before fixing them".

## Fixed here
| hunt ref | what was wrong |
|---|---|
| hooks-4 | Save pressed before a photo appeared left the photo out |
| r2-race-2 | a photo picked in a cancelled edit landed in the next visit's edit |
| screens-b-2 | Discard while a visit's save was reading its new day: it was saved anyway, with its photo file deleted |
| screens-b-1 | "Save and close" saved, but the question stayed |
| screens-a-1 | Cancel on the add page's maps kept the place, water or parking tapped there |
| r5-again-1 | coordinates typed digit by digit: the small map stayed on the first digits' point |
| r2-spot-2 | a save whose last file move failed said "not saved"; a second try added the visit twice |
| r2-spot-4 | "Spot added" shown for a second shared spot that was not added |
| r2-spot-5 | a late "Use my location" changed the parking of a later edit |
| hooks-5 | the first of two quick taps on waters could win |
| screens-b-5 | a damaged folders file stopped every edit of a spot in a folder |

## Owner
- [ ] 2026-12-22 — The phone's Back on the add page's maps keeps what was tapped, as before. Should Back put the old place back, as Cancel now does?
