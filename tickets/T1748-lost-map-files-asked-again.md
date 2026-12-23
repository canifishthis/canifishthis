# T1748 — One lost file leaves a closed river open on the map, or the gear marks off

Status: IN PROGRESS — built, in its pull request

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1748 | One lost file leaves a closed river open on the map, or the gear marks off | IN PROGRESS | — | the pull request; saying what is missing (T1749) |

Release: this release
Affects: both apps

Source: bug hunt r2-net-2 and r14-free-1, 2026-12-22.

## What was wrong
When one salmon file failed to load, the map drew a river DFO closes to all fishing in the colour of its book rules until a reload.
When the gear file failed, the bait ban and fly-only marks were gone the same way.

## What changed
The map asks for a lost file again by itself (`useRetried`): after 15 seconds, 30 seconds, 1, 2, then every 5 minutes, only with the app in
front and online, and at once when the device comes back online. The Game fish / Salmon switch comes back with the file.
The map knows what is missing meanwhile (`dfoMissing`, `gearMissing`); saying it on screen is T1749.

## Owner
- [x] 2026-12-22 — One salmon file fails and a closed river looks open on the map: a bug? (findings page, isbug-r2-net-2). "yes", to "The map tries again by itself, and says that DFO closures are missing until they
  load." His note, on the words and looks, is in T1749.
- [x] 2026-12-22 — One gear file fails and the bait ban and fly-only marks go: a bug? (findings page, isbug-r14-free-1). "yes", to "The map tries again by itself, and says that the bait ban and fly-only marks are
  missing until they load."
