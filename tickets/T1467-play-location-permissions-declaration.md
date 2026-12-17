# T1467 — Play's Location permissions declaration (ACCESS_FINE_LOCATION), due 2027-01-28

Status: IN REVIEW — sent to Google 2026-12-08 with Data safety; owner: see ## Owner (Google's verdict on the Policy status page)

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1467 | Play's Location permissions declaration (ACCESS_FINE_LOCATION), due 2027-01-28 | IN REVIEW | — | owner: read Google's verdict on Play Console > Policy status; a rejection comes back here |

Release: this release
Affects: mobile app

Source: Play Console > App content, seen by the owner 2026-12-08 while doing T1122: "Now: Remove Location permissions
permission or submit declaration ... Jan 28, 2027: Compliance deadline" (after it, no app updates until the
declaration is complete). The bundle declares `android.permission.ACCESS_FINE_LOCATION`.

## Facts (code, 2026-12-08)
- Foreground only: `app/apps/mobile/app.json` expo-location `isAndroidBackgroundLocationEnabled: false`, no "always".
- High accuracy, followed while open: `app/apps/mobile/src/locate.native.ts:41` (`Accuracy.High`), `:57`
  (`watchPositionAsync`, every 2 s / 2 m). Used to centre the map, follow the angler, and pin a spot or parking "At my
  location". The fix is not sent anywhere (`packages/ui/src/myLocation.ts:10`).

## Submitted (2026-12-08, the owner in Play Console; words drafted by Claude in the T1411 chat)
- User-facing features: Location tagging by user; Other ("Shows the angler's position on a fishing regulations map so
  they can see which water and which rules section they are standing on. Rule boundaries and closed areas are often
  only tens of metres apart.").
- Precise location reason: BC rules change at boundaries tens of metres apart (a closure below a dam, a river section,
  a lake inlet or outlet); approximate location (2-3 km) would show the wrong water's rules; a spot or parking saved
  where the angler stands must be precise. Foreground only, never sent to our servers. The one-time location button is
  not enough: the map follows the angler along a bank, updating every few seconds, to show the moment they cross into
  another rules section.

## Acceptance
Google accepts the declaration before 2027-01-28 (Policy status page), or a rejection is answered here. If the app
ever adds background location, this declaration and Data safety (T1122) change with it. Size: S. Owner: yes (console).

## Owner
- [ ] 2026-12-08 — After Google reviews it: check Play Console > Policy status for this declaration and say "accepted"
  or paste the feedback.
