# T1681 — Map colours, camera and taps that went wrong on one path

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1681 | Map colours, camera and taps that went wrong on one path | IN PROGRESS | — | the pull request; the first draw over slow satellite pictures needs a phone timing (Mac list) |

Release: this release
Affects: both apps

Source: the bug hunt of 2026-12-22 (proof of each: its page of findings). Dawson confirmed each one there on 2026-12-22 ("yes" to every row
below). He asked first, verbatim: "Can we confirm they are bugs like ask me with questions split into obvious bug to not obvious and the
seriousness and we can go through whether they are bugs?" / "Before fixing them".

## Fixed here
| hunt ref | what was wrong |
|---|---|
| r5-browsers-1 | (web) after the browser drops the map's graphics or its workers, rivers and lakes stayed grey. MapLibre rebuilds its style without feature-state and says so; the map now puts every label, the highlight and the fields back |
| r4-monkey-1 | Salmon pressed while one class was shown alone threw in the map key until its file was in: no class is alone while it loads |
| r4-monkey-2 | (web) Satellite back to Map threw `interpolationFactor` on every switch: a zoom curve over data is now written back as a flat one. This is the second cause of the crash T1365 lists for a line layer |
| map-1 | back from Spots or More, the new map took the old location press as new and flew to the reader |
| r4-appread-3 | while the map follows the reader, each fix zoomed back in to street scale: only a press zooms in now |
| phone-2 | (phone) + / − stepped from where the camera last rested, which waits for every satellite picture. The first-draw half of it is left: see the Mac list |
| screens-b-3 | Facts, from Runs to Depth, zoomed out: a tap on a lake still followed the Runs map's rule |
| r5-map-2 | a fish obstacle mark answered a tap on Rules only, though its switch is on every map tab |

## Owner
- [x] 2026-12-22 — Are these bugs? → "yes" to each, on the findings page (2026-12-22)
