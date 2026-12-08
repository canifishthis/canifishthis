# T1093 — "Location request failed due to unsatisfied device settings" is an unhandled crash on 0.9.0

Status: DONE (d5654248e, bf0f5cd5e, 31fc56be3) — the turn-on-location prompt is asked only on a tap (locate, At my location, parking); a refusal is expected, not a crash; checked on the emulator with Location off (2026-12-07). Not stopped: expo's own getCurrentPositionAsync may still show the system prompt when no fix is cached.

| id | title | status | commits | what's left |
|---|---|---|---|---|
| T1093 | "Location request failed due to unsatisfied device settings" is an unhandled crash on 0.9.0 (kind `f7cb406a97ce7436`) | DONE | d5654248e, bf0f5cd5e, 31fc56be3 | — |

Source: production feeds worker, crash kind `f7cb406a97ce7436`, 1 report, 2026-11-24 23:08Z, app 0.9.0 (the first
crash kind seen on 0.9.0). The message is the Android location library's refusal when the phone's Location setting
(or high-accuracy mode) is off although the app holds the permission. Read by `pipeline reports`, planning chat
2026-11-24 22:20 MST. Related: T982 #6 (the location ask), T1005 (crash kinds table).

## Work
1. Read the kind's stack (`GET /crashes`, read-only) and find the call that is not caught: the locate button, the
   start-at-my-location step, or a saved-spot / alert flow.
2. Every location request catches this refusal and says what to do ("Location is off on this phone: turn it on in
   Settings"), with the same words on every way in (`one-load-path-per-screen`). No crash, no silent nothing.
3. Class the kind `expected` in the worker (a device setting), keep the shown failure reported.
4. Check iPhone and web for the same hole (location services off, permission granted earlier).
   iPhone, read 2026-11-24 by the iOS chat at 65f84020c: no twin found, every iOS location caller catches the
   refusal (`app/packages/ui/src/myLocation.ts`:93–104, 171; `mapRail.ts`:251–263; `SpotHost.tsx`:118–121;
   `locate.native.ts`:46–49). Web is still to check.

Left (2026-12-03, T1385): branch `fix/T1093-location-settings` (8ff79adb6, 21ae766bf; on GitHub) does NOT match the plan
below: it adds a `MY_LOCATION.deviceOff` note with no ✕ and never asks Android's own "turn on location" prompt, and
its last commit says its tests were never run. Not landed. Pieces worth reusing when this is built: `isLocationSettingsOff`
in `core/src/failure.ts` on expo-location's `ERR_` codes (word match only as a backstop), `locate.native.ts` marking the
refusal where it is thrown (current position, last known, the watch), the watch saying it or reporting any other
failure once, and the worker's `expected` class for kind `f7cb406a97ce7436`.

## 2026-12-03: the same button, a production report (T1373)
Production report 38544c0b1c58c944 (2026-12-03 03:11 UTC, bug): "Tapping locate me button when location settings off makes a
permanent elecwment appear saying location settings are off and instead should just prompt user for location settings to
turn on". So with Location off the locate button now shows a note that never goes away. Fix with item 2: on Android ask the
system's own "turn on location" prompt (the settings resolution dialog) first; show the note only if the reader declines,
and let it close (a ✕, or gone on the next tap or when Location comes back on). Marked 0.12.0 (UI).

## Acceptance
A test makes the location call reject with this error on each caller: the message shows, nothing is thrown past the
caller. Emulator check with Location switched off in quick settings. Fails without the change.

Severity: medium (a tap on a core button can end in an unhandled error on the newest build). Release: 0.9.2 (0.9.1 if
the 0.9.1 chat has a free app lane before its build; it decides). Model: Sonnet. Size: S. Owner: no.

## 2026-12-07 (b012/1)
Built: `locate.native.ts` `here()` asks Android's own turn-on-location prompt FIRST (`enableNetworkProviderAsync`, a no-op
on iPhone and where the provider is on); declined or any refusal of the fix or the watch is marked the environment's
(`isLocationSettingsOff`, reused from the old branch; shown by the callers' existing lines, never reported). No new words
(the old branch's `deviceOff` line is not used): the existing `MY_LOCATION.noFix` note shows only after a decline, and the
next press or a tap on it closes it. The watch says the same line for Location off and reports any other failure once.
Worker class `expected` for kind f7cb406a97ce7436. Tests: `locate.native.test.ts`, `myLocation.render.test.tsx`,
`failure.test.ts`, `workers/feeds/test/crashes.test.ts`. Web: `locate.web.ts` leaves code 2 (position unavailable) as it
came on purpose (T1163 test); every web caller catches it, so no crash, but `addSpot`'s distance read reports it.

Emulator check, 2026-12-07, `n1_pixel_b`, scenario `location-off` (`app/tools/testbed/scenarios/location-off.mjs`, 5/5 PASS):
permission held, Location off, tap My location -> the system's own prompt ("For a better experience, turn on device
location...", OK / No thanks) comes first (`tickets/T1411-files/b1-shots/T1093-prompt.png`); No thanks -> the existing note
and no crash (`T1093-declined-note.png`); a tap puts the note away (`T1093-note-closed.png`); tap again, OK -> Location
comes on and the button turns to Follow (`T1093-accepted.png`).

## Owner
- [x] 2026-12-07 — web code 2 (position unavailable) keeps a report while codes 1 and 3 do not (A leave it, B treat
  like 1 and 3) → "A: Leave it": code 2 stays reported (T1163's test pins it).
